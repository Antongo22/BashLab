import {releaseCommands,runRelease} from './release.js'
import {sources,reportSteps} from './report.js'
import {rotationInputs,rotate} from './rotation.js'
import {archives,archiveSteps} from './archive.js'
import {configs,configSteps} from './config.js'
import {examples as fileExamples,classes,rights,fileMode,weights} from './permissions.js'
import {journals,logSteps} from './logs.js'
import {Copy,ChevronLeft,ChevronRight,RotateCcw,Check,ArrowRight} from 'lucide'

// The five presets use default IFS and a directory with only a.log and b.log.
const loopInputs=[
 ['web "api v2" db',['web','api v2','db']],
 ['a "" b',['a','','b']],
 ['"*" web web',['*','web','web']],
 ['""',['']],
 ['Нет аргументов',[]]
]
const loopRules=['"$@"','"$*"','$@','$*']

const hostFiles=[
 ['С \\n в конце','# lab\nblue\n\ngreen\n'],
 ['Без \\n в конце','# lab\nblue\n\ngreen'],
 ['Пустой файл','']
]

// A final read can return 1 and still supply a non-empty line.
function readSteps(text,keepTail){
 const steps=[],output=[]
 let offset=0
 while(true){
  const end=text.indexOf('\n',offset)
  const complete=end!==-1
  const line=text.slice(offset,complete?end:text.length)
  offset=complete?end+1:text.length
  const enter=complete||(keepTail&&line.length>0)
  const skip=enter&&(!line||line.startsWith('#'))
  if(enter&&!skip)output.push('node='+line)
  steps.push({line,code:complete?0:1,printed:output.join('\n'),
   test:complete?'read успешен':!keepTail?'Проверка остатка выключена':
    line?'[[ -n $line ]] → да':'[[ -n $line ]] → нет',
   action:!enter?(line?'Выход из цикла. Последняя запись потеряна.':'Конец файла. Данных больше нет, цикл завершён.'):
    skip?(line?'Комментарий → continue. Переходим к следующему read.':'Пустая строка → continue. Пропускаем печать.'):
    complete?'printf выводит имя узла.':'read вернул 1, но строка непустая. Печатаем последнее имя.'})
  if(!enter)break
 }
 return steps
}

const nodeLists=['green blue','blue green','blue blue','red blue']
function probeSteps(args,mode){
 const steps=[],printed=[]
 let status=0
 for(const node of args.split(' ')){
  const state=node==='blue'?'ok':node==='green'?'down':'unknown'
  const code=state==='ok'?0:1
  const stop=mode==='exit'&&code===1
  const before=status
  printed.push(node+' '+state)
  if(!stop&&(mode==='last'||code))status=code
  steps.push({node,branch:state==='unknown'?'*)':node+')',code,stop,before,status,output:printed.join('\n')})
  if(stop)break
 }
 return steps
}

// All examples are local to the slide. Only the editor calls the lab runner.
export function setupVisuals({icon,esc,formatCode,progress}){
 const $=id=>document.getElementById(id)
 let move=()=>{}
 const choice=(name,values)=>`<div class="v-choices">${values.map(([k,label])=>`<button data-${name}="${esc(k)}">${esc(label)}</button>`).join('')}</div>`
 const reset=`<button id="vReset" title="Начать сначала" aria-label="Начать сначала">${icon(RotateCcw,17)}</button>`
 const pane=(title,body)=>`<div class="v-pane"><div class="v-caption">${title}${reset}</div>${body}</div>`
 function html(v){
  switch(v.type){
   case 'walk':return `<div class="d-code v-walk"><div class="d-caption">${esc(v.name)}
    <button class="d-compact" id="docCopy" title="Скопировать пример" aria-label="Скопировать пример">${icon(Copy,17)}</button></div>
    <pre>${v.text.split('\n').map((line,i)=>`<span class="v-line" data-line="${i+1}">${formatCode(line)}</span>`).join('')}</pre></div>`
   case 'fix':return `<div class="d-code v-fix">
    <div class="v-path">${esc(v.name)}</div>
    <div class="v-wrong"><b>До исправления</b><pre>${formatCode(v.before)}</pre></div>
    <div class="v-right"><b>После исправления</b><pre>${formatCode(v.after)}</pre></div>
    <div class="v-outcome">${icon(Check,19)}${esc(v.result)}</div></div>`
   case 'streams':return pane('Вывод в два файла',`<div class="v-body">
     <div class="v-pair">stdin${choice('input',[['empty','Пустая строка'],['name','Anna']])}</div>
     <div class="v-pair">При ошибке${choice('channel',[['out','Без перенаправления'],['err','С >&2']])}</div>
     <div class="v-example" aria-live="polite">
       <small id="vBranch"></small><pre id="vPrint"></pre>
       <small>stdout → result.txt</small><pre class="v-file" id="vOut"></pre>
       <small>stderr → errors.txt</small><pre class="v-file" id="vErr"></pre>
     </div>
     <div id="vStatus" aria-live="polite"></div></div>`)
   case 'port':return pane('Первый аргумент',`<div class="v-body">
     ${choice('port',[['1','1'],['8080','8080'],['65535','65535'],['65536','65536'],['08','08'],['abc1','abc1'],['','Нет аргумента']])}
     <div class="v-example" aria-live="polite">
       <small>1. Формат</small><pre>[[ $port =~ ^[1-9][0-9]{0,4}$ ]]</pre>
       <pre id="vFormat" class="v-file"></pre>
       <small>2. Граница</small><pre>(( port &lt;= 65535 ))</pre>
       <pre id="vRange" class="v-file"></pre>
     </div>
     <div id="vStatus" aria-live="polite"></div></div>`)
   case 'redirect':return pane('Запись в одной папке',`<div class="v-body">
     <div class="v-pair">Запуски${choice('count',[[1,'Один'],[2,'Два'],[3,'Три']])}</div>
     <div class="v-example">
       <small>Текущий статус</small><pre>printf "ready\\n" &gt; status</pre>
       <pre class="v-file" id="vOverwrite"></pre>
       <small>Журнал событий</small><pre>printf "ready\\n" &gt;&gt; history.log</pre>
       <pre class="v-file" id="vAppend"></pre>
     </div>
     <div id="vStatus" aria-live="polite"></div></div>`)
   case 'loop':return pane('Аргументы запуска',`<div class="v-body">
     ${choice('args',loopInputs.map(([label],i)=>[i,label]))}
     <div class="v-pair">for service in ${choice('expansion',loopRules.map((label,i)=>[i,label]))}</div>
     <div class="v-pair"><strong id="vPass"></strong>
       <div class="v-bar">
        <button id="vPrev" aria-label="Предыдущий проход" title="Предыдущий проход (↑)">${icon(ChevronLeft,18)}</button>
        <button id="vNext" aria-label="Следующий проход" title="Следующий проход (↓)">${icon(ChevronRight,18)}</button>
       </div>
     </div>
     <div class="v-example" aria-live="polite">
       <pre id="vLoop"></pre><small id="vCurrent"></small>
       <pre class="v-file" id="vPrinted"></pre>
     </div>
     <div id="vStatus" aria-live="polite"></div></div>`)
   case 'while':return pane('Чтение hosts.txt',`<div class="v-body">
     ${choice('hosts',hostFiles.map(([title],i)=>[i,title]))}
     <div class="v-pair"><code>|| [[ -n $line ]]</code>${choice('tail',[['on','Вкл'],['off','Выкл']])}</div>
     <div class="v-pair"><strong id="vCall"></strong>
       <div class="v-bar">
        <button id="vPrev" aria-label="Предыдущий вызов read" title="Предыдущий вызов (↑)">${icon(ChevronLeft,18)}</button>
        <button id="vNext" aria-label="Следующий вызов read" title="Следующий вызов (↓)">${icon(ChevronRight,18)}</button>
       </div>
     </div>
     <div class="v-example" aria-live="polite">
       <small>hosts.txt</small><pre id="vHosts" class="v-file"></pre>
       <small id="vRead"></small><pre id="vTest" class="v-file"></pre>
       <small>stdout к этому шагу</small><pre id="vPrinted" class="v-file"></pre>
     </div>
     <div id="vStatus" aria-live="polite"></div></div>`)
   case 'logs':return pane('Конвейер · access.log',`<div class="v-body">
     ${choice('journal',journals.map(([title],i)=>[i,title]))}
     <div class="v-pair">Сортировка${choice('sorting',[['on','С sort'],['off','Без sort']])}</div>
     <div class="v-pair"><strong id="vStage"></strong>
       <div class="v-bar">
        <button id="vPrev" aria-label="Предыдущий этап" title="Предыдущий этап (↑)">${icon(ChevronLeft,18)}</button>
        <button id="vNext" aria-label="Следующий этап" title="Следующий этап (↓)">${icon(ChevronRight,18)}</button>
       </div>
     </div>
     <div class="v-example" aria-live="polite">
       <pre id="vCommand"></pre>
       <div class="v-log-columns">
        <div><small id="vSource"></small><pre class="v-file" id="vInput"></pre></div>
        <div><small>Вывод · stdout</small><pre class="v-file" id="vResult"></pre></div>
       </div>
     </div>
     <div id="vStatus" aria-live="polite"></div></div>`)
   case 'probe':return pane('Проверка узлов',`<div class="v-body">
     ${choice('nodes',nodeLists.map((args,i)=>[i,args]))}
     ${choice('mode',[['keep','|| status=1'],['exit','exit при сбое'],['last','status=$?']])}
     <div class="v-pair"><strong id="vCall"></strong>
       <div class="v-bar">
        <button id="vPrev" aria-label="Предыдущий вызов probe" title="Предыдущий вызов (↑)">${icon(ChevronLeft,18)}</button>
        <button id="vNext" aria-label="Следующий вызов probe" title="Следующий вызов (↓)">${icon(ChevronRight,18)}</button>
       </div>
     </div>
     <div class="v-example" aria-live="polite">
       <small id="vBranch"></small><pre class="v-file" id="vDecision"></pre>
       <small>stdout к этому шагу</small><pre id="vPrinted" class="v-file"></pre>
     </div>
     <div id="vStatus" aria-live="polite"></div></div>`)
   case 'permissions':return pane('Режим файла',`<div class="v-body">
     ${choice('preset',fileExamples.map(([file,mode])=>[mode,file+' · '+mode]))}
     <table class="v-rights">
      <thead><tr><th>Для кого</th>${rights.map(([,weight,label])=>`<th>${label}<br>${weight}</th>`).join('')}<th>Итого</th></tr></thead>
      <tbody>${classes.map((name,i)=>`<tr>
       <th scope="row">${name}</th>
       ${rights.map(([letter,weight,label])=>`<td><button data-bit="${weight}" data-group="${i}" aria-label="${name} · ${label}" title="${label} · ${weight}">${letter}</button></td>`).join('')}
       <td><b id="vDigit${i}"></b><small id="vSum${i}"></small></td>
      </tr>`).join('')}</tbody>
     </table>
     <div class="v-mode" aria-live="polite">
      <div><small>Биты</small><strong id="vBits"></strong></div>
      <div><small>chmod</small><strong id="vMode"></strong></div>
      <div><small>ls -l</small><strong id="vFlags"></strong></div>
     </div>
     <div id="vStatus" aria-live="polite"></div></div>`)
   case 'move':return pane('mv · путь и содержимое',`<div class="v-body">
     ${choice('move',[['name','Новое имя'],['folder','В папку'],['both','Имя и папка'],['replace','Замена']])}
     <div id="vMoveOptions" hidden>
      ${choice('confirm',[['plain','Без запроса'],['n','-i · нет (n)'],['y','-i · да (y)']])}
     </div>
     <div class="v-example" aria-live="polite">
       <pre id="vMoveCommand"></pre>
       <div class="v-log-columns">
        <div><small>До команды</small><pre class="v-file" id="vMoveBefore"></pre></div>
        <div><small>После команды</small><pre class="v-file" id="vMoveAfter"></pre></div>
       </div>
     </div>
     <div id="vStatus" aria-live="polite"></div></div>`)
   case 'config':return pane('Обновление app.conf',`<div class="v-body">
     ${choice('config',configs.map(([title],i)=>[i,title]))}
     <div class="v-pair"><code id="vPort"></code>${choice('run',[[1,'Запуск 1'],[2,'Запуск 2']])}</div>
     <div class="v-pair"><strong id="vConfigStep"></strong>
       <div class="v-bar">
        <button id="vPrev" aria-label="Предыдущий шаг" title="Предыдущий шаг (↑)">${icon(ChevronLeft,18)}</button>
        <button id="vNext" aria-label="Следующий шаг" title="Следующий шаг (↓)">${icon(ChevronRight,18)}</button>
       </div>
     </div>
     <div class="v-example" aria-live="polite">
       <div class="v-pair"><small id="vConfigAction"></small><b id="vFound"></b></div>
       <div class="v-log-columns">
        <div><small>app.conf</small><pre class="v-file" id="vOriginal"></pre></div>
        <div><small>app.new</small><pre class="v-file" id="vStaged"></pre></div>
       </div>
     </div>
     <div id="vStatus" aria-live="polite"></div></div>`)
   case 'archive':return pane('Проверка резервной копии',`<div class="v-body">
     ${choice('archive',archives.map(([title],i)=>[i,title]))}
     <div class="v-pair"><strong id="vArchiveStep"></strong>
       <div class="v-bar">
        <button id="vPrev" aria-label="Предыдущий шаг" title="Предыдущий шаг (↑)">${icon(ChevronLeft,18)}</button>
        <button id="vNext" aria-label="Следующий шаг" title="Следующий шаг (↓)">${icon(ChevronRight,18)}</button>
       </div>
     </div>
     <div class="v-example" aria-live="polite">
       <pre id="vTarCommand"></pre>
       <div class="v-log-columns">
        <div><small>Исходные файлы</small><pre class="v-file" id="vTarInput"></pre></div>
        <div><small id="vTarLabel"></small><pre class="v-file" id="vTarResult"></pre></div>
       </div>
     </div>
     <div id="vStatus" aria-live="polite"></div></div>`)
   case 'rotation':return pane('Ротация журналов',`<div class="v-body">
     ${choice('rotation',rotationInputs.map(([title],i)=>[i,title]))}
     ${choice('action',['--dry-run','--apply','--force'].map(arg=>[arg,arg]))}
     <div class="v-pair"><code>nullglob</code>${choice('glob',[['on','Вкл'],['off','Выкл']])}<strong id="vRotationCode"></strong></div>
     <div class="v-example v-rotation" aria-live="polite">
       <div><small id="vForCount"></small><pre class="v-file" id="vForPaths"></pre></div>
       <div><small>stdout</small><pre class="v-file" id="vRotationOut"></pre></div>
       <div><small>logs/ после запуска</small><pre class="v-file" id="vRotationLogs"></pre></div>
       <div><small>archive/ после запуска</small><pre class="v-file" id="vRotationArchive"></pre></div>
     </div>
     <div id="vStatus" aria-live="polite"></div></div>`)
   case 'pipeline':return pane('Обновление report',`<div class="v-body">
     ${choice('source',sources.map(([name,content],i)=>[i,name+(content===null?' · нет':content===''?' · пуст':'')]))}
     <div class="v-pair"><code>pipefail</code>${choice('rule',[['off','Выкл'],['on','Вкл']])}</div>
     <div class="v-pair"><strong id="vReportStep"></strong>
       <div class="v-bar">
        <button id="vPrev" aria-label="Предыдущий шаг" title="Предыдущий шаг (↑)">${icon(ChevronLeft,18)}</button>
        <button id="vNext" aria-label="Следующий шаг" title="Следующий шаг (↓)">${icon(ChevronRight,18)}</button>
       </div>
     </div>
     <div class="v-example" aria-live="polite">
       <pre id="vReportCmd"></pre>
       <div class="v-log-columns">
        <div><small>report.K7a2Qp</small><pre class="v-file" id="vTmp"></pre></div>
        <div><small>report</small><pre class="v-file" id="vReport"></pre></div>
       </div>
       <strong id="vReportStatus"></strong>
     </div>
     <div id="vStatus" aria-live="polite"></div></div>`)
   case 'release':return pane('Выпуск и откат',`<div class="v-body">
     ${choice('release',releaseCommands.map(cmd=>[cmd,cmd]))}
     <div class="v-strip">
       <div>current · активна<b id="vActive"></b></div>
       <div>previous · для отката<b id="vSaved"></b></div>
     </div>
     <div class="v-example" aria-live="polite">
       <small id="vReleaseStep"></small>
       <pre id="vHealth"></pre>
       <div class="v-pair"><strong id="vReleaseOutput"></strong><small id="vReleaseCode"></small></div>
     </div>
     <div id="vStatus" aria-live="polite"></div></div>`)
   case 'progress':{
    const done=progress()
    return `<div class="v-pane"><div class="v-caption">Прогресс на этом компьютере <strong>${done.length} / 15</strong></div><div class="v-body"><div class="v-grid">${Array.from({length:15},(_,i)=>{
     const n=String(i+1).padStart(2,'0'),ok=done.includes(n)
     return `<button data-lesson="${i+1}" class="${ok?'v-done':''}" aria-label="Урок ${n}${ok?', пройден':''}">${n}${ok?icon(Check,16):''}</button>`
    }).join('')}</div><div class="v-hint">Нажмите на номер для перехода к заданию. Скриншот для сдачи сделайте в «Итогах курса».</div></div></div>`
   }
   default:return ''
  }
 }
 function attach(v,openLesson){
  move=()=>{}
  const area=$('docPage')
  const items=attr=>Array.from(area.querySelectorAll('[data-'+attr+']'))
  const mark=(attr,k)=>items(attr).forEach(b=>b.setAttribute('aria-pressed',b.dataset[attr]===String(k)))
  const set=(id,value)=>$(id).textContent=value
  if(v.type==='walk'){
   const steps=v.steps
   let i=0
   area.querySelector('.d-copy').insertAdjacentHTML('beforeend',`<div class="v-stage">
    <div class="v-bar">
    <button id="vPrev" aria-label="Предыдущий шаг" title="Предыдущий шаг (↑)">${icon(ChevronLeft,18)}</button>
    ${steps.map((s,j)=>`<button data-frame="${j}" aria-label="Шаг ${j+1}">${j+1}</button>`).join('')}
    <button id="vNext" aria-label="Следующий шаг" title="Следующий шаг (↓)">${icon(ChevronRight,18)}</button>
    </div>
    <div aria-live="polite" class="v-text"><b id="vLabel"></b> <span id="vExplain"></span></div>
   </div>`)
   function paint(n){
    i=Math.max(0,Math.min(steps.length-1,n))
    const [a,b,c]=steps[i]
    items('line').forEach(line=>line.classList.toggle('marked',+line.dataset.line>=a&&+line.dataset.line<=b))
    set('vLabel',a===b?'Строка '+a:'Строки '+a+'–'+b)
    set('vExplain',c)
    mark('frame',i)
    $('vPrev').disabled=i===0
    $('vNext').disabled=i===steps.length-1
   }
   move=delta=>{paint(i+delta);return true}
   $('vNext').onclick=()=>move(1)
   $('vPrev').onclick=()=>move(-1)
   for(const btn of items('frame'))btn.onclick=()=>paint(+btn.dataset.frame)
   for(const line of items('line'))line.onclick=()=>paint(steps.findIndex(([a,b])=>+line.dataset.line>=a&&+line.dataset.line<=b))
   paint(0)
  }
  if(v.type==='streams'){
   let input,channel
   function paint(source,target){
    input=source
    channel=target
    mark('input',input)
    mark('channel',channel)
    const empty=input==='empty',redirect=channel==='err'
    set('vBranch',empty?'Сработало условие -z':'Имя непустое, ветка ошибки пропущена')
    set('vPrint',empty?"printf 'empty\\n'"+(redirect?' >&2':''):"printf 'owner=%s\\n' \"$name\"")
    set('vOut',!empty?'owner=Anna':redirect?'(пусто)':'empty')
    set('vErr',empty&&redirect?'empty':'(пусто)')
    set('vStatus',!empty?'Код 0 · Результат в stdout.':redirect?'Код 1 · Верно, сообщение в stderr.':'Код 1 · Ошибка проверки, empty попало в stdout.')
   }
   for(const el of items('input'))el.onclick=()=>paint(el.dataset.input,channel)
   for(const el of items('channel'))el.onclick=()=>paint(input,el.dataset.channel)
   $('vReset').onclick=()=>paint('empty','out')
   paint('empty','out')
  }
  if(v.type==='port'){
   function paint(port){
    mark('port',port)
    const valid=/^[1-9][0-9]{0,4}$/.test(port)
    const ok=valid&&Number(port)<=65535
    set('vFormat',valid?'Да, от 1 до 5 цифр без ведущего нуля':
     !port?'Нет, строка пустая':port.startsWith('0')?'Нет, первая цифра 0':'Нет, есть буквы')
    set('vRange',!valid?'Пропускаем из-за ошибки формата':ok?'Да, '+port+' ≤ 65535':'Нет, '+port+' > 65535')
    set('vStatus',ok?'stdout → ok · код 0':'stderr → bad port · код 2')
   }
   for(const el of items('port'))el.onclick=()=>paint(el.dataset.port)
   $('vReset').onclick=()=>paint('8080')
   paint('8080')
  }
  if(v.type==='redirect'){
   function paint(count){
    mark('count',count)
    set('vOverwrite','ready')
    set('vAppend',Array(count).fill('ready').join('\n'))
    set('vStatus',count===1?'Оба файла созданы. В каждом по одной строке.':
      `В status одна строка. В history.log теперь ${count} строки.`)
   }
   for(const el of items('count'))el.onclick=()=>paint(Number(el.dataset.count))
   $('vReset').onclick=()=>paint(1)
   paint(2)
  }
  if(v.type==='loop'){
   let sample,rule,words,step
   function showStep(index){
    step=Math.max(0,Math.min(index,words.length-1))
    set('vPass',words.length?`Проход ${step+1} из ${words.length}`:'0 проходов')
    set('vCurrent',words.length?`service = "${words[step]}" · Вывод к этому шагу`:'Тело цикла пропущено')
    set('vPrinted',words.length?words.slice(0,step+1).map(word=>'['+word+']').join('\n'):'(нет вывода)')
    $('vPrev').disabled=step===0
    $('vNext').disabled=step+1>=words.length
   }
   function choose(input,expansion){
    sample=input
    rule=expansion
    mark('args',sample)
    mark('expansion',rule)
    const args=loopInputs[sample][1]
    words=rule===0?args:rule===1?[args.join(' ')]:
     args.flatMap(arg=>arg==='*'?['a.log','b.log']:arg.split(' ').filter(Boolean))
    set('vLoop',`for service in ${loopRules[rule]}; do\n    printf "[%s]\\n" "$service"\ndone`)
    set('vStatus',rule===0?(args.length?'Каждому аргументу соответствует один проход.':'Список пуст. Перебирать нечего.'):
     rule===1?(args.join(' ')?'Имена соединены в одну строку через пробел.':'Получилась одна пустая строка.'):
     args.includes('*')?'Вместо * Bash подставил оба имени файла из папки.':
     args.includes('')?'Пустое значение без кавычек исчезло.':
     args.length?'Bash разделил api v2 на два слова.':'Аргументов нет, список пуст.')
    showStep(0)
   }
   move=delta=>{showStep(step+delta);return true}
   $('vNext').onclick=()=>move(1)
   $('vPrev').onclick=()=>move(-1)
   for(const el of items('args'))el.onclick=()=>choose(+el.dataset.args,rule)
   for(const el of items('expansion'))el.onclick=()=>choose(sample,+el.dataset.expansion)
   $('vReset').onclick=()=>choose(0,0)
   choose(0,0)
  }
  if(v.type==='while'){
   let sample,tail,steps,step
   function showRead(index){
    step=Math.max(0,Math.min(index,steps.length-1))
    const {line,code,printed,test,action}=steps[step]
    set('vCall',`Вызов read ${step+1} из ${steps.length}`)
    set('vRead',`Код read = ${code} · line = "${line}"`)
    set('vTest',test)
    set('vPrinted',printed||'(нет вывода)')
    set('vStatus',action)
    $('vPrev').disabled=step===0
    $('vNext').disabled=step===steps.length-1
   }
   function choose(file,rule,index){
    sample=file
    tail=rule
    mark('hosts',file)
    mark('tail',rule)
    const text=hostFiles[file][1]
    set('vHosts',text.replaceAll('\n','\\n')||'(пустой файл)')
    steps=readSteps(text,rule==='on')
    showRead(index)
   }
   move=delta=>{showRead(step+delta);return true}
   $('vNext').onclick=()=>move(1)
   $('vPrev').onclick=()=>move(-1)
   for(const el of items('hosts'))el.onclick=()=>choose(+el.dataset.hosts,tail,step)
   for(const el of items('tail'))el.onclick=()=>choose(sample,el.dataset.tail,step)
   $('vReset').onclick=()=>choose(0,'on',0)
   choose(0,'on',0)
  }
  if(v.type==='logs'){
   let journal,sorting,steps,index
   function showStage(pos){
    index=Math.max(0,Math.min(pos,steps.length-1))
    const {command,input,output,note}=steps[index]
    set('vStage',`Этап ${index+1} из ${steps.length}`)
    set('vCommand',command)
    set('vSource',index?'Ввод · stdin':'Файл · access.log')
    set('vInput',input||'(пусто)')
    set('vResult',output||'(пусто)')
    set('vStatus',note)
    $('vPrev').disabled=index===0
    $('vNext').disabled=index===steps.length-1
   }
   function choose(sample,mode,keepStage){
    const command=keepStage?steps[index].command:null
    journal=sample
    sorting=mode
    mark('journal',journal)
    mark('sorting',sorting)
    steps=logSteps(journals[journal][1],sorting==='on')
    const pos=steps.findIndex(step=>step.command===command)
    showStage(pos>=0?pos:command==='sort'?1:0)
   }
   move=delta=>{showStage(index+delta);return true}
   $('vNext').onclick=()=>move(1)
   $('vPrev').onclick=()=>move(-1)
   for(const el of items('journal'))el.onclick=()=>choose(+el.dataset.journal,sorting,true)
   for(const el of items('sorting'))el.onclick=()=>choose(journal,el.dataset.sorting,true)
   $('vReset').onclick=()=>choose(0,'on',false)
   choose(0,'on',false)
  }
  if(v.type==='probe'){
   let sample,mode,steps,index
   area.querySelector('.d-copy').insertAdjacentHTML('beforeend',`<div class="v-stage v-example"><pre id="vProbe"></pre></div>`)
   function showStep(pos){
    index=Math.max(0,Math.min(pos,steps.length-1))
    const {node,branch,code,stop,before,status,output}=steps[index]
    const last=index===steps.length-1
    for(const el of $('vProbe').children)el.classList.toggle('v-picked',el.textContent.trimStart().startsWith(branch))
    set('vCall',`Вызов ${index+1} · probe ${node}`)
    set('vBranch',`$1 = ${node} · ветка ${branch} · ${stop?'exit':'return'} ${code}`)
    const action=mode==='last'?'status=$?':code?'status=1':'Присваивание пропущено'
    set('vDecision',stop?'Выход из скрипта внутри probe':`${action} · status: ${before} → ${status}`)
    const result=stop?'exit 1 · Обработка сразу остановлена.':
     last?`exit "$status" → ${status}.`:`Дальше проверяем ${steps[index+1].node}.`
    set('vStatus',mode==='last'&&before===1&&!code?result+' Последний успех скрыл ошибку.':result)
    set('vPrinted',output)
    $('vPrev').disabled=index===0
    $('vNext').disabled=last
   }
   function choose(list,rule,pos){
    sample=list
    mode=rule
    mark('nodes',list)
    mark('mode',rule)
    const fail=rule==='exit'?'exit 1':'return 1'
    const call=rule==='last'?'probe "$node"; status=$?':'probe "$node" || status=1'
    const code=`probe() {
  case "$1" in
    blue)  printf "%s ok\\n" "$1"; return 0 ;;
    green) printf "%s down\\n" "$1"; ${fail} ;;
    *) printf "%s unknown\\n" "$1"; ${fail} ;;
  esac
}
status=0
for node in "$@"; do
  ${call}
done
exit "$status"`
    $('vProbe').innerHTML=code.split('\n').map(line=>`<span>${esc(line)}</span>`).join('\n')
    steps=probeSteps(nodeLists[list],rule)
    showStep(pos)
   }
   move=delta=>{showStep(index+delta);return true}
   $('vNext').onclick=()=>move(1)
   $('vPrev').onclick=()=>move(-1)
   for(const el of items('nodes'))el.onclick=()=>choose(+el.dataset.nodes,mode,0)
   for(const el of items('mode'))el.onclick=()=>choose(sample,el.dataset.mode,index)
   $('vReset').onclick=()=>choose(0,'keep',0)
   choose(0,'keep',0)
  }
  if(v.type==='permissions'){
   const bits=items('bit')
   let digits
   function paint(){
    const mode=digits.join('')
    mark('preset',mode)
    for(const button of bits){
     const {group,bit}=button.dataset
     button.setAttribute('aria-pressed',String(Boolean(digits[group]&bit)))
    }
    digits.forEach((value,i)=>{
     set('vDigit'+i,value)
     set('vSum'+i,weights(value))
    })
    set('vBits',digits.map(value=>value.toString(2).padStart(3,'0')).join(' '))
    set('vMode',mode)
    set('vFlags',fileMode(mode))
    const example=fileExamples.find(([,value])=>mode===value)
    set('vStatus',example?example[2]:`chmod ${mode} demo.txt`)
   }
   function choose(mode){
    digits=[...mode].map(Number)
    paint()
   }
   for(const button of bits)button.onclick=()=>{
    const {group,bit}=button.dataset
    digits[group]^=Number(bit)
    paint()
   }
   for(const el of items('preset'))el.onclick=()=>choose(el.dataset.preset)
   $('vReset').onclick=()=>choose('644')
   choose('644')
  }
  if(v.type==='move'){
   const examples={
    name:['app.conf','app.conf','Файл остался в той же папке. Имя app.new сменилось на app.conf.'],
    folder:['ready/','ready/app.new','Папка ready уже существует. Внутри неё появится файл с прежним именем app.new.'],
    both:['ready/app.conf','ready/app.conf','Папка ready уже существует. Переносим файл в неё и сразу даём ему имя app.conf.'],
    replace:['app.conf','app.conf','Оба файла доступны для записи. Обычный mv заменит старый app.conf без вопроса. В нём останется только новый порт.']
   }
   function paint(mode,answer='plain'){
    const [target,path,note]=examples[mode]
    const replace=mode==='replace'
    const before='app.new\nPORT=9000'+(replace?'\n\napp.conf\nPORT=80':'')
    mark('move',mode)
    mark('confirm',answer)
    $('vMoveOptions').hidden=!replace
    set('vMoveCommand',(answer==='plain'?'mv':'mv -i')+' app.new '+target)
    set('vMoveBefore',before)
    set('vMoveAfter',answer==='n'?before:path+'\nPORT=9000')
    set('vStatus',answer==='n'?'Ты отказался от замены. Оба файла и их содержимое сохранились.':
     answer==='y'?'Замена подтверждена. Теперь в app.conf записан новый порт, а имени app.new больше нет.':note)
   }
   for(const el of items('move'))el.onclick=()=>paint(el.dataset.move)
   for(const el of items('confirm'))el.onclick=()=>paint('replace',el.dataset.confirm)
   $('vReset').onclick=()=>paint('name')
   paint('name')
  }
  if(v.type==='config'){
   let sample,run,steps,index
   function showStep(pos){
    index=Math.max(0,Math.min(pos,steps.length-1))
    const {title,action,note,source,staged,found}=steps[index]
    set('vConfigStep',`${index+1} / ${steps.length} · ${title}`)
    set('vConfigAction',action)
    set('vFound','found='+found)
    set('vOriginal',source)
    set('vStaged',staged===null?'(нет файла)':staged||'(пусто)')
    set('vStatus',note)
    $('vPrev').disabled=index===0
    $('vNext').disabled=index===steps.length-1
   }
   function choose(input,pass){
    sample=input
    run=pass
    mark('config',sample)
    mark('run',run)
    const [,port,original]=configs[sample]
    set('vPort',`$1 = ${port}`)
    steps=configSteps(original,port)
    if(run===2)steps=configSteps(steps.at(-1).source,port)
    showStep(0)
   }
   move=delta=>{showStep(index+delta);return true}
   $('vNext').onclick=()=>move(1)
   $('vPrev').onclick=()=>move(-1)
   for(const el of items('config'))el.onclick=()=>choose(+el.dataset.config,run)
   for(const el of items('run'))el.onclick=()=>choose(sample,+el.dataset.run)
   $('vReset').onclick=()=>choose(0,1)
   choose(0,1)
  }
  if(v.type==='archive'){
   let steps,index
   function showStep(pos){
    index=Math.max(0,Math.min(pos,steps.length-1))
    const [title,command,label,result,note]=steps[index]
    set('vArchiveStep',`${index+1} / ${steps.length} · ${title}`)
    set('vTarCommand',command)
    set('vTarLabel',label)
    set('vTarResult',result)
    set('vStatus',note)
    $('vPrev').disabled=index===0
    $('vNext').disabled=index===steps.length-1
   }
   function choose(sample){
    mark('archive',sample)
    set('vTarInput',[...archives[sample][1],'secret'].join('\n'))
    steps=archiveSteps(archives[sample])
    showStep(0)
   }
   move=delta=>{showStep(index+delta);return true}
   $('vNext').onclick=()=>move(1)
   $('vPrev').onclick=()=>move(-1)
   for(const el of items('archive'))el.onclick=()=>choose(+el.dataset.archive)
   $('vReset').onclick=()=>choose(0)
   choose(0)
  }
  if(v.type==='rotation'){
   let sample,mode,glob
   const listing=items=>items===null?'(нет папки)':items.join('\n')||'(пусто)'
   function paint(input,action,option){
    sample=input
    mode=action
    glob=option
    mark('rotation',sample)
    mark('action',mode)
    mark('glob',glob)
    const result=rotate(sample,mode,glob==='on')
    set('vForCount',result.code===2?'До for не дошли':'Пути для for · '+result.paths.length)
    set('vForPaths',listing(result.paths))
    set('vRotationOut',listing(result.stdout))
    set('vRotationLogs',listing(result.logs))
    set('vRotationArchive',listing(result.archive))
    set('vRotationCode','Код '+result.code)
    set('vStatus',result.note)
   }
   for(const el of items('rotation'))el.onclick=()=>paint(+el.dataset.rotation,mode,glob)
   for(const el of items('action'))el.onclick=()=>paint(sample,el.dataset.action,glob)
   for(const el of items('glob'))el.onclick=()=>paint(sample,mode,el.dataset.glob)
   $('vReset').onclick=()=>paint(0,'--dry-run','on')
   paint(0,'--dry-run','on')
  }
  if(v.type==='pipeline'){
   let sample,rule,index,steps
   const contents=value=>value===null?'(нет файла)':value||'(пусто)'
   function showStep(pos){
    index=Math.max(0,Math.min(pos,steps.length-1))
    const {title,command,tmp,report,note,status}=steps[index]
    set('vReportStep',`${index+1} / ${steps.length} · ${title}`)
    set('vReportCmd',command)
    set('vTmp',contents(tmp))
    set('vReport',contents(report))
    set('vReportStatus',status)
    set('vStatus',note)
    $('vPrev').disabled=index===0
    $('vNext').disabled=index===steps.length-1
   }
   function choose(input,option,pos){
    sample=input
    rule=option
    mark('source',sample)
    mark('rule',rule)
    steps=reportSteps(sample,rule==='on')
    showStep(pos)
   }
   move=delta=>{showStep(index+delta);return true}
   $('vNext').onclick=()=>move(1)
   $('vPrev').onclick=()=>move(-1)
   for(const el of items('source'))el.onclick=()=>choose(+el.dataset.source,rule,index)
   for(const el of items('rule'))el.onclick=()=>choose(sample,el.dataset.rule,index)
   $('vReset').onclick=()=>choose(2,'on',0)
   choose(2,'on',0)
  }
  if(v.type==='release'){
   let state,step
   function show(command){
    const {current,previous,check,code,output,note}=state
    set('vActive',current)
    set('vSaved',previous)
    set('vReleaseStep',step?`Шаг ${step} · bash task.sh ${command}`:'Исходные файлы')
    set('vHealth',check)
    set('vReleaseOutput',step?`${code?'stderr':'stdout'} · ${output}`:'Выбери команду')
    set('vReleaseCode',step?'Код '+code:'')
    set('vStatus',note)
   }
   function resetRelease(){
    step=0
    state={current:'v1',previous:'v0',check:'v2 · ok     v3 · down     v9 · нет файла',
     note:'Работает v1. Если выполнить rollback прямо сейчас, активной станет v0.'}
    show()
   }
   for(const el of items('release'))el.onclick=()=>{
    state=runRelease(state,el.dataset.release)
    step++
    show(el.dataset.release)
   }
   $('vReset').onclick=resetRelease
   resetRelease()
  }
  if(v.type==='progress')for(const el of items('lesson'))el.onclick=()=>openLesson(+el.dataset.lesson)
 }
 return {html,attach,move:delta=>move(delta)}
}
