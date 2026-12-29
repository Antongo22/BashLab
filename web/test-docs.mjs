import {syntax} from './src/syntax.js'
import {spawnSync} from 'node:child_process'
import {terms} from './src/terms.js'
import {JSDOM} from 'jsdom'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync,mkdtempSync,mkdirSync,writeFileSync,chmodSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {setTimeout as delay} from 'node:timers/promises'
import {full,lessonPlan,sections,address} from './src/deck.js'

const read=f=>readFileSync(f,'utf8')
const dom=new JSDOM(read('index.html'),{runScripts:'outside-only',pretendToBeVisual:true,url:'https://unit.invalid/'})
const w=dom.window,d=w.document,$=id=>d.getElementById(id)
w.HTMLDialogElement.prototype.showModal ??= function(){this.open=true}
w.HTMLDialogElement.prototype.close ??= function(){this.open=false}
w.Range.prototype.getClientRects=()=>[]
w.Range.prototype.getBoundingClientRect=()=>new w.DOMRect()
w.fetch=async path=>({ok:true,json:async()=>path==='/api/state'?{passed:[]}:
 {text:read('../lessons/01.md'),files:{'task.sh':'echo ok'},outputs:{}}})
try {
 w.eval(read('dist/app.js'))
 await delay(50)
 assert.equal(lessonPlan.length,45)
 assert.equal(lessonPlan[9].visual.type,'redirect')
 assert.equal(lessonPlan[14].visual.type,'port')
 assert.equal(lessonPlan[18].visual.type,'streams')
 assert.equal(lessonPlan[21].visual.type,'loop')
 assert.equal(lessonPlan[24].visual.type,'while')
 assert.equal(lessonPlan[27].visual.type,'logs')
 assert.equal(lessonPlan[29].visual.type,'probe')
 assert.equal(lessonPlan[31].visual.type,'permissions')
 assert.equal(lessonPlan[33].visual.type,'config')
 assert.equal(lessonPlan[35].visual.type,'archive')
 assert.equal(lessonPlan[37].visual.type,'rotation')
 assert.equal(lessonPlan[40].visual.type,'pipeline')
 assert.equal(lessonPlan[43].visual.type,'release')
 assert.equal(new Set(full.map(address)).size,full.length)
 assert.equal(lessonPlan.filter(page=>page.tab==='С нуля').length,15)
 assert.equal(full.filter(page=>page.visual.type==='syntax').length,15)
 assert.equal(new Set(lessonPlan.map(address)).size,45)
 assert.equal(sections.reduce((sum,s)=>sum+s.minutes,0),90)
 $('openDocs').click()
 for(const page of full){
  assert.equal($('slideTitle').textContent,page.title)
  assert.ok(page.question && page.notes && page.answer)
  assert.ok(!d.querySelector('#docPage').textContent.includes('undefined'))
  $('docReveal').click()
  assert.equal($('docAnswer').hidden,false)
  $('docReveal').click()
  if(page.visual.type==='walk'){
   const lines=page.visual.text.split('\n')
   for(let i=1;i<=lines.length;i++){
    const line=d.querySelector('[data-line="'+i+'"]')
    line.click()
    assert.ok(line.classList.contains('marked'),page.title+' line '+i)
   }
  }
  if(page.visual.type==='streams'){
   const solution=read('../solutions/05/task.sh')
   for(const input of ['empty','name']){
    d.querySelector(`[data-input="${input}"]`).click()
    for(const channel of ['out','err']){
     d.querySelector(`[data-channel="${channel}"]`).click()
     const code=channel==='out'?solution.replace(' >&2',''):solution
     const run=spawnSync('bash',['-c',code],{input:input==='empty'?'\n':'Anna\n',encoding:'utf8'})
     assert.equal(run.status,input==='empty'?1:0)
     assert.equal($('vOut').textContent,run.stdout.trimEnd()||'(пусто)')
     assert.equal($('vErr').textContent,run.stderr.trimEnd()||'(пусто)')
     assert.ok($('vStatus').textContent.startsWith('Код '+run.status))
     assert.ok(code.includes($('vPrint').textContent))
    }
   }
   $('vReset').click()
   assert.equal($('vOut').textContent,'empty')
   assert.equal($('vErr').textContent,'(пусто)')
  }
  if(page.visual.type==='port'){
   const choices=d.querySelectorAll('[data-port]')
   assert.equal(choices.length,7)
   for(const button of choices){
    const value=button.dataset.port
    const args=value?[value]:[]
    const run=spawnSync('bash',['../solutions/04/task.sh',...args],{encoding:'utf8'})
    button.click()
    assert.equal(button.getAttribute('aria-pressed'),'true')
    assert.equal($('vRange').textContent.startsWith('Пропускаем'),['08','abc1',''].includes(value))
    const channel=run.stderr?'stderr':'stdout'
    assert.equal($('vStatus').textContent,`${channel} → ${run[channel].trim()} · код ${run.status}`)
   }
   $('vReset').click()
   assert.equal(d.querySelector('[data-port="8080"]').getAttribute('aria-pressed'),'true')
  }
  if(page.visual.type==='redirect'){
   for(const count of [1,2,3]){
    d.querySelector(`[data-count="${count}"]`).click()
    assert.equal($('vOverwrite').textContent,'ready')
    assert.equal($('vAppend').textContent,Array(count).fill('ready').join('\n'))
   }
   $('vReset').click()
   assert.equal($('vAppend').textContent,'ready')
  }
  if(page.visual.type==='loop'){
   const cwd=mkdtempSync(join(tmpdir(),'bashlab-loop-'))
   try{
    for(const file of ['a.log','b.log'])writeFileSync(join(cwd,file),'')
    const inputs=[['web','api v2','db'],['a','','b'],['*','web','web'],[''],[]]
    const rules=['"$@"','"$*"','$@','$*']
    for(const [i,args] of inputs.entries()){
     d.querySelector(`[data-args="${i}"]`).click()
     for(const [j,rule] of rules.entries()){
      d.querySelector(`[data-expansion="${j}"]`).click()
      const code=`for service in ${rule}; do\n    printf "[%s]\\n" "$service"\ndone`
      assert.equal($('vLoop').textContent,code)
      const run=spawnSync('bash',['--noprofile','--norc','-c',code,'task.sh',...args],{
       cwd,encoding:'utf8',env:{PATH:process.env.PATH,LC_ALL:'C'},timeout:3000
      })
      assert.equal(run.status,0,run.stderr)
      const lines=run.stdout?run.stdout.trimEnd().split('\n'):[]
      for(const [k,line] of lines.entries()){
       if(k)$('vNext').click()
       assert.equal($('vPass').textContent,`Проход ${k+1} из ${lines.length}`)
       assert.equal($('vPrinted').textContent,lines.slice(0,k+1).join('\n'))
       assert.ok($('vCurrent').textContent.startsWith(`service = "${line.slice(1,-1)}"`))
      }
      if(!lines.length){
       assert.equal($('vPass').textContent,'0 проходов')
       assert.equal($('vPrinted').textContent,'(нет вывода)')
       assert.ok($('vPrev').disabled)
      }
      assert.ok($('vNext').disabled)
     }
    }
    $('vReset').click()
    assert.equal($('vPass').textContent,'Проход 1 из 3')
    d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowDown'}))
    assert.equal($('vPrinted').textContent,'[web]\n[api v2]')
    $('vPrev').click()
    assert.equal($('vPrinted').textContent,'[web]')
   }finally{rmSync(cwd,{recursive:true,force:true})}
  }
  if(page.visual.type==='while'){
   const cwd=mkdtempSync(join(tmpdir(),'bashlab-while-'))
   try{
    const files=['# lab\nblue\n\ngreen\n','# lab\nblue\n\ngreen','']
    for(const [i,input] of files.entries()){
     writeFileSync(join(cwd,'hosts.txt'),input)
     for(const tail of ['on','off']){
      $('vReset').click()
      d.querySelector(`[data-hosts="${i}"]`).click()
      d.querySelector(`[data-tail="${tail}"]`).click()
      const trace=`take_line() {
 IFS= read -r line
 code=$?
 printf 'read:%s:%s\\n' "$code" "$line"
 return "$code"
}
while take_line ${tail==='on'?'|| [[ -n $line ]]':''}; do
 [[ -z $line || $line == "#"* ]] && continue
 printf 'node=%s\\n' "$line"
done < hosts.txt`
      const result=spawnSync('bash',['--noprofile','--norc','-c',trace],{
       cwd,encoding:'utf8',env:{PATH:process.env.PATH,LC_ALL:'C'},timeout:3000
      })
      assert.equal(result.status,0,result.stderr)
      const calls=result.stdout.trimEnd().split(/(?=^read:)/m)
      const printed=[]
      for(const [k,call] of calls.entries()){
       if(k)$('vNext').click()
       const [record,out]=call.trimEnd().split('\n')
       const [,code,line]=record.split(':')
       if(out)printed.push(out)
       assert.equal($('vCall').textContent,`Вызов read ${k+1} из ${calls.length}`)
       assert.equal($('vRead').textContent,`Код read = ${code} · line = "${line}"`)
       assert.equal($('vPrinted').textContent,printed.join('\n')||'(нет вывода)')
       assert.equal($('vStatus').textContent.includes('continue'),code==='0'&&!out)
      }
      assert.ok($('vNext').disabled)
     }
    }
    $('vReset').click()
    d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowDown'}))
    assert.equal($('vPrinted').textContent,'node=blue')
    $('vPrev').click()
    assert.ok($('vPrev').disabled)
   }finally{rmSync(cwd,{recursive:true,force:true})}
  }
  if(page.visual.type==='logs'){
   const cwd=mkdtempSync(join(tmpdir(),'bashlab-logs-'))
   try{
    const inputs=['503 /plan\n200 /home\n500 /api\n503 /plan','499 /a\n500 /b\n599 /b\n600 /c','200 /500']
    for(const [i,input] of inputs.entries()){
     writeFileSync(join(cwd,'access.log'),input+'\n')
     for(const sorting of ['on','off']){
      $('vReset').click()
      d.querySelector(`[data-journal="${i}"]`).click()
      d.querySelector(`[data-sorting="${sorting}"]`).click()
      const commands=["awk '$1 >= 500 && $1 < 600 {print $2}' access.log",
       ...(sorting==='on'?['sort']:[]),'uniq -c',"awk '{print $1, $2}'"]
      let expected=input
      for(const [j,command] of commands.entries()){
       if(j)$('vNext').click()
       assert.equal($('vCommand').textContent,command)
       assert.equal($('vInput').textContent,expected||'(пусто)')
       const run=spawnSync('bash',['-o','pipefail','-c',commands.slice(0,j+1).join(' | ')],{
        cwd,encoding:'utf8',env:{PATH:process.env.PATH,LC_ALL:'C'},timeout:3000
       })
       assert.equal(run.status,0,run.stderr)
       expected=run.stdout.trimEnd()
       // BSD uniq aligns counts differently from GNU uniq on the Linux lab.
       if(command==='uniq -c')expected=expected.replace(/^ *(\d+)/gm,(_,n)=>n.padStart(7))
       assert.equal($('vResult').textContent,expected||'(пусто)')
      }
      assert.ok($('vNext').disabled)
     }
    }
    $('vReset').click()
    assert.ok($('vPrev').disabled)
    d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowDown'}))
    assert.equal($('vCommand').textContent,'sort')
    $('vPrev').click()
    assert.equal($('vResult').textContent,'/plan\n/api\n/plan')
   }finally{rmSync(cwd,{recursive:true,force:true})}
  }
  if(page.visual.type==='probe'){
   const lists=['green blue','blue green','blue blue','red blue']
   for(const [i,args] of lists.entries()){
    for(const mode of ['keep','exit','last']){
     d.querySelector(`[data-nodes="${i}"]`).click()
     d.querySelector(`[data-mode="${mode}"]`).click()
     const code=$('vProbe').textContent
     const nodes=args.split(' ')
     for(let j=0;j<nodes.length;j++){
      const run=spawnSync('bash',['--noprofile','--norc','-c',code,'task.sh',...nodes.slice(0,j+1)],{
       encoding:'utf8',env:{PATH:process.env.PATH,LC_ALL:'C'},timeout:3000
      })
      assert.equal(run.stderr,'')
      assert.equal($('vPrinted').textContent,run.stdout.trimEnd())
      const branch=nodes[j]==='red'?'*)':nodes[j]+')'
      assert.ok($('vProbe').querySelector('.v-picked').textContent.trimStart().startsWith(branch))
      const stop=mode==='exit'&&nodes[j]!=='blue'
      assert.equal($('vNext').disabled,stop||j===nodes.length-1)
      if(!stop)assert.ok($('vDecision').textContent.endsWith('→ '+run.status))
      if($('vNext').disabled){
       assert.ok($('vStatus').textContent.startsWith(stop?'exit 1':`exit "$status" → ${run.status}`))
       break
      }
      $('vNext').click()
     }
    }
   }
   $('vReset').click()
   assert.ok($('vPrev').disabled)
   d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowDown'}))
   assert.equal($('vPrinted').textContent,'green down\nblue ok')
   $('vPrev').click()
   assert.equal($('vPrinted').textContent,'green down')
  }
  if(page.visual.type==='permissions'){
   const cwd=mkdtempSync(join(tmpdir(),'bashlab-permissions-'))
   try{
    // Use real empty files to verify all 512 modes with the host's ls.
    const modes=Array.from({length:512},(_,n)=>n.toString(8).padStart(3,'0'))
    for(const mode of modes){
     const path=join(cwd,mode)
     writeFileSync(path,'')
     chmodSync(path,parseInt(mode,8))
    }
    const result=spawnSync('ls',['-l',...modes],{cwd,encoding:'utf8',env:{PATH:process.env.PATH,LC_ALL:'C'}})
    assert.equal(result.status,0,result.stderr)
    const listed=new Map(result.stdout.trimEnd().split('\n').map(line=>[line.slice(-3),line.slice(0,10)]))
    const buttons=Array.from(d.querySelectorAll('[data-bit]'))
    assert.equal(buttons.length,9)
    for(const mode of modes){
     const bits=parseInt(mode,8).toString(2).padStart(9,'0')
     buttons.forEach((button,i)=>{
      if((button.getAttribute('aria-pressed')==='true')!==(bits[i]==='1'))button.click()
     })
     assert.equal($('vBits').textContent,bits.match(/.../g).join(' '))
     assert.equal($('vMode').textContent,mode)
     assert.equal($('vFlags').textContent,listed.get(mode))
     for(let i=0;i<3;i++){
      assert.equal($('vDigit'+i).textContent,mode[i])
      assert.equal($('vSum'+i).textContent.split(' + ').reduce((n,s)=>n+Number(s),0),Number(mode[i]))
     }
    }
    for(const mode of ['600','644','750']){
     d.querySelector(`[data-preset="${mode}"]`).click()
     assert.equal($('vMode').textContent,mode)
     assert.equal($('vFlags').textContent,listed.get(mode))
    }
    $('vReset').click()
    assert.equal($('vMode').textContent,'644')
   }finally{rmSync(cwd,{recursive:true,force:true})}
  }
  if(page.visual.type==='move'){
   const files=['app.new','app.conf','ready/app.new','ready/app.conf']
   const snapshot=cwd=>files.flatMap(path=>{
    try{return [path+'\n'+read(join(cwd,path)).trimEnd()]}
    catch(e){if(e.code==='ENOENT')return [];throw e}
   }).join('\n\n')
   const cases=[
    ['name','app.conf'],['folder','ready/'],['both','ready/app.conf'],
    ['replace','app.conf','plain'],['replace','app.conf','n'],['replace','app.conf','y']
   ]
   for(const [mode,target,answer] of cases){
    const cwd=mkdtempSync(join(tmpdir(),'bashlab-mv-'))
    try{
     mkdirSync(join(cwd,'ready'))
     writeFileSync(join(cwd,'app.new'),'PORT=9000\n')
     if(mode==='replace')writeFileSync(join(cwd,'app.conf'),'PORT=80\n')
     d.querySelector(`[data-move="${mode}"]`).click()
     assert.equal($('vMoveOptions').hidden,mode!=='replace')
     if(answer)d.querySelector(`[data-confirm="${answer}"]`).click()
     const ask=answer==='n'||answer==='y'
     const args=[...(ask?['-i']:[]),'app.new',target]
     assert.equal($('vMoveCommand').textContent,['mv',...args].join(' '))
     assert.equal($('vMoveBefore').textContent,snapshot(cwd))
     const run=spawnSync('mv',args,{cwd,encoding:'utf8',timeout:3000,
      input:ask?answer+'\n':'',env:{PATH:process.env.PATH,LC_ALL:'C'}})
     // A declined overwrite can return 0 or 1 depending on the mv implementation.
     if(answer==='n'){
      assert.ok([0,1].includes(run.status),run.stderr)
      assert.equal(snapshot(cwd),$('vMoveBefore').textContent)
     }else assert.equal(run.status,0,run.stderr)
     assert.equal(Boolean(run.stderr),ask)
     assert.equal($('vMoveAfter').textContent,snapshot(cwd))
    }finally{rmSync(cwd,{recursive:true,force:true})}
   }
   $('vReset').click()
   assert.ok($('vMoveOptions').hidden)
   assert.equal($('vMoveCommand').textContent,'mv app.new app.conf')
  }
  if(page.visual.type==='config'){
   const cwd=mkdtempSync(join(tmpdir(),'bashlab-config-'))
   const script=read('../solutions/11/task.sh')
   const cases=[
    ['9000','# PORT=80\nPORT=80\nDB_PORT=80','# PORT=80\nPORT=9000\nDB_PORT=80'],
    ['81','PORT=1\nPORT=2\nX=Y','PORT=81\nX=Y'],
    ['42','NAME=api','NAME=api\nPORT=42']
   ]
   try{
    for(const [i,[port,input,expected]] of cases.entries()){
     writeFileSync(join(cwd,'app.conf'),input+'\n')
     d.querySelector(`[data-config="${i}"]`).click()
     for(const pass of [1,2]){
      d.querySelector(`[data-run="${pass}"]`).click()
      const before=read(join(cwd,'app.conf')).trimEnd()
      assert.equal($('vPort').textContent,'$1 = '+port)
      assert.equal($('vOriginal').textContent,before)
      assert.equal($('vStaged').textContent,'(пусто)')
      assert.equal($('vFound').textContent,'found=0')
      const run=spawnSync('bash',['--noprofile','--norc','-c',script,'task.sh',port],{
       cwd,encoding:'utf8',timeout:3000,env:{PATH:process.env.PATH}
      })
      assert.equal(run.status,0,run.stderr)
      assert.equal(read(join(cwd,'app.conf')),expected+'\n')
      assert.throws(()=>read(join(cwd,'app.new')),{code:'ENOENT'})
      const lines=before.split('\n')
      const first=lines.findIndex(line=>line.startsWith('PORT='))
      for(const k of lines.keys()){
       $('vNext').click()
       assert.equal($('vOriginal').textContent,before)
       assert.equal($('vFound').textContent,first>=0&&k>=first?'found=1':'found=0')
      }
      assert.equal($('vStaged').textContent,first===-1?before:expected)
      $('vNext').click()
      assert.equal($('vOriginal').textContent,before)
      assert.equal($('vStaged').textContent,expected)
      $('vNext').click()
      assert.equal($('vOriginal').textContent,expected)
      assert.equal($('vStaged').textContent,'(нет файла)')
      assert.ok($('vNext').disabled)
     }
    }
    $('vReset').click()
    d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowDown'}))
    assert.equal($('vStaged').textContent,'# PORT=80')
    $('vPrev').click()
    assert.ok($('vPrev').disabled)
   }finally{rmSync(cwd,{recursive:true,force:true})}
  }
  if(page.visual.type==='archive'){
   const basic={'conf/app.env':'PORT=80\n','conf/db.ini':'db=main\n'}
   const nested={'conf/.env':'debug=0\n','conf/new dir/site.conf':'v2\n'}
   for(const [sample,files] of [basic,nested,nested].entries()){
    const cwd=mkdtempSync(join(tmpdir(),'bashlab-tar-'))
    const run=command=>{
     const result=spawnSync('bash',['--noprofile','--norc','-c',command],{
      cwd,encoding:'utf8',timeout:5000,env:{PATH:process.env.PATH,LC_ALL:'C',COPYFILE_DISABLE:'1'}
     })
     assert.equal(result.stderr,'',command)
     return result
    }
    try{
     mkdirSync(join(cwd,'conf'))
     if(sample)mkdirSync(join(cwd,'conf/new dir'))
     for(const [name,data] of Object.entries({...files,secret:'outside\n'}))writeFileSync(join(cwd,name),data)
     d.querySelector(`[data-archive="${sample}"]`).click()
     assert.equal($('vTarInput').textContent,[...Object.keys(files),'secret'].join('\n'))
     const commands=['tar -czf backup.tar.gz '+(sample===2?'conf/*':'conf'),'tar -tzf backup.tar.gz',
      'mkdir restore','tar -xzf backup.tar.gz -C restore','diff -r conf restore/conf']
     for(const [k,command] of commands.entries()){
      if(k)$('vNext').click()
      assert.equal($('vTarCommand').textContent,command)
      const result=run(command)
      const expected=sample===2&&k===4?1:0
      assert.equal(result.status,expected,command)
      const shown=$('vTarResult').textContent
      if(k===0)assert.equal(run('gzip -t backup.tar.gz').status,0)
      if(k===1)assert.deepEqual(shown.split('\n').sort(),result.stdout.trimEnd().split('\n').sort())
      if(k===3){
       const paths=Object.keys(files).filter(name=>sample!==2||name!=='conf/.env')
       assert.equal(shown,paths.map(name=>'restore/'+name).join('\n'))
       for(const name of paths)assert.equal(read(join(cwd,'restore',name)),files[name])
      }
      if(k===4)assert.equal(shown,String(result.status))
     }
     assert.ok($('vNext').disabled)
    }finally{rmSync(cwd,{recursive:true,force:true})}
   }
   $('vReset').click()
   d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowDown'}))
   assert.equal($('vTarCommand').textContent,'tar -tzf backup.tar.gz')
   $('vPrev').click()
   assert.ok($('vPrev').disabled)
  }
  if(page.visual.type==='rotation'){
   const script=read('../solutions/13/task.sh').replace('for file in logs/*.log; do',
    'for file in logs/*.log; do\n    printf "%s\\n" "$file" >> paths')
   const journals=['api.log','web old.log']
   const inputs=[[...journals,'keep.txt'],['readme'],['keep.txt']]
   for(const [sample,files] of inputs.entries()){
    for(const mode of ['--dry-run','--apply','--force']){
     for(const glob of ['on','off']){
      const cwd=mkdtempSync(join(tmpdir(),'bashlab-rotation-'))
      const listing=dir=>readdirSync(join(cwd,dir)).sort().join('\n')||'(пусто)'
      try{
       mkdirSync(join(cwd,'logs'))
       for(const name of files)writeFileSync(join(cwd,'logs',name),name)
       if(sample===2){
        mkdirSync(join(cwd,'archive'))
        for(const name of journals)writeFileSync(join(cwd,'archive',name),name)
       }
       writeFileSync(join(cwd,'paths'),'')
       const code=glob==='on'?script:script.replace('shopt -s nullglob','shopt -u nullglob')
       const run=spawnSync('bash',['--noprofile','--norc','-c',code,'task.sh',mode],{
        cwd,encoding:'utf8',timeout:3000,env:{LC_ALL:'C',PATH:process.env.PATH}
       })
       d.querySelector(`[data-rotation="${sample}"]`).click()
       d.querySelector(`[data-action="${mode}"]`).click()
       d.querySelector(`[data-glob="${glob}"]`).click()
       assert.equal($('vForPaths').textContent,read(join(cwd,'paths')).trimEnd()||'(пусто)')
       assert.equal($('vRotationOut').textContent,run.stdout.trimEnd()||'(пусто)')
       assert.equal($('vRotationCode').textContent,'Код '+run.status)
       assert.equal($('vRotationLogs').textContent,listing('logs'))
       assert.equal($('vRotationArchive').textContent,readdirSync(cwd).includes('archive')?listing('archive'):'(нет папки)')
       if(mode==='--force')assert.equal(run.stderr,'usage\n')
       else if(run.status===1)assert.ok(run.stderr.includes('logs/*.log'))
       else assert.equal(run.stderr,'')
      }finally{rmSync(cwd,{recursive:true,force:true})}
     }
    }
   }
   $('vReset').click()
   assert.equal($('vRotationOut').textContent,'api.log\nweb old.log')
  }
  if(page.visual.type==='syntax'){
   const example=syntax[page.lesson-1]
   assert.equal(page.title,example.title)
   assert.equal(d.querySelectorAll('#syntaxTable tr').length,example.rows.length+1)
   assert.ok($('syntaxCode').hidden)
   $('syntaxExample').click()
   assert.ok(!$('syntaxCode').hidden&&$('syntaxTable').hidden)
   assert.equal($('syntaxCode').querySelector('pre').textContent,example.code)
   assert.equal($('syntaxCode').querySelector('pre:last-child').textContent,example.out)
   $('syntaxExplain').click()
   assert.equal($('syntaxExplain').getAttribute('aria-pressed'),'true')
  }
  if(page.visual.type==='pipeline'){
   const solution=read('../solutions/14/task.sh')
   // Capture both command statuses and file contents before mv or exit runs.
   const trace='    printf "%s\\n" "${PIPESTATUS[@]}" > codes\n    cp "$tmp" staged\n    cp report before\n'
   const script=solution.replace('; then\n','; then\n'+trace).replace('\nelse\n','\nelse\n'+trace)
   const contents=value=>value.trimEnd()||'(пусто)'
   const inputs=[['events','z\na\nz\n'],['app log',''],['missing',null]]
   for(const [sample,[name,data]] of inputs.entries()){
    for(const rule of ['on','off']){
     const cwd=mkdtempSync(join(tmpdir(),'bashlab-report-'))
     try{
      writeFileSync(join(cwd,'report'),'old\n')
      if(data!==null)writeFileSync(join(cwd,name),data)
      const code=rule==='on'?script:script.replace('set -o pipefail','set +o pipefail')
      const run=spawnSync('bash',['--noprofile','--norc','-c',code,'task.sh',name],{
       cwd,encoding:'utf8',timeout:3000,env:{LC_ALL:'C',PATH:process.env.PATH}
      })
      assert.equal(run.status,data===null&&rule==='on'?1:0,run.stderr)
      assert.equal(run.stdout,'')
      assert.equal(Boolean(run.stderr),data===null)
      const [cat,sort]=read(join(cwd,'codes')).trimEnd().split('\n')
      const staged=contents(read(join(cwd,'staged')))
      const final=contents(read(join(cwd,'report')))
      assert.equal(read(join(cwd,'before')),'old\n')
      assert.ok(!readdirSync(cwd).some(path=>path.startsWith('report.')))
      if(data!==null)assert.equal(read(join(cwd,name)),data)
      $('vReset').click()
      d.querySelector(`[data-source="${sample}"]`).click()
      d.querySelector(`[data-rule="${rule}"]`).click()
      assert.equal($('vTmp').textContent,'(пусто)')
      assert.equal($('vReport').textContent,'old')
      $('vNext').click()
      assert.match($('vReportCmd').textContent,/trap .* EXIT/)
      assert.equal($('vTmp').textContent,'(пусто)')
      $('vNext').click()
      assert.equal($('vReportStatus').textContent,`cat ${cat} · sort ${sort} · итог ${run.status}`)
      assert.equal($('vTmp').textContent,staged)
      assert.equal($('vReport').textContent,'old')
      $('vNext').click()
      assert.equal($('vReportCmd').textContent,run.status?'exit 1':'mv "$tmp" report')
      assert.equal($('vTmp').textContent,run.status?staged:'(нет файла)')
      assert.equal($('vReport').textContent,final)
      $('vNext').click()
      assert.equal($('vReportStatus').textContent,'Код скрипта '+run.status)
      assert.equal($('vTmp').textContent,'(нет файла)')
      assert.equal($('vReport').textContent,final)
      assert.ok($('vNext').disabled)
     }finally{rmSync(cwd,{recursive:true,force:true})}
    }
   }
   $('vReset').click()
   d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowDown'}))
   assert.match($('vReportCmd').textContent,/trap/)
   $('vPrev').click()
   assert.ok($('vPrev').disabled)
  }
  if(page.visual.type==='release'){
   const solution=read('../solutions/15/task.sh')
   const scenarios=[
    ['deploy v2','deploy v2','deploy v3','deploy v9','deploy vX','rollback v2','rollback','rollback'],
    ['rollback','deploy v3','deploy v2','rollback']
   ]
   for(const commands of scenarios){
    const cwd=mkdtempSync(join(tmpdir(),'bashlab-release-'))
    try{
     writeFileSync(join(cwd,'current'),'v1\n')
     writeFileSync(join(cwd,'previous'),'v0\n')
     for(const [version,status] of [['v2','ok'],['v3','down']]){
      mkdirSync(join(cwd,'releases',version),{recursive:true})
      writeFileSync(join(cwd,'releases',version,'health'),status+'\n')
     }
     $('vReset').click()
     assert.equal($('vActive').textContent,'v1')
     assert.equal($('vSaved').textContent,'v0')
     for(const [index,command] of commands.entries()){
      const run=spawnSync('bash',['--noprofile','--norc','-c',solution,'task.sh',...command.split(' ')],{
       cwd,encoding:'utf8',timeout:3000,env:{LC_ALL:'C',PATH:process.env.PATH}
      })
      d.querySelector(`[data-release="${command}"]`).click()
      assert.equal($('vReleaseStep').textContent,`Шаг ${index+1} · bash task.sh ${command}`)
      assert.equal($('vActive').textContent,read(join(cwd,'current')).trimEnd())
      assert.equal($('vSaved').textContent,read(join(cwd,'previous')).trimEnd())
      assert.equal($('vReleaseCode').textContent,'Код '+run.status)
      assert.equal($('vReleaseOutput').textContent,(run.status?'stderr':'stdout')+' · '+(run.stdout+run.stderr).trimEnd())
      assert.equal(run.status?run.stdout:run.stderr,'')
      if(command==='deploy v3')assert.match($('vHealth').textContent,/down/)
      if(command==='deploy v9')assert.match($('vHealth').textContent,/нет файла/)
      if(command==='rollback')assert.match($('vHealth').textContent,/без проверки/)
     }
    }finally{rmSync(cwd,{recursive:true,force:true})}
   }
   $('vReset').click()
  }
  $('docNext').click()
 }
 $('docClass').click()
 let minute=0
 for(const [i,page] of lessonPlan.entries()){
  assert.equal(page.start,minute)
  assert.ok(page.end>page.start)
  minute=page.end
  assert.ok(page.question && page.notes && page.answer)
  assert.equal(w.location.hash,'#class/'+(i+1))
  assert.equal($('slideTitle').textContent,page.title)
  assert.equal(d.querySelector('.d-time').textContent.trim(),`План · ${page.start}–${page.end} мин`)
  assert.equal($('docNotes').querySelector('p').textContent,page.notes)
  assert.equal($('docAnswer').hidden,true)
  $('docReveal').click()
  assert.equal($('docAnswer').textContent,page.answer)
  assert.equal($('docAnswer').hidden,false)
  if(page.visual.type==='walk'){
   for(const [line,,comment] of page.visual.steps){
    d.querySelector(`[data-line="${line}"]`).click()
    assert.equal($('vExplain').textContent,comment)
   }
  }
  $('docDeep').click()
  assert.equal(w.location.hash,'#show/'+address(page))
  assert.equal($('slideTitle').textContent,full.find(p=>address(p)===address(page)).title)
  $('docClass').click()
  assert.equal($('slideTitle').textContent,page.title)
  $('docNext').click()
 }
 assert.equal(minute,90)
 $('docTerms').click()
 assert.equal(d.querySelectorAll('#termList dt').length,terms.length)
 assert.ok($('termList').textContent.includes('=~'))
 $('termClose').click()
 assert.equal($('docDictionary').open,false)
 for(const ref of ['01/10','04/11','15/10']){
  w.history.replaceState(null,'','#docs/'+ref)
  w.dispatchEvent(new w.PopStateEvent('popstate'))
  assert.equal($('slideTitle').textContent,full.find(p=>address(p)===ref).title)
 }
 console.log(full.length+' slides, 45-slide class, navigation, examples and glossary OK')
} finally {w.close()}
