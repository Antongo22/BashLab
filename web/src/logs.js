// Fixed examples from lesson 08. Show the Linux layout of uniq -c on every host.
export const journals=[
 ['Из задания','503 /plan\n200 /home\n500 /api\n503 /plan'],
 ['Границы','499 /a\n500 /b\n599 /b\n600 /c'],
 ['Без ошибок','200 /500']
]

export function logSteps(text,sorted){
 const steps=[]
 let input=text
 function stage(command,output,note){
  steps.push({command,input,output,note})
  input=output
 }
 const paths=text.split('\n').map(line=>line.trim().split(/\s+/))
  .filter(([code])=>Number(code)>=500&&Number(code)<600).map(([,path])=>path)
 stage("awk '$1 >= 500 && $1 < 600 {print $2}' access.log",paths.join('\n'),
  paths.length?'Проверяем код в $1. Для каждой ошибки печатаем путь из $2.':'Код 200 не подходит. Число в пути /500 не влияет на отбор.')
 if(sorted){
  paths.sort()
  stage('sort',paths.join('\n'),'Сортируем пути. Повторы остаются и теперь стоят рядом.')
 }
 const groups=[]
 for(const path of paths){
  const last=groups.at(-1)
  if(last?.path===path)last.count++
  else groups.push({path,count:1})
 }
 const split=groups.length>new Set(paths).size
 stage('uniq -c',groups.map(({count,path})=>String(count).padStart(7)+' '+path).join('\n'),
  split?'Путь /api разделяет два вхождения /plan. Каждое попало в отдельную группу.':
  'Считаем соседние одинаковые строки. Число слева показывает размер группы.')
 stage("awk '{print $1, $2}'",groups.map(({count,path})=>count+' '+path).join('\n'),
  split?'Формат изменился, но две группы /plan остались. Включи sort.':
  'Теперь $1 — количество, $2 — путь. Запятая в print даёт один пробел между ними.')
 if(!paths.length)for(const step of steps.slice(1))step.note='На входе нет строк. Команда ничего не печатает, даже ноль.'
 return steps
}
