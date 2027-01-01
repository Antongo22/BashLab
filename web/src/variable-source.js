import samples from '../../examples/mini.json' with {type:'json'}

export const displayValue=value=>Array.isArray(value)?JSON.stringify(value):String(value??'')
const quoted=value=>typeof value==='string'?JSON.stringify(value):value
const variable=/\$\{([a-zA-Z_]\w*|\d+)(:?-[^}]*|##\*\/)?\}|\$([a-zA-Z_]\w*|[0-9@*#?])|[\w./-]+/g

// A preview of the lesson's public inputs and simple assignments. Student code
// never runs here. Unknown substitutions must be left unresolved.
export function inspectVariable({lesson,files,references,inputs={},observations},file,pos,side=1){
 const text=files[file]??references[file]?.text
 if(!file.endsWith('.sh')||!text||/^(до|после)\//.test(file))return
 if(file.startsWith('starters/'))observations=undefined
 const index=text.lastIndexOf('\n',pos-1)+1
 const line=text.slice(index).split('\n',1)[0]
 const match=[...line.matchAll(variable)].find(m=>pos>=index+m.index&&pos<index+m.index+m[0].length+(side<0))
 if(!match)return
 const token=match[0],name=match[1]||match[3]||token,modifier=match[2]
 const from=index+match.index,to=from+token.length
 const before=line.slice(0,match.index)
 if(/^\s*#/.test(line)||/\s#\s/.test(before))return
 const example=file.startsWith('пример/')
 const {args=[],env={},stdin='',files:initial={}}=example?samples[+lesson-1]:inputs
 const command=example?'пример/команда.txt':'запуск/команда.txt'
 const rows=[]
 function add(host,value,path,num,kind,flags={}){
  rows.push({host,value,source:{file:path,line:num,kind},...flags})
 }
 const card=note=>({name:token,from,to,rows,note})
 const preceding=text.slice(0,index).split('\n')
 const lines=[...preceding.slice(0,-1),line]
 const source=path=>'до/'+path
 const findLast=predicate=>{
  for(let i=lines.length-1;i>=0;i--)if(predicate(lines[i]))return i
  return -1
 }
 if(!example&&Object.hasOwn(initial,name)&&!token.startsWith('$')){
  add('До запуска',initial[name],source(name),1,'Файл в учебной папке')
  const after=observations?.files[name]
  if(observations)add('После запуска',after?.text??after?.mode??'Файл отсутствует',after&&!after.dir?'после/'+name:null,1,after?.mode?'Права '+after.mode:'Снимок папки',{observed:true})
  return card()
 }
 if(!example&&!token.startsWith('$')&&observations&&Object.hasOwn(observations.files,name)){
  const item=observations.files[name]
  if(!item.dir){
   add('Созданный файл',item.text??'Открыть содержимое','после/'+name,1,'Права '+item.mode,{observed:true})
   return card()
  }
 }
 if(token.startsWith('$')&&before.split("'").length%2===0){
  if(!/\bawk\s+'/.test(before)||!/^\d+$/.test(name))return
  const path=Object.keys(initial).find(p=>line.includes(p))
  if(path){
   initial[path].trimEnd().split('\n').slice(0,4).forEach((row,i)=>{
    const value=+name?row.trim().split(/\s+/)[+name-1]??'':row
    add('Строка '+(i+1),quoted(value),source(path),i+1,'Поле awk · разделитель по умолчанию')
   })
  }else if(example&&+lesson===8){
   add('Строки из printf',+name===1?['200','503']:['/home','/api'],file,2,'Поля потока для awk')
  }else add('Поле '+name,undefined,file,lines.length,'Данные поступают в awk',{dynamic:true})
  return card('Внутри программы awk $0 обозначает всю запись, $1 — первое поле строки.')
 }
 if(!token.startsWith('$')&&!/^[a-zA-Z_]\w*$/.test(name))return
 if(token.startsWith('$')&&before.endsWith('\\'))return
 if(name==='?'){
  add('Предыдущая команда',undefined,file,Math.max(1,lines.length-1),'Код меняется после каждой команды',{dynamic:true})
  if(observations&&file==='task.sh')add('Весь скрипт',observations.code,'запуск/результат.txt',1,'Итоговый код выхода',{observed:true})
  return card('Значение $? внутри скрипта может отличаться от кода при выходе.')
 }
 function argument(key){
  if(key==='0')return example?'example.sh':'task.sh'
  if(key==='#')return args.length
  if(key==='@')return args
  if(key==='*')return args.join(' ')
  if(/^\d+$/.test(key))return args[+key-1]
  if(Object.hasOwn(env,key))return env[key]
 }
 const special=/^(\d+|[#@*])$/.test(name)
 const fn=findLast((l)=>/^\s*\w+\s*\(\)\s*\{/.test(l))
 if(fn>=0&&special&&name!=='0'&&findLast(l=>/^\s*}/.test(l))<fn){
  const functionName=lines[fn].match(/^\s*(\w+)/)[1]
  add('Функция '+functionName,undefined,file,fn+1,'Позиционные параметры задаёт вызов функции',{dynamic:true})
  const call=text.split('\n').findIndex(l=>l.includes(functionName+' "$node"'))
  if(call>fn&&name==='1'&&text.includes('for node in "$@"'))add('При обходе аргументов',args,file,call+1,'Значения node по очереди')
  return card()
 }
 if(name==='MODE'&&example&&+lesson===3&&lines.length<=2){
  add('После unset',undefined,file,1,'MODE удалена',{missing:true})
  if(modifier)add('Подстановка',quoted(modifier.split('-')[1]),file,lines.length,'Выбрано запасное значение')
  return card()
 }
 const assignment=findLast(l=>l.match(/^\s*(?:local\s+|export\s+)?([a-zA-Z_]\w*)=/)?.[1]===name)
 const loop=findLast(l=>l.match(/\bfor\s+(\w+)\s+in\s/)?.[1]===name)
 const read=findLast(l=>l.match(/\bread\s+(?:-r\s+)?(\w+)/)?.[1]===name)
 if(loop>=0&&loop>=assignment){
  const list=lines[loop].split(/\bin\s+/)[1].split(';')[0]
  const values=list==='"$@"'?args:list==='logs/*.log'?Object.keys(initial).filter(p=>/^logs\/[^/.][^/]*\.log$/.test(p)).sort():/^[\w -]+$/.test(list)?list.split(/\s+/):undefined
  add('Цикл for',values,file,loop+1,'Значения по итерациям',{dynamic:!values})
  return card()
 }
 if(read>=0&&read>=assignment){
  const path=Object.keys(initial).find(path=>text.includes('< '+path)||text.includes('<'+path))
  const data=path?initial[path]:stdin
  if(example){
   add('Чтение через read',undefined,file,read+1,'Смотри источник строки в примере',{dynamic:true})
  }else{
   add('Чтение через read',lines[read].trim(),file,read+1,'Присваивание при чтении строки')
   add('На входе',data?data.replace(/\n$/,'').split('\n'):[],path?source(path):'запуск/stdin.txt',1,path?'Входной файл':'Стандартный ввод')
  }
  return card('Показан исходный ввод. IFS и флаг -r влияют на обработку строки.')
 }
 const fallback=(v,op)=>op?.startsWith(':-')&&(v===undefined||v==='')?op.slice(2):
  op?.startsWith('-')&&v===undefined?op.slice(1):v
 if(!special&&assignment>=0){
  const rhs=lines[assignment].slice(lines[assignment].indexOf('=')+1).trim().replace(/^"(.*)"$/,'$1')
  const input=rhs.match(/^\$(?:\{(\w+)(:?-[^}]*)?\}|(\w+|[@*#]))$/)
  const key=input?.[1]||input?.[3]
  let value
  if(input&&(/^(\d+|[#*@])$/.test(key)||['PORT','APP_ENV'].includes(key))){
   value=fallback(argument(key),input[2])??''
  }else if(/^[-\w .]*$/.test(rhs))value=rhs
  else if(rhs==="''")value=''
  else if(rhs==='$(cat current)'&&Object.hasOwn(initial,'current')){
   value=initial.current.replace(/\n+$/,'')
   add('Содержимое current',quoted(value),source('current'),1,'Подстановка команды удаляет переводы строк в конце')
  }
  if(modifier?.includes('-')&&value!==undefined){
   add('Подстановка',quoted(fallback(value,modifier)),file,lines.length,'С учётом запасного значения')
  }
  add('Присваивание',quoted(value),file,assignment+1,lines[assignment].trim(),{dynamic:value===undefined})
  if(key)add('Входной параметр',quoted(argument(key)),command,1,'$'+key,{missing:argument(key)===undefined})
  return card('Разбор ближайшей записи в тексте. Условия и команды здесь не выполняются.')
 }
 if(!special&&!['APP_ENV','PORT','MODE'].includes(name))return
 const value=argument(name)
 const location=example?1:name==='#'?4+args.length:/^\d+$/.test(name)&&value!==undefined?3+Number(name):1
 add(special?'Аргументы':'Окружение',quoted(value),command,location,special?'Команда запуска':'Переменная при запуске',{missing:value===undefined})
 if(modifier?.includes('-')){
  add('После подстановки',quoted(fallback(value,modifier)),file,lines.length,modifier.startsWith(':-')?'Запасное значение при отсутствии или пустой строке':'Запасное значение только при отсутствии')
 }
 return card(name==='@'?'В двойных кавычках "$@" сохраняет границы аргументов.':name==='*'?'При обычном IFS "$*" объединяет аргументы через пробел.':'Данные на входе в скрипт.')
}
