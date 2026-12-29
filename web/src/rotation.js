// Each switch restarts a small, isolated lesson 13 scenario.
export const rotationInputs=[
 ['Есть .log',['api.log','keep.txt','web old.log'],null],
 ['Нет .log',['readme'],null],
 ['После переноса',['keep.txt'],['api.log','web old.log']]
]

export function rotate(sample,mode,nullglob){
 const [,files,archive]=rotationInputs[sample]
 const result={logs:files,archive,paths:[],stdout:[],code:0,note:''}
 if(mode==='--force'){
  result.code=2
  result.note='В stderr уходит usage. Скрипт завершился до mkdir и цикла.'
  return result
 }
 const matches=files.filter(name=>name.endsWith('.log'))
 const literal=!matches.length&&!nullglob
 const names=literal?['*.log']:matches
 result.paths=names.map(name=>'logs/'+name)
 if(mode==='--dry-run'){
  result.stdout=names
  result.note=literal?'Маска осталась текстом. Подстановка ${file##*/} убрала logs/, и printf напечатал *.log.':
   names.length?'Печатаем только имена. Пробел в web old.log сохранился. На диске всё осталось как было.':
   'Совпадений нет. Цикл пропустил тело, поэтому предпросмотр ничего не напечатал.'
 }else{
  result.archive=[...(archive||[]),...matches]
  result.logs=files.filter(name=>!matches.includes(name))
  if(literal){
   result.code=1
   result.note='В stderr ошибка mv. Команда получила буквальный путь logs/*.log, такого файла нет.'
  }else if(matches.length){
   result.note='mkdir -p создал archive. Команда mv получила каждый путь целиком, включая пробел.'
  }else{
   result.note=archive?'Повторный запуск. Папка archive уже есть, перемещать нечего.':'mkdir -p создал archive до цикла. Ни одного вызова mv не было.'
  }
 }
 return result
}
