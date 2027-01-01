import {prepare} from './src/preparation.js'
import {guideMarkdown} from './src/guide.js'
import {syntax} from './src/syntax.js'
// Offline component test. Uses local files with an in-memory data source only.
import {JSDOM} from 'jsdom'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'

const read=f=>readFileSync(f,'utf8')
const dom=new JSDOM(read('index.html'),{runScripts:'outside-only',pretendToBeVisual:true,url:'https://unit.invalid/'})
const w=dom.window, d=w.document, $=id=>d.getElementById(id)
w.Range.prototype.getClientRects=()=>[]
w.Range.prototype.getBoundingClientRect=()=>new w.DOMRect()
w.scrollTo=()=>{}
w.HTMLDialogElement.prototype.showModal ??= function(){this.open=true}
w.HTMLDialogElement.prototype.close ??= function(){this.open=false}
let passed=[], runs=0
const solutions=[], requests=[]
function files(root,id){
 const dir='../'+root+'/'+id+'/'
 return Object.fromEntries(readdirSync(dir,{recursive:true}).sort().filter(f=>/\.sh$/.test(f)).map(f=>[f,read(dir+f)]))
}
w.fetch=async (path,options)=>{
 const req=JSON.parse(options.body),id=req.lesson
 let result
 switch(path){
 case '/api/state':result={hosts:{},passed,completed:passed.length===15?1780000000:null};break
 case '/api/lesson':result={text:read('../lessons/'+id+'.md'),files:files('starters',id),original:files('starters',id),hasSolution:true,revision:'a',outputs:{}};break
 case '/api/inputs':result={args:['student api'],files:{},stdin:' test  ',env:{APP_ENV:'dev',PORT:'8080'}};break
 case '/api/solution':solutions.push(id);result=files('solutions',id);break
 case '/api/guide':result={text:read('../GUIDE.md')};break
 case '/api/start':
  runs++
  requests.push(req)
  result={id:'job',action:req.action,lesson:id,output:'stdout · service=portal',code:0}
  if(req.action==='check')passed=[id]
  break
 case '/api/outputs':result={};break
 default:throw Error(path)
 }
 return {ok:true,json:async()=>result}
}
try {
 w.eval(read('dist/app.js'))
 await delay(50)
 assert.equal($('toast').hidden,true,$('toast').textContent)
 assert.equal(d.querySelectorAll('button.lesson').length,15)
 assert.equal($('title').textContent,'Первый скрипт')
 assert.match($('editor').textContent,/unknown/)
 $('extra').click()
 $('opt-params').click()
 $('vars').value='args="student api"\nstdin= test  \nAPP_ENV=dev\nPORT=8080'
 $('setVars').click()
 await delay(15)
 assert.equal($('toast').textContent,'Параметры применены')
 assert.match(d.querySelector('.custom-input').textContent,/args="student api"/)
 assert.ok(d.querySelector('.sample-input').textContent.includes('bash task.sh portal'))
 $('toast').hidden=true
 $('run').click()
 await delay(15)
 assert.match($('output').textContent,/service=portal/)
 $('check').click()
 await delay(15)
 assert.equal(runs,2)
 assert.deepEqual(requests[0].params,{args:'"student api"',stdin:' test  ',APP_ENV:'dev',PORT:'8080'})
 assert.deepEqual(requests[1].params,{})
 assert.equal($('count').textContent,'1 / 15')
 for(let i=0;i<15;i++){
  d.querySelectorAll('button.lesson')[i].click()
  await delay(10)
  assert.equal($('num').textContent,'Урок '+String(i+1).padStart(2,'0'))
  const lesson=prepare(i+1)
  assert.ok(read('../lessons/'+String(i+1).padStart(2,'0')+'.md').includes(guideMarkdown(lesson)))
  assert.equal($('guideNav').children.length,4)
  assert.equal(d.querySelectorAll('.guide-section').length,4)
  assert.equal(d.querySelectorAll('.guide-section:first-of-type dt').length,3)
  assert.equal(d.querySelector('.guide-transfer').textContent,lesson.transfer)
  assert.ok($('reading').textContent.includes(lesson.check))
  assert.ok($('reading').textContent.includes(lesson.out))
  assert.ok(d.querySelector('.guide-code span'))
  assert.ok(!$('solution').hidden)
  const choices=d.querySelectorAll('[data-guess]')
  assert.equal(choices.length,2)
  assert.notEqual(lesson.choices[0],lesson.choices[1])
  choices[1-lesson.correct].click()
  assert.equal($('guessResult').textContent,'Проверь ещё раз. '+lesson.why)
  choices[lesson.correct].click()
  assert.equal($('guessResult').textContent,'Верно. '+lesson.why)
  assert.equal(solutions.length,i)
  assert.ok(d.querySelector('[data-work]'))
  assert.equal(d.querySelectorAll('.steps li').length,3)
  assert.ok($('docExample')&&$('docMistake'))
  const sample=d.querySelector('.sample-input').textContent
  const output=d.querySelector('.sample-output').textContent
  assert.match(sample,/bash task\.sh/)
  assert.match(output,/Код выхода [01]/)
  assert.ok(output.includes('Что ещё проверит стенд'))
  if(i>0)assert.equal(d.querySelector('.custom-input'),null)
  if(i===1){
   assert.ok(sample.includes('$1 = portal') && sample.includes('дважды'))
   assert.ok(output.includes('portal/run/status'))
   assert.equal(d.querySelector('.sample-output pre code').textContent,'ready\n')
   $('docRedirect').click()
   assert.equal($('vAppend').textContent,'ready\nready')
   $('docPractice').click()
   assert.ok($('docs').hidden)
  }
  if(i===2)assert.ok(sample.includes('APP_ENV')&&sample.includes('PORT'))
  if(i===3){
   $('docPort').click()
   d.querySelector('[data-port="08"]').click()
   assert.match($('vRange').textContent,/Пропускаем/)
   $('docClose').click()
  }
  if(i===4){
   assert.ok(sample.includes('stdin')&&sample.includes('Anna'))
   $('docStreams').click()
   assert.equal($('vOut').textContent,'empty')
   d.querySelector('[data-channel="err"]').click()
   assert.equal($('vErr').textContent,'empty')
   $('docClose').click()
  }
  if(i===5){
   assert.ok(sample.includes('$2 = api v2'))
   $('docLoop').click()
   assert.equal($('vPass').textContent,'Проход 1 из 3')
   d.querySelector('[data-expansion="1"]').click()
   assert.equal($('vPrinted').textContent,'[web api v2 db]')
   $('docClose').click()
  }
  if(i===6){
   assert.ok(sample.includes('blue\n\ngreen'))
   $('docWhile').click()
   d.querySelector('[data-hosts="1"]').click()
   for(let j=0;j<3;j++)$('vNext').click()
   assert.equal($('vPrinted').textContent,'node=blue\nnode=green')
   d.querySelector('[data-tail="off"]').click()
   assert.equal($('vPrinted').textContent,'node=blue')
   assert.ok($('vNext').disabled)
   $('docClose').click()
  }
  if(i===7){
   $('docLogs').click()
   assert.ok(sample.includes($('vInput').textContent))
   $('vNext').click()
   $('vNext').click()
   assert.equal($('vCommand').textContent,'uniq -c')
   d.querySelector('[data-sorting="off"]').click()
   assert.equal($('vCommand').textContent,'uniq -c')
   $('vNext').click()
   assert.equal($('vResult').textContent,'1 /plan\n1 /api\n1 /plan')
   d.querySelector('[data-sorting="on"]').click()
   assert.equal($('vResult').textContent,'1 /api\n2 /plan')
   assert.ok(output.includes($('vResult').textContent))
   $('docClose').click()
  }
  if(i===8){
   assert.ok(output.includes('Код выхода 1'))
   $('docProbe').click()
   $('vNext').click()
   assert.ok($('vStatus').textContent.includes('→ 1'))
   d.querySelector('[data-mode="last"]').click()
   assert.ok($('vStatus').textContent.includes('→ 0'))
   d.querySelector('[data-mode="exit"]').click()
   assert.equal($('vPrinted').textContent,'green down')
   assert.ok($('vNext').disabled)
   $('docClose').click()
  }
  if(i===9){
   assert.ok(output.includes('750 app/start.sh'))
   $('docPermissions').click()
   assert.equal($('vMode').textContent,'644')
   for(const [group,bit] of [[0,1],[1,1],[2,4]]){
    d.querySelector(`[data-group="${group}"][data-bit="${bit}"]`).click()
   }
   assert.equal($('vMode').textContent,'750')
   assert.equal($('vFlags').textContent,'-rwxr-x---')
   $('docClose').click()
  }
  if(i===10){
   $('docMove').click()
   d.querySelector('[data-move="replace"]').click()
   d.querySelector('[data-confirm="n"]').click()
   assert.equal($('vMoveAfter').textContent,$('vMoveBefore').textContent)
   d.querySelector('[data-confirm="y"]').click()
   assert.equal($('vMoveAfter').textContent,'app.conf\nPORT=9000')
   $('docClose').click()
   $('docConfig').click()
   d.querySelector('[data-config="1"]').click()
   $('vNext').click()
   assert.equal($('vStaged').textContent,'PORT=81')
   assert.equal($('vFound').textContent,'found=1')
   $('vNext').click()
   assert.equal($('vStaged').textContent,'PORT=81')
   $('docClose').click()
  }
  if(i===11){
   $('docArchive').click()
   assert.equal($('vTarCommand').textContent,'tar -czf backup.tar.gz conf')
   d.querySelector('[data-archive="1"]').click()
   $('vNext').click()
   assert.ok($('vTarResult').textContent.includes('conf/.env'))
   d.querySelector('[data-archive="2"]').click()
   $('vNext').click()
   assert.ok(!$('vTarResult').textContent.includes('conf/.env'))
   $('docClose').click()
  }
  if(i===12){
   $('docRotation').click()
   assert.equal($('vForPaths').textContent,'logs/api.log\nlogs/web old.log')
   d.querySelector('[data-action="--apply"]').click()
   assert.equal($('vRotationArchive').textContent,'api.log\nweb old.log')
   d.querySelector('[data-rotation="2"]').click()
   assert.equal($('vForPaths').textContent,'(пусто)')
   d.querySelector('[data-glob="off"]').click()
   assert.equal($('vForPaths').textContent,'logs/*.log')
   assert.equal($('vRotationCode').textContent,'Код 1')
   $('docClose').click()
  }
  if(i===13){
   $('docReport').click()
   $('vNext').click()
   $('vNext').click()
   assert.equal($('vReportStatus').textContent,'cat 1 · sort 0 · итог 1')
   $('vNext').click()
   assert.equal($('vReport').textContent,'old')
   d.querySelector('[data-rule="off"]').click()
   assert.equal($('vReport').textContent,'(пусто)')
   d.querySelector('[data-source="0"]').click()
   assert.equal($('vReport').textContent,'a\nz')
   $('docClose').click()
  }
  if(i===14){
   assert.ok(sample.includes('$2 = v2')&&sample.includes('releases/v3/health'))
   $('docRelease').click()
   const deploy=d.querySelector('[data-release="deploy v2"]')
   deploy.click()
   deploy.click()
   assert.equal($('vActive').textContent,'v2')
   assert.equal($('vSaved').textContent,'v1')
   d.querySelector('[data-release="rollback"]').click()
   assert.equal($('vReleaseOutput').textContent,'stdout · active=v1')
   assert.equal($('vSaved').textContent,'v2')
   $('docClose').click()
  }
  for(const name of Array.from($('fileTabs').children).map(b=>b.title)){
   Array.from($('fileTabs').children).find(b=>b.title===name).click()
   assert.equal($('fileTabs').querySelector('.active').title,name)
  }
  $('docSyntax').click()
  assert.equal($('slideTitle').textContent,syntax[i].title)
  assert.equal(w.location.hash,'#docs/'+String(i+1).padStart(2,'0')+'/10')
  $('docClose').click()
  $('docBasics').click()
  assert.ok($('reading').textContent.includes(syntax[i].title))
  assert.ok($('reading').textContent.includes(syntax[i].out))

  assert.match($('reading').querySelector('h3').textContent,/С нуля/)
  assert.match($('reading').textContent,/Проверь себя/)
  if(i===4){
   for(const value of ['1>&2','2>&1','2>> errors.txt','stdout','stderr','exit 1']){
    assert.ok($('reading').textContent.includes(value),value)
   }
  }
  if(i===5){
   for(const value of ['"$@"','"$*"','"$service"','args=""','for service in','[api v2]']){
    assert.ok($('reading').textContent.includes(value),value)
   }
  }
  if(i===6){
   for(const value of ['while IFS= read -r line','|| [[ -n $line ]]','continue','done < hosts.txt','[  lab\\one  ]']){
    assert.ok($('reading').textContent.includes(value),value)
   }
  }
  if(i===7){
   for(const value of ['конвейер |','$0','$1 >= 500 && $1 < 600','/plan\n/api\n/plan','/api\n/plan\n/plan','uniq -c','print $1, $2']){
    assert.ok($('reading').textContent.includes(value),value)
   }
  }
  if(i===8){
   for(const value of ['case "$node" in',';;','*)','esac','return 1','exit 1','probe "$node" || status=1','exit "$status"']){
    assert.ok($('reading').textContent.includes(value),value)
   }
  }
  if(i===9){
   for(const value of ['2² = 4','2¹ = 2','2⁰ = 1','-rw-------','-rw-r--r--','-rwxr-x---','chmod go-r','chmod u+x','каталога']){
    assert.ok($('reading').textContent.includes(value),value)
   }
  }
  if(i===10){
   for(const value of ['[[ $line == PORT=* ]]','DB_PORT=80','found=1','(( found == 0 ))','>> app.new','mv app.new app.conf','mv app.new ready/','mv app.new ready/app.conf','mv -i app.new app.conf']){
    assert.ok($('reading').textContent.includes(value),value)
   }
  }
  if(i===11){
   for(const value of ['Архивация','Сжатие','-czf','-tzf','-xzf','-C restore','conf/.env','diff -r conf restore/conf','gzip -t']){
    assert.ok($('reading').textContent.includes(value),value)
   }
  }
  if(i===12){
   for(const value of ['logs/*.log','shopt -s nullglob','shopt -u nullglob','${file#*/}','${file##*/}','--dry-run','--apply','mv "$file" archive/','web old.log']){
    assert.ok($('reading').textContent.includes(value),value)
   }
  }
  if(i===13){
   for(const value of ['cat "$1"','sort -u','set -o pipefail','$(...)','tmp=$(mktemp ./report.XXXXXX) || exit 1',
    'trap \'rm -f "$tmp"\' EXIT','false || exit 1','mv "$tmp" report','Очистка']){
    assert.ok($('reading').textContent.includes(value),value)
   }
  }
  if(i===14){
   for(const value of ['deploy v2','rollback','active=$(cat current)','target=$(cat previous)','^v[0-9]+$',
    'releases/$target/health','$(cat "$health") != ok','unhealthy','usage','[[ $target != "$active" ]]','идемпотентностью']){
    assert.ok($('reading').textContent.includes(value),value)
   }
  }
  const check=$('reading').querySelector('details.self-check')
  assert.ok(!check.open&&check.querySelector('p').textContent.trim())
  check.querySelector('summary').click()
  assert.ok(check.open)
  assert.ok($('reading').textContent.length>500)
  if(i===3){
   assert.equal($('reading').querySelectorAll('table').length,4)
   for(const sign of ['=~','==','!=','-eq','-ne','-lt','-le','-gt','-ge','&&','||','<=']){
    assert.ok($('reading').textContent.includes(sign),sign)
   }
  }
  if(i===1){
   assert.match($('reading').textContent,/Чем отличаются > и >>/)
   assert.match($('reading').textContent,/ready\nready/)
  }
  assert.ok(!$('answer')&&!$('opt-answer'))
  const editor=$('editor').textContent
  const id=String(i+1).padStart(2,'0')
  $('tabs').children[2].click()
  assert.equal(solutions.length,i)
  assert.ok(!$('modal').open&&!$('opt-answer'))
  assert.equal($('answer').textContent,'Показать решение')
  assert.ok($('reading').querySelector('p').textContent.length>30)
  assert.ok(!$('reading').querySelector('pre'))
  $('answer').click()
  await delay(10)
  assert.equal(solutions.length,i+1)
  assert.equal(solutions[i],id)
  assert.ok($('modal').open&&$('demo'))
  const expected=files('solutions',id)
  assert.ok(d.querySelector('#modalBody .change [data-jump]'))
  for(const button of d.querySelectorAll('[data-solution]')){
   button.click()
   assert.equal(d.querySelector('[data-panel]:not([hidden])').dataset.panel,button.dataset.solution)
  }
  assert.deepEqual(Array.from(d.querySelectorAll('#modalBody h3'),h=>h.textContent),Object.keys(expected))
  assert.deepEqual(Array.from(d.querySelectorAll('#modalBody pre code'),el=>el.textContent),Object.values(expected))
  $('close').click()
  assert.equal($('editor').textContent,editor)
  assert.equal($('count').textContent,'1 / 15')
  assert.equal(runs,2)
  $('tabs').children[0].click()
  $('tabs').children[2].click()
  assert.ok(!$('modal').open&&$('answer'))
  $('tabs').children[0].click()
 }
 $('submit').click()
 await delay(15)
 assert.ok($('missing')&&!d.querySelector('.complete'))
 assert.equal(d.querySelectorAll('.scoreRow.ok').length,1)
 $('close').click()
 passed=Array.from({length:15},(_,i)=>String(i+1).padStart(2,'0'))
 const last=passed.pop()
 $('submit').click()
 await delay(15)
 assert.equal(d.querySelectorAll('.scoreRow.ok').length,14)
 assert.ok(!d.querySelector('.complete')&&!$('studentName'))
 $('close').click()
 passed.push(last)
 $('submit').click()
 await delay(15)
 assert.ok(d.querySelector('.complete'))
 assert.match($('modalBody').textContent,/Курс пройден/)
 assert.equal(d.querySelectorAll('.scoreRow.ok').length,15)
 assert.ok($('studentName')&&$('studentGroup'))
 $('close').click()
 $('openDocs').click()
 $('docClass').click()
 d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'End'}))
 assert.equal(d.querySelectorAll('.v-done').length,15)
 assert.equal($('docPractice').textContent,'Итоги курса')
 $('docPractice').click()
 await delay(15)
 assert.ok($('docs').hidden&&$('modal').open&&d.querySelector('.complete'))
 $('close').click()
 $('guide').click()
 await delay(15)
 assert.equal($('toast').hidden,true,$('toast').textContent)
 assert.ok($('modalBody').textContent.includes('Bash'))
 console.log('15 lessons, file tabs, hints, on-demand solutions, console, progress and guide OK')
} finally {w.close()}
