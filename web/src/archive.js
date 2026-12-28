// File lists mirror lesson 12. The third example changes only the shell glob.
const basic=['conf/app.env','conf/db.ini']
const nested=['conf/.env','conf/new dir/site.conf']
export const archives=[
 ['Два файла',basic,'conf'],
 ['Скрытый файл',nested,'conf'],
 ['Маска conf/*',nested,'conf/*']
]

export function archiveSteps([,files,input]){
 const glob=input==='conf/*'
 const saved=files.filter(path=>!glob||!path.startsWith('conf/.'))
 const entries=new Set()
 for(const path of saved){
  if(!glob)entries.add('conf/')
  if(path.startsWith('conf/new dir/'))entries.add('conf/new dir/')
  entries.add(path)
 }
 const missing=saved.length!==files.length
 return [
  ['Создание','tar -czf backup.tar.gz '+input,'На диске','backup.tar.gz',
   glob?'Bash передал tar только папку «new dir». Скрытый .env остался за пределами копии.':'tar собрал каталог conf и сжал архив с помощью gzip. Соседний secret остался снаружи.'],
  ['Просмотр','tar -tzf backup.tar.gz','Список из архива',[...entries].join('\n'),
   'Флаг t выводит пути. Строки с / на конце обозначают папки. Файлы пока не извлекались.'],
  ['Подготовка','mkdir restore','Папка для проверки','restore/',
   'Пустая папка нужна, чтобы при проверке копии не заменить оригиналы.'],
  ['Извлечение','tar -xzf backup.tar.gz -C restore','Восстановленные файлы',saved.map(f=>'restore/'+f).join('\n'),
   'Флаг x извлекает файлы. После заглавной -C указана папка назначения. Вложенные пути сохраняются.'],
  ['Сравнение','diff -r conf restore/conf','Код выхода',missing?'1':'0',
   missing?'Не хватает conf/.env. Выбери «Скрытый файл» и сравни результат при передаче всей папки conf.':'Пути и содержимое файлов совпали. Команда diff ничего не напечатала.']
 ]
}
