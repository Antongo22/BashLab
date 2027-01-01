import {setupEditorFiles} from './editor-files.js'
import {setupEditorHelp} from './editor-help.js'
import {references,describeTreePath} from './file-tree-guide.js'
import './style.css'
import {workshop,exampleCode} from './workshop.js'
import {prepare} from './preparation.js'
import {solutionView,bindSolution} from './solution.js'
import {setupDocs} from './docs'
import {course} from './course'
import MarkdownIt from 'markdown-it'
import {EditorState} from '@codemirror/state'
import {EditorView,keymap,lineNumbers,highlightActiveLine,highlightActiveLineGutter,drawSelection} from '@codemirror/view'
import {history,defaultKeymap,historyKeymap,indentWithTab} from '@codemirror/commands'
import {highlightSelectionMatches,searchKeymap} from '@codemirror/search'
import {StreamLanguage} from '@codemirror/language'

import {bashTokens} from './bash-tokens.js'
const bash=StreamLanguage.define(bashTokens)
import {syntaxHighlighting,HighlightStyle,indentUnit,bracketMatching} from '@codemirror/language'
import {tags} from '@lezer/highlight'
import {PanelLeft,ChevronRight,BookOpen,Moon,Sun,Laptop,Check,Clock3,ListChecks,Lightbulb,ChevronLeft,ArrowRight,FileCode2,RotateCcw,Maximize2,Minimize2,Play,CircleCheck,Ellipsis,SquareTerminal,FolderOpen,Trash2,ChevronDown,ChevronUp,X,Copy,Settings2,BookOpenText,Square,LoaderCircle,CloudCheck,Cloud,Code2,CircleAlert,Info,Monitor,CheckCheck} from 'lucide'

const $=id=>document.getElementById(id)
const html=(id,content)=>$(id).innerHTML=content
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon=(svg,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${svg.map(([tag,attr])=>`<${tag} ${Object.entries(attr).map(([k,v])=>`${k}="${v}"`).join(' ')}/>`).join('')}</svg>`
const md=new MarkdownIt({html:false,linkify:false})
const num=n=>String(n).padStart(2,'0')
const token=document.querySelector('[name="lab-token"]').content
let n=1, lab, progress=[], tab=0, editor, file, states={}, params={}, timer, saving, busy=false, job, loading=false, consoleMode=0
let completed=null, noticeTimer, lastOutput='', finalMessage=''
async function api(path,body={}){
 const response=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Lab-Token':token},body:JSON.stringify(body)})
 const value=await response.json()
 if(!response.ok) throw Error(value.error||'Ошибка подключения')
 return value
}
function notice(msg){
 clearTimeout(noticeTimer)
 $('toast').textContent=msg
 $('toast').hidden=false
 noticeTimer=setTimeout(()=>$('toast').hidden=true,5300)
}
const report=error=>notice(error.message==='Failed to fetch'?'Сервер недоступен. Запусти ./lab web и обнови страницу.':error.message)
const click=(id,fn)=>$(id).onclick=async e=>{try{await fn(e)}catch(error){report(error)}}
function modal(title,content){
 $('modalTitle').textContent=title
 html('modalBody',content)
 if(!$('modal').open)$('modal').showModal()
 $('modalBody').scrollTop=0
 enhance($('modalBody'))
}
function close(){$('modal').close()}
function codebox(code){return `<pre><code>${esc(code)}</code></pre>`}
function enhance(el){
 if(el===$('reading')){
  for(const node of el.querySelectorAll('code')){
   const path='до/'+node.textContent
   if(node.closest('pre,a')||!Object.hasOwn(lab.references,path))continue
   const button=document.createElement('button')
   button.className='input-link'
   button.title='Открыть входной файл '+node.textContent
   button.textContent=node.textContent
   button.onclick=()=>switchFile(path)
   node.replaceWith(button)
  }
 }
 el.querySelectorAll('pre').forEach(pre=>{
  const copy=document.createElement('button')
  copy.className='copy icon'
  copy.title='Скопировать'
  copy.setAttribute('aria-label','Скопировать')
  copy.innerHTML=icon(Copy,16)
  copy.onclick=async()=>{
   try{await navigator.clipboard.writeText(pre.querySelector('code').textContent);copy.innerHTML=icon(Check,16);setTimeout(()=>copy.innerHTML=icon(Copy,16),1600)}
   catch{notice('Выдели текст и скопируй его вручную.')}
  }
  pre.append(copy)
 })
 el.querySelectorAll('a[href]').forEach(a=>{
  const href=a.getAttribute('href')
  a.onclick=async e=>{
   e.preventDefault()
   if(href.startsWith('https://')){window.open(href,'_blank','noopener');return}
   if(href.includes('work/')){
    const name=Object.keys(lab.files).find(name=>href.endsWith('/'+name))
    if(name){close();switchFile(name);return}
   }
   const lesson=href.match(/^(\d\d)\.md$/)
   if(lesson){close();go(+lesson[1]);return}
   notice('Относительный путь в BashLab • '+href)
  }
 })
}

const highlight=HighlightStyle.define([
 {tag:[tags.propertyName,tags.attributeName,tags.labelName],color:'#83baff'},
 {tag:[tags.string,tags.special(tags.string)],color:'#a7e6bd'},
 {tag:[tags.keyword,tags.bool,tags.null],color:'#cfabff'},
 {tag:tags.number,color:'#ffca90'},
 {tag:[tags.comment],color:'#8997af',fontStyle:'italic'},
 {tag:[tags.punctuation,tags.separator,tags.operator,tags.meta],color:'#abbad6'}
])
const selectionHelp=setupEditorHelp({icon,esc,
 context:()=>({lesson:num(n),files:lab.files,references:lab.references,inputs:lab.inputs,observations:lab.observations}),
 openSource(name,line){
  if(loading||busy)return
  switchFile(name)
  const doc=editor.state.doc
  const anchor=doc.line(Math.max(1,Math.min(line,doc.lines))).from
  editor.dispatch({selection:{anchor},effects:EditorView.scrollIntoView(anchor,{y:'center'})})
  editor.focus()
 }
})
const editorFiles=setupEditorFiles({icon,esc,select:switchFile})
let lastWork,scrolls={}
function stateFor(name){
 const ref=lab.references[name]
 return EditorState.create({doc:ref?ref.text:lab.files[name],extensions:[
  selectionHelp.extension(name),
  ref?[EditorState.readOnly.of(true),EditorView.editable.of(false),EditorView.contentAttributes.of({tabindex:'0','aria-readonly':'true'})]:[],
  lineNumbers(),highlightActiveLineGutter(),highlightActiveLine(),drawSelection(),history(),highlightSelectionMatches(),bracketMatching(),indentUnit.of('  '),
  name.endsWith('.sh')?bash:[],syntaxHighlighting(highlight),
  keymap.of([{key:'Mod-s',run(){save().catch(report);return true}},{key:'Mod-Enter',run(){start('run');return true}},...defaultKeymap,...historyKeymap,...searchKeymap,indentWithTab]),
  EditorView.lineWrapping,EditorView.darkTheme.of(true),EditorView.contentAttributes.of({'aria-label':'Редактор '+name,'aria-describedby':ref?'refMode refDescription selectionTip':'selectionTip',spellcheck:'false'}),
  EditorView.updateListener.of(u=>{
   if(ref||!u.docChanged)return
   lab.files[name]=u.state.doc.toString()
   if(lab.observations){
    delete lab.observations
    refreshReferences()
   }
   updateSaved()
   clearTimeout(timer)
   timer=setTimeout(()=>save().catch(report),550)
  })
 ]})
}
function switchFile(name){
 if(!Object.hasOwn(lab.files,name)&&!Object.hasOwn(lab.references,name))return
 selectionHelp.dismiss(editor)
 if(name===file){editorFiles.activate(name);return}
 if(editor&&file){states[file]=editor.state;scrolls[file]=editor.scrollSnapshot()}
 file=name
 const state=states[name]||stateFor(name)
 if(!editor)editor=new EditorView({state,parent:$('editor')})
 else{
  editor.setState(state)
  editor.dispatch({effects:scrolls[name]||EditorView.scrollIntoView(0,{y:'start'})})
 }
 const locked=!!lab.references[name]
 if(!locked)lastWork=name
 editorFiles.activate(name)
 $('reset').disabled=busy||locked
 $('refBar').hidden=!locked
 if(locked){
  $('backToWork').textContent='К работе · '+lastWork
  $('backToWork').onclick=()=>switchFile(lastWork)
  $('refDescription').textContent=describeTreePath(name,num(n))[1]+' «Запустить» использует work.'
 }
 $('type').textContent=name.endsWith('.sh')?'Bash':'Текст'
}

// Dynamic input and output snapshots never enter lab.files or autosave.
function refreshReferences(){
 if(file&&lab.references[file])switchFile('task.sh')
 for(const name of Object.keys(lab.references)){
  delete states[name]
  delete scrolls[name]
 }
 lab.references=references(num(n),lab)
 editorFiles.setFiles(num(n),Object.keys(lab.files),lab.references)
 editorFiles.activate(file)
}
const dirty=()=>lab&&JSON.stringify(lab.files)!==lab.saved
function updateSaved(){
 const s=dirty()
 html('saved',icon(s?Cloud:CloudCheck,16)+`<span>${s?'Сохранить':'Сохранено'}</span>`)
 $('saved').classList.toggle('dirty',s)
}
async function save(){
 clearTimeout(timer)
 if(saving)await saving
 if(!dirty()||job)return
 const now=JSON.stringify(lab.files)
 saving=api('save',{lesson:num(n),revision:lab.revision,files:lab.files}).then(({revision,passed})=>{
  progress=passed;completed=null;renderNav()
  lab.revision=revision
  lab.saved=now;updateSaved()
 }).finally(()=>{saving=null})
 await saving
 if(dirty())return save()
}
window.addEventListener('beforeunload',event=>{
 if(dirty()){event.preventDefault();event.returnValue=true}
})
function renderNav(){
 $('submit').classList.toggle('allDone',progress.length===15)
 html('count',`${progress.length}<span> / 15</span>`)
 $('fill').style.width=progress.length/15*100+'%'
 html('course',course.map(([label],i)=>{
  const done=progress.includes(num(i+1))
  const heading=i===0?'Основы Bash':i===7?'Администрирование':i===14?'Итоговый проект':''
  return (heading?`<h3>${heading}</h3>`:'')+`<button class="lesson ${n===i+1?'active':''} ${done?'done':''}" aria-current="${n===i+1?'step':'false'}">
    <i>${done?icon(Check,12):n===i+1?icon(Play,9):''}</i><span>${num(i+1)}</span>${label}</button>`
 }).join(''))
 $('course').querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>go(i+1))
 html('env',`<i></i>Docker${icon(ChevronDown,14)}`)
 $('env').title='Среда выполнения'
}
function highlighted(text,name){
 return exampleCode(text,bash.parser,highlight,esc)
}
function renderReading(){
 const [,,summary,steps,,tip]=course[n-1]
 const [assignment,theoryAndHint]=lab.text.split('\n## Теория\n')
 const [theory,hint]=theoryAndHint.split('\n## Подсказка\n')
 const inputs=assignment.split('\n## Входные данные\n')[1].split('\n## Что нужно сделать\n')[0]
 const outputs=assignment.split('\n## Ожидаемый результат\n')[1]
 const overrides=Object.entries(params).map(([k,v])=>k+'='+v).join('\n')
 const labels=['Задание','Теория','Подсказка']
 html('tabs',labels.map((l,i)=>`<button class="${tab===i?'on':''}">${icon([ListChecks,BookOpen,Lightbulb][i],17)}${l}</button>`).join(''))
 Array.from($('tabs').children).forEach((btn,i)=>btn.onclick=()=>{tab=i;renderReading()})
 if(tab===0){
  html('reading',`<p class="summary">${md.renderInline(summary)}</p>
    <div class="lesson-links">
     <button id="docBasics" class="secondary">С нуля</button>
     <button id="docSyntax" class="secondary">Разбор синтаксиса</button>
     <button id="docExample" class="secondary">${icon(BookOpenText,16)}Пример по шагам</button>
     <button id="docMistake">${icon(Lightbulb,16)}Частая ошибка</button>
     ${n===11?'<button id="docMove" class="secondary">Как работает mv</button><button id="docConfig" class="secondary">Разбор app.conf по шагам</button>':''}
     ${n===12?'<button id="docArchive" class="secondary">Проверка архива по шагам</button>':''}
     ${n===13?'<button id="docRotation" class="secondary">Сравнить --dry-run и --apply</button>':''}
     ${n===14?'<button id="docReport" class="secondary">Проверить отчёт по шагам</button>':''}
     ${n===15?'<button id="docRelease" class="secondary">Выпуск и откат версий</button>':''}
     ${n===10?'<button id="docPermissions" class="secondary">Подобрать права chmod</button>':''}
     ${n===9?'<button id="docProbe" class="secondary">Опыт с return и exit</button>':''}
     ${n===8?'<button id="docLogs" class="secondary">Конвейер по шагам</button>':''}
     ${n===7?'<button id="docWhile" class="secondary">Опыт с while и read</button>':''}
     ${n===6?'<button id="docLoop" class="secondary">Опыт с for, $@ и $*</button>':''}
     ${n===5?'<button id="docStreams" class="secondary">Опыт с stdout и stderr</button>':''}
     ${n===4?'<button id="docPort" class="secondary">Опыт с =~ и &lt;=</button>':''}
     ${n===2?'<button id="docRedirect" class="secondary">Опыт с &gt; и &gt;&gt;</button>':''}
    </div>
    <h2>Входные данные${overrides?' по умолчанию':''}</h2>
    ${overrides?`<div class="custom-input"><strong>Для «Запустить» ты изменил ввод</strong>${codebox(overrides)}<button id="editInput">Изменить параметры</button></div>`:''}
    <div class="sample-input">${md.render(inputs)}</div>
    <h2>Что нужно сделать</h2>
    <ol class="steps">${steps.map(step=>`<li>${md.renderInline(step)}</li>`).join('')}</ol>
    <h2>Ожидаемый результат${overrides?' для исходных данных':''}</h2>
    <div class="sample-output">${md.render(outputs)}</div>
    <div class="tip">${icon(Info,18)}<div>${md.renderInline(tip)}</div></div>`)
  click('docBasics',()=>$('tabs').children[1].click())
  click('docSyntax',()=>docs.example(n,10))
  if(n===11){
   click('docMove',()=>docs.example(11,9))
   click('docConfig',()=>docs.example(11,2))
  }
  if(n===12)click('docArchive',()=>docs.example(12,2))
  if(n===13)click('docRotation',()=>docs.example(13,2))
  if(n===14)click('docReport',()=>docs.example(14,2))
  if(n===15)click('docRelease',()=>docs.example(15,2))
  if(n===10)click('docPermissions',()=>docs.example(10,2))
  if(n===9)click('docProbe',()=>docs.example(9,2))
  if(n===8)click('docLogs',()=>docs.example(8,2))
  if(n===7)click('docWhile',()=>docs.example(7,2))
  if(n===6)click('docLoop',()=>docs.example(6,2))
  if(n===5)click('docStreams',()=>docs.example(5,2))
  if(n===4)click('docPort',()=>docs.example(4,2))
  if(n===2)click('docRedirect',()=>docs.example(2,2))
  if(overrides)click('editInput',()=>$('opt-params').click())
  click('docExample',()=>docs.example(n,4))
  click('docMistake',()=>docs.example(n,5))
 }else if(tab===1){
  html('reading','<div class="lesson-links"><button id="theorySyntax">Разбор синтаксиса</button><button id="tryExample">Запустить пример</button></div>'+md.render(theory))
  click('theorySyntax',()=>docs.example(n,10))
  click('tryExample',()=>start('example'))
  const label=Array.from($('reading').querySelectorAll('p > strong:first-child')).find(el=>el.textContent==='Ответ.')
  if(label){
   const answer=label.parentElement,details=document.createElement('details')
   details.className='self-check'
   details.innerHTML='<summary>Показать ответ</summary>'
   label.remove()
   answer.replaceWith(details)
   details.append(answer)
  }
 }
 else {
  html('reading',`<button class="secondary" id="hintSyntax">Разбор синтаксиса</button><h2>Подсказка к уроку ${num(n)}</h2>${md.render(hint)}`)
  click('hintSyntax',()=>docs.example(n,10))
  if(lab.hasSolution){
   const next=$('reading').querySelector('p:last-child > a:only-child')?.parentElement
   const button=`<p><button class="secondary" id="answer" aria-haspopup="dialog">${icon(Code2)}Показать решение</button></p>`
   if(next)next.insertAdjacentHTML('beforebegin',button)
   else $('reading').insertAdjacentHTML('beforeend',button)
   click('answer',showAnswer)
  }
 }
 if(tab===1){
  $('reading').insertAdjacentHTML('afterbegin','<select id="jumpTheory" aria-label="Разделы теории"></select>')
  const headings=Array.from($('reading').querySelectorAll('h3,h4'))
  $('jumpTheory').innerHTML='<option value="">Разделы теории</option>'+headings.map((el,i)=>`<option value="${i}">${el.tagName==='H4'?'↳ ':''}${esc(el.textContent)}</option>`).join('')
  $('jumpTheory').onchange=e=>{
   const target=headings[e.target.value]
   if(target)$('reading').scrollTop+=target.getBoundingClientRect().top-$('jumpTheory').getBoundingClientRect().bottom-12
   else $('reading').scrollTop=0
  }
 }
 $('solution').hidden=!(lab.hasSolution)
 $('reading').onscroll=null
 if(tab===0)workshop({root:$('reading'),n,lab,switchFile,esc,codebox,highlighted,
  showHint:()=>$('tabs').children[2].click(),runSample:()=>start('example')})
 enhance($('reading'));$('reading').scrollTop=0
}
async function showAnswer(event){
 if(loading||busy||!lab)return
 const button=event.currentTarget,current=lab
 button.disabled=true
 try{
  const files=await api('solution',{lesson:num(n)})
  if(lab!==current||busy||loading||!$('docs').hidden||$('modal').open)return
  const code=solutionView({lesson:prepare(n),files,work:lab.files,esc,highlighted})
  const target='Эталон запустится в новом контейнере.'
  modal('Решение · '+course[n-1][0],`<p>Сравни решение со своим кодом. Для зачёта вернись в редактор и нажми «Проверить».</p>
   ${code}<p>${target} Твой код в редакторе сохранится.</p>
   <button class="primary" id="demo">${icon(Play,16)}Запустить эталон</button>`)
  bindSolution($('modalBody'),file,(name,line)=>{
   close()
   switchFile(name)
   if(line){
    const anchor=editor.state.doc.line(Math.min(line,editor.state.doc.lines)).from
    editor.dispatch({selection:{anchor},effects:EditorView.scrollIntoView(anchor,{y:'center'})})
   }
   editor.focus()
  })
  click('demo',()=>{close();start('demo')})
 }finally{button.disabled=false}
}
function present(){
 const [title,mins]=course[n-1]
 document.title=title+' · BashLab'
 $('title').textContent=title
 $('num').textContent='Урок '+num(n)
 html('duration',icon(Clock3,14)+mins+' мин')
 $('crumbNum').textContent='Урок '+num(n)
 $('pager').textContent=`${n} из 15`
 $('previous').disabled=n===1
 html('next',(n===15?'К итогам':'Следующий урок')+icon(ArrowRight,16))
 params={};renderNav();renderReading();file=null;states={};scrolls={}
 editorFiles.setFiles(num(n),Object.keys(lab.files),lab.references)
 switchFile(Object.keys(lab.files).sort().at(-1))
 updateSaved()
 lastOutput='';finalMessage='';refreshMenu();displayConsole(0);paintOutput()
}
async function go(index,initial=false){
 if(loading||busy){notice('Сначала дождись завершения запуска.');return}
 document.body.classList.remove('drawer','full')
 if(index===n&&lab)return
 loading=true
 $('editor').inert=true
 try{
  await save()
  const data=await api('lesson',{lesson:num(index)})
  n=index;lab=data;lab.references=references(num(n),lab);lab.saved=JSON.stringify(data.files);tab=0
  localStorage.lastLesson=n
  if(!initial&&location.hash!=='#'+num(n))historyPush(n)
  present()
  if(!initial&&innerWidth<=820)window.scrollTo(0,0)
  const active=$('course').querySelector('.active')
  if(active.offsetTop+active.offsetHeight>$('course').scrollTop+$('course').clientHeight||active.offsetTop<$('course').scrollTop)$('course').scrollTop=active.offsetTop-70
 }catch(err){report(err)}finally{loading=false;$('editor').inert=false}
}
function historyPush(index){window.history.pushState(null,'','#'+num(index))}
const docs=setupDocs({icon,esc,current:()=>n,openLesson:go,progress:()=>progress,results:()=>showSubmission().catch(report)})
window.onpopstate=()=>{
 if(!docs.fromURL())go(validIndex(location.hash.slice(1))||1,true)
}
function validIndex(v){return +v>=1&&+v<=15&&Number.isInteger(+v)?+v:null}


function refreshMenu(){
 html('extras',[
  [icon(BookOpenText,16),'Запустить пример','example'],
  [ScrollIcon(),'Синтаксис · bash -n','plan'],
  [icon(Settings2,16),'Свои данные'+(Object.keys(params).length?' • '+Object.keys(params).length:''),'params']
 ].map(([svg,text,id])=>`<button id="opt-${id}">${svg}${text}</button>`).join(''))
 click('opt-example',()=>start('example'))
 click('opt-plan',()=>start('plan'))
 click('opt-params',()=>{
  modal('Свои данные','<p>Переопредели ввод для кнопки «Запустить». Каждое поле на отдельной строке. Проверка и эталон используют данные урока.</p><p><code>args="student api" db</code> — два аргумента<br><code>args=</code> — без аргументов<br><code>stdin=Анна</code> — строка ввода<br><code>APP_ENV=test</code> и <code>PORT=9090</code> — окружение</p><textarea id="vars" spellcheck="false" rows="5" placeholder="args=portal"></textarea><button class="primary" id="setVars">Применить</button>')
  $('vars').oninput=()=>$('vars').setCustomValidity('')
  $('vars').value=Object.entries(params).map(([k,v])=>k+'='+v).join('\n')
  click('setVars',async()=>{
   const entries=$('vars').value.split('\n').filter(l=>l.trim()).map(line=>line.trimStart().match(/^([a-zA-Z_]\w*)=(.*)$/))
   if(entries.length>4||entries.some(e=>!e||!['args','stdin','APP_ENV','PORT'].includes(e[1])||e[2].length>500)){ $('vars').setCustomValidity('Укажи args, stdin, APP_ENV или PORT в формате имя=значение');$('vars').reportValidity();return }
   const values=Object.fromEntries(entries.map(e=>e.slice(1)))
   const current=lab
   let inputs
   try{inputs=await api('inputs',{lesson:num(n),params:values})}
   catch(err){$('vars').setCustomValidity(err.message);$('vars').reportValidity();return}
   if(current!==lab||!$('modal').open)return
   params=values
   lab.inputs=inputs
   delete lab.observations
   refreshReferences()
   close();refreshMenu();if(tab===0)renderReading()
   notice(entries.length?'Параметры применены':'Параметры очищены')
  })
 })
 $('extra').classList.toggle('configured',!!Object.keys(params).length)
}
function ScrollIcon(){return icon(ListChecks,16)}
function displayConsole(mode){
 consoleMode=mode
 $('ide').classList.remove('collapsed')
 html('collapse',icon(ChevronDown,17))
 $('terminalTab').classList.toggle('on',!mode)
 $('artifactsTab').classList.toggle('on',!!mode)
 $('artifacts').hidden=!mode
 $('output').hidden=$('result').hidden=!!mode
 if(mode){
  html('artifacts',Object.entries(lab.outputs).map(([f,v])=>`<h4>${esc(f)}</h4>${codebox(v)}`).join('')||
    'После запуска здесь появятся аргументы, входные данные, вывод и файлы.')
  enhance($('artifacts'))
 }
}
function paintOutput(){
 const colors=line=>/^✓/.test(line)?'green':/^(✗|stderr ·)/.test(line)?'red':line.startsWith('   ')?'yellow':/^▶/.test(line)?'sky':''
 html('output',lastOutput?lastOutput.split('\n').map(l=>`<span class="${colors(l)}">${esc(l)}</span>`).join('\n'):
 `<div class="prompt"><span>❯</span> ${busy?'Выполняется…':'Готов к запуску'} <b></b></div>`)
 html('result',finalMessage)
 if($('continue'))click('continue',nextLesson)
 if(!consoleMode)$('console').scrollTop=$('console').scrollHeight
}
function buttons(){
 html('run',busy?icon(Square,15)+'Остановить':icon(Play,16)+'Запустить')
 html('check',icon(CircleCheck,17)+'Проверить')
 $('run').classList.toggle('stop',busy)
 $('solution').disabled=$('submit').disabled=$('check').disabled=$('extra').disabled=busy
 $('reset').disabled=busy||!!lab?.references[file]
 $('run').disabled=busy&&!job
 $('editor').inert=busy
}
const labels={run:'Запуск',example:'Учебный пример',demo:'Эталон',check:'Проверка',plan:'Синтаксис · bash -n'}
async function sync(){
 const state=await api('state')
 progress=state.passed;completed=state.completed
 renderNav()
 return state.running
}
async function start(action,existing=null){
 if(busy||loading||!lab)return
 selectionHelp.dismiss(editor)
 if(action==='run'&&lab.observations){
  delete lab.observations
  refreshReferences()
 }
 busy=true;buttons()
 displayConsole(0)
 lastOutput='';finalMessage='';paintOutput()
 try{
  await save()
  job=existing||await api('start',{action,lesson:num(n),revision:lab.revision,params:action==='run'?params:{}})
  buttons()
  const cmd='./lab '+action+' '+n+(action==='run'?Object.entries(params).map(([k,v])=>` -e '${(k+'='+v).replaceAll("'","'\\''")}'`).join(''):'')
  do{
   lastOutput=`❯ ${cmd}\n${job.output}`
   paintOutput()
   if(job.code!==null)break
   await new Promise(resolve=>setTimeout(resolve,240))
   job=await api('job',{id:job.id})
  }while(true)
  const success=job.code===0
  if(action==='run'&&success&&!existing&&job.result){
   lab.observations=job.result
   refreshReferences()
  }
  finalMessage=`<div class="finish ${success?'green':'red'}">${icon(success?CircleCheck:CircleAlert,16)}${success?(action==='check'?'Урок пройден':labels[action]+' • готово'):(job.code<0?'Остановлено':'Проверь вывод выше')}${success&&action==='check'?'<button id="continue">Дальше →</button>':''}</div>`
  await sync()
  lab.outputs=await api('outputs',{lesson:num(n)})
  if(consoleMode)displayConsole(consoleMode)
  if(success&&action==='check'&&progress.length===15)handinDialog()
 }catch(err){
  lastOutput+='\n✗ '+err.message
  report(err)
 }finally{
  job=null;busy=false;buttons();paintOutput()
  if(dirty())save().catch(report)
 }
}
function nextLesson(){
 if(n<15)return go(n+1)
 return showSubmission()
}
async function showSubmission(){
 if(busy||loading||!lab)return
 document.body.classList.remove('drawer')
 await save()
 if(await sync()){notice('Сначала дождись завершения запуска.');return}
 handinDialog()
}
function handinDialog(){
 const missing=course.map(([label],i)=>({label,id:num(i+1)})).filter(item=>!progress.includes(item.id))
 const done=missing.length===0
 const date=done?new Date(completed*1000).toLocaleDateString('ru-RU',{year:'numeric',month:'long',day:'numeric'}):''
 const rows=course.map(([label],i)=>{
  const id=num(i+1),ok=progress.includes(id)
  return `<div class="scoreRow ${ok?'ok':''}">${icon(ok?CircleCheck:Clock3,15)}<span>${id}</span>${esc(label)}</div>`
 })
 modal('BashLab · Итоги курса',`<div class="score ${done?'complete':''}">
  <div class="scoreTop"><div><strong>${done?'Курс пройден':'Курс в процессе'}</strong>
  <div>${done?'Все задания зачтены · '+date:'Для зачёта выполни все 15 заданий'}</div></div>
  <b>${progress.length}<small> / 15</small></b></div>
  ${done?`<div class="student">
   <label>Имя и фамилия<input id="studentName" autocomplete="off" maxlength="45" placeholder="Введи имя и фамилию"></label>
   <label>Группа<input id="studentGroup" autocomplete="off" maxlength="18" placeholder="Номер группы"></label>
  </div>`:''}
  <div class="scoreGrid"><div><b>Основы Bash</b>${rows.slice(0,7).join('')}</div>
  <div><b>Администрирование и проект</b>${rows.slice(7).join('')}</div></div>
  ${done?`<div class="scoreFoot">Впиши имя и группу и сделай скриншот этого окна для сдачи.</div>`:
  `<button class="primary" id="missing">К уроку ${missing[0].id} ${icon(ArrowRight,16)}</button>`}
 </div>`)
 if(done){
  for(const key of ['studentName','studentGroup']){
   const input=$(key)
   input.value=sessionStorage.getItem(key)||''
   input.oninput=()=>sessionStorage.setItem(key,input.value)
  }
 }else click('missing',()=>{close();go(+missing[0].id)})
}
function showEnv(){
 modal('Среда выполнения',`<h3>${icon(Monitor)} Bash в Docker</h3>
 <p>Редактор сохраняет скрипт в work/${num(n)}/task.sh. Для запуска нужен Docker. Скрипт выполняется в Linux без внешней сети и без подключения папок компьютера.</p>
 <p>«Запустить» использует первый набор данных. В меню «…» можно заменить ввод и аргументы или проверить синтаксис через bash -n. Лимит одного вызова — 3 секунды.</p>
 <p>«Проверить» запускает все сценарии урока. Каждый получает новую папку. Для проверки повторного запуска стенд дважды использует одну папку. Вкладка «Результат» показывает протокол из sandbox/${num(n)}/last.txt.</p>`)
}
function theme(dark){
 document.body.classList.toggle('dark',dark);html('theme',icon(dark?Sun:Moon,19))
 localStorage.dark=dark?'1':'0'
}
theme(localStorage.dark==='1')
const icons={menu:PanelLeft,right:ChevronRight,previous:ChevronLeft,reset:RotateCcw,expand:Maximize2,extra:Ellipsis,clear:Trash2,collapse:ChevronDown,close:X}
for(const [id,svg] of Object.entries(icons))html(id,icon(svg,id==='right'?15:18))
html('terminalTab',icon(SquareTerminal,16)+'Терминал')
html('artifactsTab',icon(FolderOpen,16)+'Результат')
$('guide').setAttribute('aria-label','Справочник')
html('guide',icon(BookOpen,17)+'<span>Справочник</span>')
buttons()
click('theme',()=>theme(!document.body.classList.contains('dark')))
click('menu',()=>document.body.classList.toggle(innerWidth<=1100?'drawer':'folded'))
click('shade',()=>document.body.classList.remove('drawer'))
click('guide',async()=>modal('Справочник Bash',md.render((await api('guide')).text.split('\n').slice(4).join('\n'))))
html('submit',icon(CheckCheck,18)+'Итоги курса')
click('submit',showSubmission)
click('env',showEnv)
click('close',close)
click('previous',()=>go(n-1))
click('next',nextLesson)
click('run',()=>busy&&job?api('stop',{id:job.id}):start('run'))
click('check',()=>start('check'))
html('solution',icon(Code2,16)+'Решение')
click('solution',showAnswer)
click('saved',async()=>{await save();notice('Файлы сохранены в work/'+num(n))})
click('extra',()=>{$('extras').hidden=!$('extras').hidden})
click('terminalTab',()=>displayConsole(0))
click('artifactsTab',()=>displayConsole(1))
click('clear',()=>{lastOutput=finalMessage='';displayConsole(0);paintOutput()})
click('expand',()=>{const full=document.body.classList.toggle('full');html('expand',icon(full?Minimize2:Maximize2,18))})
click('collapse',()=>{const collapsed=$('ide').classList.toggle('collapsed');html('collapse',icon(collapsed?ChevronUp:ChevronDown,17))})
click('reset',()=>{
 if(busy||!Object.hasOwn(lab.files,file))return
 modal('Вернуть заготовку?',`<p>Изменения в файле <code>${esc(file)}</code> будут заменены исходным кодом урока. Остальные файлы останутся прежними.</p><button class="primary" id="restore">Восстановить файл</button>`)
 click('restore',async()=>{
  close()
  editor.dispatch({changes:{from:0,to:editor.state.doc.length,insert:lab.original[file]}})
  await save();notice('Файл восстановлен. Отменить можно через ⌘Z.')
 })
})
document.addEventListener('click',event=>{if(!event.target.closest('#extra'))$('extras').hidden=true})
document.addEventListener('keydown',e=>{
 if(!$('docs').hidden)return
 if(e.key==='Escape'){
  if(selectionHelp.dismiss(editor)||editorFiles.dismiss())return
  $('extras').hidden=true
  if(!$('modal').open){
   document.body.classList.remove('drawer')
   if(document.body.classList.contains('full'))$('expand').click()
  }
 }
 if((e.metaKey||e.ctrlKey)&&e.key==='s'){e.preventDefault();save().catch(report)}
})
for(const id of ['handle','grip']){
 const h=$(id)
 h.onpointerdown=e=>{
  h.setPointerCapture(e.pointerId)
  const bounds=$(id==='handle'?'handle':'console').getBoundingClientRect()
  const rect=h.parentNode.getBoundingClientRect()
  h.onpointermove=me=>{
   if(id==='handle')document.documentElement.style.setProperty('--reading',Math.max(33,Math.min(62,100*(me.clientX-rect.x)/rect.width))+'%')
   else $('ide').style.setProperty('--console',Math.min(60,Math.max(12,(bounds.bottom-me.clientY-45)/rect.height*100))+'%')
  }
  h.onlostpointercapture=()=>h.onpointermove=null
 }
}
async function init(){
 const running=await sync()
 await go(validIndex(running?.lesson)||validIndex(location.hash.slice(1))||validIndex(localStorage.lastLesson)||1,true)
 if(running)start(running.action,running)
 docs.fromURL()
}
init().catch(report)
