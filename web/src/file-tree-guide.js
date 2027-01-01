import samples from '../../examples/mini.json' with {type:'json'}

export function references(id,{original={},inputs={},observations}){
 const refs={}
 const add=(name,text)=>{refs[name]={text}}
 for(const [name,text] of Object.entries(original))add('starters/'+id+'/'+name,text)
 const {env={},command='bash task.sh',args=[],files={},stdin=''}=inputs
 const lines=[command,'','$0 = task.sh',...args.map((v,i)=>'$'+(i+1)+' = '+JSON.stringify(v)),
  '$# = '+args.length,...Object.entries(env).map(([k,v])=>k+'='+JSON.stringify(v))]
 add('запуск/команда.txt',lines.join('\n'))
 add('запуск/stdin.txt',stdin)
 for(const [name,text] of Object.entries(files))add('до/'+name,text)
 if(observations){
  add('запуск/результат.txt',['exit = '+observations.code,'','stdout',observations.out,'stderr',observations.err].join('\n'))
  for(const [name,v] of Object.entries(observations.files)){
   if(v.dir)continue
   const text=v.text??v.error??(v.archive?JSON.stringify(v.archive,null,2):'Специальный файл')
   add('после/'+name,text)
  }
 }
 const sample=samples[Number(id)-1]
 add('пример/example.sh',sample.code)
 add('пример/команда.txt',sample.log.split('\n')[0].slice(2))
 add('пример/вывод.txt',sample.log)
 return refs
}

const folders={
 BashLab:['Проект','Дерево показывает задание и снимки данных в учебном контейнере.'],
 work:['Работа','Файлы на компьютере. Изменения в них сохраняются автоматически.'],
 starters:['Заготовки','Изначальные файлы курса. Сравни со своим скриптом.'],
 запуск:['Данные запуска','Виртуальная папка. Задать аргументы, stdin и окружение можно через меню «Свои данные».'],
 до:['Входные файлы','Эти файлы стенд создаёт перед запуском. В скрипте пиши путь без «до/».'],
 после:['Файлы после запуска','Снимок последнего запуска task.sh. Показаны первые 8192 байта обычных файлов. Содержимое архива представлено как список файлов с текстом.'],
 пример:['Отдельный опыт','Скрипт из разбора синтаксиса и запись его запуска в пустом окружении.']
}
const descriptions={
 'hosts.txt':'Имена узлов для цикла while. Обрати внимание на пустые строки.',
 'access.log':'Каждая строка — один запрос. Первое поле хранит код ответа, второе — путь.',
 'app.conf':'Настройки приложения. Проверь комментарии и повторяющиеся ключи.',
 'current':'Версия, которая активна сейчас. Команда cat читает её из файла.',
 'previous':'Сохранённая версия для отката.',
 'health':'Результат проверки работоспособности версии.',
 'events':'События для обработки конвейером.',
 'report':'Отчёт. Сравни содержимое до обработки и после неё.',
 'token':'Учебные данные для настройки прав доступа.',
 'start.sh':'Учебный файл запуска приложения. Обрати внимание на право выполнения.'
}
export function describeTreePath(path,id){
 const [group,...rest]=path.split('/'),name=rest.at(-1)
 if(Object.hasOwn(folders,path))return folders[path]
 if(group==='work')return ['Урок '+id,'Редактируй task.sh здесь. Запуск и проверка используют рабочий скрипт.','./lab run '+Number(id)]
 if(group==='starters')return ['Начало урока '+id,'Отсюда восстанавливается заготовка по кнопке сброса.']
 if(group==='пример')return [name,'Независимый пример. Запусти его из меню над терминалом.','./lab example '+Number(id)]
 if(group==='запуск')return [name,name==='команда.txt'?'Команда, позиции аргументов и переданные переменные среды. Кавычки в списке показывают границы значений.':name==='stdin.txt'?'Стандартный ввод текущего запуска. Пустой файл означает конец ввода.':'Код завершения, обычный вывод и поток ошибок последнего запуска.']
 const description=Object.hasOwn(descriptions,name)?descriptions[name]:folders[group]?.[1]
 return [rest.join('/'),description||'Содержимое учебной папки.']
}
