import MarkdownIt from 'markdown-it'
import {Copy, X} from 'lucide'
import {copyText} from './linked-code.js'
import samples from '../../examples/mini.json' with {type:'json'}

import {syntax,exampleCommand} from './syntax.js'
import {basics} from './basics.js'

export function setupLessonView({root,icon,esc,formatCode}){
 const dialog=document.createElement('dialog')
 dialog.id='lessonView'
 dialog.setAttribute('aria-labelledby','viewHeading')
 root.append(dialog)
 const md=new MarkdownIt({html:false})
 let n
 const $=s=>dialog.querySelector(s)
 function panel(title,text,highlight=false){
  return `<div class="d-code"><div class="d-caption"><span>${esc(title)}</span><button aria-label="Скопировать" class="d-compact">${icon(Copy,16)}</button></div><pre tabindex="0">${highlight?formatCode(text):esc(text)}</pre></div>`
 }
 function theory(){
  const id=String(n).padStart(2,'0')
  const raw=require('../../lessons/'+id+'.md').replaceAll('\r\n','\n')
  const chapters=raw.split('## Теория')[1].split(/^## /m)[0].trim().split(/^### /m).filter(Boolean)
  const labels=chapters.map(s=>s.split('\n')[0].replaceAll('`',''))
  $('.view-body').innerHTML=`<select aria-label="Раздел теории">${labels.map((v,i)=>`<option value="${i}">${esc(v)}</option>`).join('')}</select><div class="reading"></div>`
  const picker=$('select')
  picker.onchange=()=>{
   const section=+picker.value
   $('.reading').innerHTML=md.render('### '+chapters[section])
   $('.reading').scrollTop=0
  }
  picker.onchange()
 }
 function paint(mode){
  dialog.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',mode===b.dataset.view))
  if(mode==='theory')return theory()
  const data=samples[n-1]
  const body=$('.view-body')
  if(mode==='bash'){
   const [intro,concept,script,stdout,why]=basics[n-1]
   body.innerHTML=`<p><b>${esc(intro)}</b></p>${md.render(concept)}
    ${panel('С нуля · Bash',script,true)}${panel('Ожидаемый вывод',stdout)}${md.render(why)}`
   copyText(body.querySelectorAll('button')[1],stdout,icon)
   copyText(body.querySelector('button'),script,icon)
   return
  }
  const files=[['example.sh',data.code],...Object.entries(data.files).filter(([,v])=>v.text!==undefined).map(([name,v])=>[name,v.text])]
  const entries=mode==='files'?files:[['Терминал',data.log],...files]
  const command='./lab example '+n
  body.innerHTML=`${mode==='output'?panel('Команда из корня BashLab',command):''}
   <select aria-label="Файл или журнал">${entries.map(([key],i)=>`<option value="${i}">${esc(key)}</option>`).join('')}</select>
   <div class="view-output"></div>
   <small>${esc(exampleCommand(syntax[n-1]))} · запись учебного опыта в пустой папке. Рабочий task.sh и зачёт не меняются.</small>`
  if(mode==='output')copyText(body.querySelector('button'),command,icon)
  const picker=$('select')
  picker.onchange=()=>{
   const [name,text]=entries[+picker.value]
   $('.view-output').innerHTML=panel(name,text,name==='example.sh')
   copyText($('.view-output button'),text,icon)
  }
  picker.onchange()
 }
 function open(lesson,mode){
  n=lesson
  dialog.innerHTML=`<div class="modalHead"><h2 id="viewHeading">Урок ${String(n).padStart(2,'0')}</h2>
   <div class="v-choices">${[['files','Файлы'],['bash','С нуля'],['output','Запуск и вывод'],['theory','Теория']].map(([key,title])=>`<button data-view="${key}">${title}</button>`).join('')}</div>
   <button id="closeView" class="d-compact" aria-label="Закрыть">${icon(X,18)}</button></div>
   <div class="view-body"></div>`
  $('#closeView').onclick=()=>dialog.close()
  dialog.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>paint(b.dataset.view))
  paint(mode)
  dialog.showModal()
  $('#closeView').focus()
 }
 return {open,close:()=>{if(dialog.open)dialog.close()},key:e=>{
  if(!dialog.open)return false
  if(e.key==='Escape'||e.code==='KeyS'){e.preventDefault();e.stopImmediatePropagation();dialog.close()}
  if(e.target.tagName!=='SELECT'&&['ArrowUp','ArrowDown'].includes(e.key)&&$('select')){
   const select=$('select')
   select.selectedIndex=Math.min(select.length-1,Math.max(0,select.selectedIndex+(e.key==='ArrowDown'?1:-1)))
   select.onchange()
   e.preventDefault()
  }
  return true
 }}
}
