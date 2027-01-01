import {prepare} from './src/preparation.js'
import {guideMarkdown} from './src/guide.js'
import {syntax,syntaxTheory,firstSteps,firstStepsTheory} from './src/syntax.js'
import {releaseTheory} from './src/release-theory.js'
import {reportTheory} from './src/report-theory.js'
import {rotationTheory} from './src/rotation-theory.js'
import {archiveTheory} from './src/archive-theory.js'
import {configTheory} from './src/config-theory.js'
import {permissionsTheory} from './src/permissions-theory.js'
import {functionTheory} from './src/functions.js'
import {logTheory} from './src/log-theory.js'
import {whileTheory} from './src/while.js'
import {argumentTheory} from './src/arguments.js'
import {streams} from './src/streams.js'
import {comparisons} from './src/comparisons.js'
import {execFileSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'
import {basics} from './src/basics.js'
import {course} from './src/course.js'
import {topics} from './src/topics.js'
import {practice} from './src/practice.js'

// Use the same first scenario as ./lab run. No student scripts are executed.
const samples=JSON.parse(execFileSync('python3',['../tools/examples.py'],{encoding:'utf8'}))
const fence=(lang,value)=>['```'+lang,value.replace(/\n$/,''),'```'].join('\n')
const block=value=>fence('bash',value)
const inline=value=>'`'+value+'`'
const fileContents=(name,value)=>'Файл '+inline(name)+'\n\n'+fence('text',value)

function inputs(sample,meaning){
 const {command,args,files,stdin,env,repeat}=sample
 const parts=['## Входные данные','Так стенд запустит твой скрипт.',block(command)]
 parts.push(args.length?args.map((value,i)=>inline('$'+(i+1))+' = '+inline(value)).join(' · '):'Аргументов нет.')
 if(stdin)parts.push('Строка на стандартном вводе (`stdin`)',fence('text',stdin))
 if(Object.keys(env).length)parts.push(Object.entries(env).map(([k,v])=>inline(k+'='+v)).join(' · '))
 parts.push(meaning)
 const entries=Object.entries(files)
 if(entries.length>1 && entries.every(([,data])=>!data.slice(0,-1).includes('\n'))){
  parts.push(['| Файл до запуска | Содержимое |','|---|---|',...entries.map(([path,value])=>
   '| '+inline(path)+' | '+inline(value.replace(/\n$/,''))+' |')].join('\n'))
 }else{
  for(const [path,value] of entries)parts.push(fileContents(path,value))
 }
 if(repeat>1)parts.push('При проверке стенд запустит скрипт дважды в одной папке. Между запусками файлы сохранятся.')
 return parts.join('\n\n')
}

function outputs({out,err,code,changes,modes}){
 const parts=['## Ожидаемый результат']
 if(out)parts.push('Стандартный вывод (`stdout`)',fence('text',out))
 if(err)parts.push('Диагностика (`stderr`)',fence('text',err))
 const folders=Object.keys(changes).filter(path=>changes[path]===true)
 if(folders.length)parts.push('Каталоги '+folders.map(inline).join(' и ')+'.')
 for(const [path,value] of Object.entries(changes)){
  if(typeof value==='string')parts.push(fileContents(path,value))
  else if(value && typeof value==='object')parts.push('Файлы внутри архива '+inline(path),fence('text',Object.keys(value).join('\n')))
 }
 if(Object.keys(modes).length)parts.push('Права после запуска',fence('text',Object.entries(modes).map(([k,v])=>v+' '+k).join('\n')))
 parts.push([!out && '`stdout` пуст',!err && '`stderr` пуст','Код выхода '+inline(code)].filter(Boolean).join(' · '))
 return parts.join('\n\n')
}

course.forEach(([label,mins,summary,steps,,tip],i)=>{
 const id=String(i+1).padStart(2,'0')
 const [title,lead,lines,error,before,after,result,question,answer]=topics[i]
 const [meaning,edge,detail]=practice[i]
 const [intro,concept,code,stdout,why,ask,answerIntro]=basics[i]
 const text=[
  '# '+id+'. '+label,
  summary+'\n\n'+mins+' мин · [task.sh](../work/'+id+'/task.sh)',
  inputs(samples[id],meaning),
  '## Что нужно сделать',...steps.map((step,j)=>(j+1)+'. '+step),
  outputs(samples[id]),'### Что ещё проверит стенд',edge,
  '## Теория','### С нуля · '+intro,concept,block(code),'Вывод примера',fence('text',stdout),why,
  '**Проверь себя.** '+ask,'**Ответ.** '+answerIntro,
  ...(firstSteps[i+1]?[firstStepsTheory(firstSteps[i+1],inline)]:[]),
  syntaxTheory(syntax[i],block,fence,inline,i+1),
  ...(id==='04'?[comparisons]:[]),
  ...(id==='05'?[streams]:[]),
  ...(id==='06'?[argumentTheory]:[]),
  ...(id==='07'?[whileTheory]:[]),
  ...(id==='08'?[logTheory(samples[id],block,fence,inline)]:[]),
  ...(id==='09'?[functionTheory(block,fence)]:[]),
  ...(id==='10'?[permissionsTheory(block,fence,inline)]:[]),
  ...(id==='11'?[configTheory(block,fence)]:[]),
  ...(id==='12'?[archiveTheory(block,fence)]:[]),
  ...(id==='13'?[rotationTheory(block,fence)]:[]),
  ...(id==='14'?[reportTheory(block,fence)]:[]),
  ...(id==='15'?[releaseTheory(block,fence)]:[]),
  '### '+title,lead,block(lines.map(row=>row[0]).join('\n')),
  ...lines.map(([,explanation],j)=> (j+1)+'. '+explanation),
  detail,'### '+error,'До исправления',block(before),'После исправления',block(after),result,
  '**Вопрос.** '+question,'**Разбор.** '+answer,
  '## Подсказка',tip,
  i===14?'После проверки открой «Итоги курса».':'[Следующий урок]('+String(i+2).padStart(2,'0')+'.md)'
 ].join('\n\n')+'\n'
 writeFileSync('../lessons/'+id+'.md',text.replace('\n## ',()=>'\n'+guideMarkdown(prepare(i+1))+'\n\n## '))
})
