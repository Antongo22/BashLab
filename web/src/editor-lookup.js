import {terms} from './terms.js'
import {syntax,firstSteps} from './syntax.js'
import {basics} from './basics.js'

const glossary=new Map(terms)
const examples={
 'bash':['bash task.sh web','Bash открывает task.sh. Первый аргумент скрипта — web.'],
 'env':['#!/usr/bin/env bash','При прямом запуске env ищет bash в папках из PATH.'],
 'exit':['exit 2','Скрипт завершится с кодом 2. Этот код принято использовать для ошибки аргументов.'],
 'printf':["printf '[%s]\\n' 'team one'",'Передаём формат и строку. Получим [team one] и перевод строки.'],
 'read':['IFS= read -r line','Прочитает одну строку из stdin в line. Пустое значение IFS сохраняет пробелы по краям.'],
 'IFS':['IFS= read -r line','Пустое значение разделителя перед read сохранит начальные и конечные пробелы.'],
 'for':['for x in "$@"; do echo "$x"; done','Цикл обработает каждый аргумент отдельно.'],
 'while':['while read -r line; do echo "$line"; done < names','Пока read успешно читает очередную строку, Bash выполняет тело цикла.'],
 'if':['if [[ -f app.conf ]]; then cat app.conf; fi','Код 0 означает успех проверки. Здесь после проверки существования файла мы читаем его.'],
 '&&':['mkdir -p tmp && echo ready','Вторая команда выполнится при успехе первой.'],
 '||':['[[ -f names ]] || exit 2','При отсутствии файла проверка вернёт ненулевой код и выполнится exit.'],
 '=~':['[[ $version =~ ^v[0-9]+$ ]]','Строка должна начинаться с v, затем одна или несколько цифр и конец строки. Правая часть — регулярное выражение.'],
 '==':['[[ $name == web ]]','Проверяем совпадение строки с web.'],
 '-z':['[[ -z $name ]]','Условие истинно для строки нулевой длины.'],
 '-n':['[[ -n $name ]]','Внутри [[ ]] проверяет, что строка непустая.'],
 '-f':['[[ -f names ]]','Успех, если по этому пути есть обычный файл.'],
 '-o':['set -o pipefail','Ключ -o включает именованную настройку оболочки.'],
 'awk':["printf '503 /api\\n' | awk '{ print $2 }'",'Из строки с кодом и путём получим поле /api.'],
 'print':["awk '{ print $2 }' access.log",'Печатает второе поле каждой входной строки.'],
 'sort':['sort names','Напечатает строки файла в отсортированном порядке.'],
 'uniq':['sort names | uniq -c','Сначала собираем совпадения рядом, затем считаем повторения.'],
 'chmod':['chmod 644 app/info','Изменяем права файла. Каждая цифра задаёт права одной категории пользователей.'],
 'mv':['mv draft ready','Файл draft получит имя ready. Существующий файл ready может быть заменён.'],
 'tar':['tar -czf copy.tar.gz conf','В архив попадёт каталог conf с его содержимым, в том числе скрытыми файлами.'],
 'mktemp':['tmp=$(mktemp ./draft.XXXXXX)','Создаёт временный файл. Сохраняем его имя в tmp.'],
 'trap':["trap 'echo done' EXIT",'Выполняет отложенную команду при выходе из оболочки.'],
 'pipefail':['set -o pipefail','Ошибка ранней команды больше не скроется за успехом последней команды конвейера.'],
 'shopt':['shopt -s nullglob','Ключ -s включает настройку. Для nullglob это означает, что несовпавший шаблон исчезнет.'],
 'nullglob':['shopt -s nullglob','При отсутствии файлов цикл по маске не получает сам текст маски.'],
 'case':['case "$1" in\n  web) echo ok ;;\n  *) echo other ;;\nesac','Выполнится первая подходящая ветка. Звёздочка подходит для остальных значений.'],
 'return':['probe() { return 1; }','Завершает вызов функции с кодом 1. Внешний скрипт может проверить этот код.'],
 'cat':['cat current','Напечатает содержимое файла current.'],
 '$?':['false\nstatus=$?\nprintf "%s\\n" "$status"','Сохраняем код 1 до следующей команды.'],
 '$@':['printf "[%s]\\n" "$@"','В двойных кавычках каждый аргумент останется отдельным значением.'],
 '$*':['printf "[%s]\\n" "$*"','В двойных кавычках с обычным IFS все аргументы образуют одну строку.'],
 '$#':['printf "%s\\n" "$#"','Получим число аргументов без имени скрипта.'],
 '$0':['bash task.sh web','Здесь $0 внутри скрипта равно task.sh.'],
 '$2':['bash task.sh web db','Здесь второй аргумент — db.'],
 '$(...)':['active=$(cat current)','В переменную попадёт вывод команды без переводов строк в конце.'],
 '[[ ]]':['[[ -f app.conf ]]','Проверяем условие. Код 0 означает, что обычный файл существует.'],
 '(( ))':['(( port <= 65535 ))','Сравниваем числа. Внутри арифметики Bash читает имена переменных без знака $.'],
 'APP_ENV':['APP_ENV=test bash task.sh','Передаём скрипту переменную окружения APP_ENV со значением test.'],
 'PORT':['PORT=9191 bash task.sh','Переменная PORT задаётся для этого запуска.'],

 '#!':['#!/usr/bin/env bash','При прямом запуске env ищет Bash в PATH.'],
 '#':['# Заметка','В начале слова вне кавычек # открывает комментарий.'],
 '=':['name=api','Присваиваем строку переменной. Пробелов вокруг = нет.'],
 '$':['service=web\nprintf "%s\\n" "$service"','Знак $ перед именем подставляет значение. Получим web.'],
 '"':['name="team one"\nprintf "[%s]\\n" "$name"','Кавычки сохраняют пробелы. Внутри двойных кавычек Bash подставляет переменные.'],
 "'":["printf '%s\\n' '$name'",'Одинарные кавычки сохраняют буквальный текст $name.'],
 '%s':['printf "service=%s\\n" api','Место для строки. Следующий аргумент подставляется вместо %s.'],
 '\\n':["printf 'one\\ntwo\\n'",'В формате printf это переход на следующую строку.'],
 '>':['printf "ok\\n" > result','Создаёт result или очищает существующий файл перед записью.'],
 '>>':['printf "ok\\n" >> result','Добавляет строку в конец файла, сохраняя прежнее содержимое.'],
 '<':['cat < names.txt','Стандартный ввод команды читается из файла.'],
 '|':['printf "b\\na\\n" | sort','Вывод слева попадает на вход справа. Получим a и b по порядку.'],
 ':-':['printf "%s\\n" "${PORT:-8080}"','Если PORT не задан или пуст, подставится 8080. Сама переменная от этого не изменится.'],
 '-p':['mkdir -p demo/run','Создаёт недостающие каталоги и допускает уже существующие.'],
 '-r':['IFS= read -r line','read сохраняет обратные косые черты в тексте.'],
 '-u':['printf "a\\na\\n" | sort -u','Оставляет одну строку каждого вида при сортировке.'],
 '-c':['uniq -c','Перед каждой группой соседних одинаковых строк появится число повторов.'],
 '-czf':['tar -czf copy.tar.gz conf','c создаёт архив, z включает gzip, f указывает на следующее имя файла.'],
 '-cf':['tar -cf copy.tar conf','Создание архива без сжатия. После f укажи имя архива.'],
 '644':['chmod 644 app/info','Владелец читает и пишет, группа и остальные только читают.'],
 'do':['for x in a b; do echo "$x"; done','После do идут команды, которые повторит цикл. done завершает тело цикла.'],
 'in':['for x in a b; do echo "$x"; done','В цикле for после in указаны значения для перебора.'],
 'then':['if [[ -f app.conf ]]; then cat app.conf; fi','Если файл существует, Bash выполнит команду после then. fi закрывает условие.'],
 ';':['echo one; echo two','Разделяет команды на одной строке.'],
 'set':['set -o pipefail','При ошибке в конвейере его итоговый код будет кодом самой правой неуспешной команды.'],
 '$1':['bash task.sh "team one"','Первый аргумент здесь — одна строка team one.']
}
const aliases={'#!/usr/bin/env bash':'#!','[[':'[[ ]]',']]':'[[ ]]','((':'(( ))','))':'(( ))',done:'do',fi:'then',else:'then','$(':'$(...)'}
export function explainSelection(file,line,from,to,id='01'){
 const raw=line.slice(from,to).trim()
 if(!raw||!file.endsWith('.sh'))return
 let key=Object.hasOwn(aliases,raw)?aliases[raw]:raw
 if(line[from-1]==='-'&&Object.hasOwn(examples,'-'+raw))key='-'+raw
 if(line[from-1]==='%'&&raw==='s')key='%s'
 if(line[from-1]==='\\'&&raw==='n')key='\\n'
 if(key==='-n'&&/\bbash\s/.test(line))key='bash -n'
 if(key.startsWith('${')&&key.includes(':-'))key=':-'
 if(key==='-f'&&/\brm\s/.test(line))return {kind:'Bash',title:key,definition:'Флаг команды rm.',example:'rm -f -- "$tmp"',explanation:'Отсутствие файла не вызовет ошибку. Удаляй только свои временные файлы.'}
 if(/^\d$|^[@*#?]$/.test(key)&&line[from-1]==='$')key='$'+key
 if((key==='$1'||key==='$2')&&/\bawk\s+'[^']*$/.test(line.slice(0,from))){
  return {kind:'awk',title:key,definition:'В правиле awk это номер поля текущей строки.',example:syntax[7].code,explanation:syntax[7].note}
 }
 const parts=[syntax[+id-1],...syntax]
 const intro=firstSteps[+id]
 const pairs=[...(intro?.rows||[]),...parts.flatMap(item=>item.rows)]
 const exact=Object.hasOwn(examples,key)?examples[key]:null
 const row=pairs.find(([term])=>term===key)
 const section=parts.find(p=>p.rows.some(([term])=>term===key||term.split(/[ ()\n]+/).includes(key))||p.code.split(/[ ()\n;]+/).includes(key))
 const definition=glossary.get(key)||exact?.[1]||row?.[1]
 if(!definition&&!section)return
 const [,concept,code,out]=basics[+id-1]
 const example=exact?.[0]||section?.code||code
 const explanation=exact?(definition===exact[1]?'':exact[1]):'Вывод примера\n'+(section?.out??out)
 return {kind:'Синтаксис Bash',title:raw,definition:definition||section?.lead||concept,example,explanation}
}
