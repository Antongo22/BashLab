// Standalone presentation examples mirror the three lesson 11 cases.
export const configs=[
 ['Один ключ','9000','# PORT=80\nPORT=80\nDB_PORT=80'],
 ['Два ключа','81','PORT=1\nPORT=2\nX=Y'],
 ['Нет ключа','42','NAME=api']
]

export function configSteps(input,port){
 const steps=[],lines=[]
 let found=0
 function add(title,action,note,source=input,staged=lines.join('\n')){
  steps.push({title,action,note,source,staged,found})
 }
 add('Начало','found=0','Цикл читает app.conf. Для вывода один раз открываем пустой app.new.')
 for(const [index,line] of input.split('\n').entries()){
  const title='Строка '+(index+1)
  if(!line.startsWith('PORT=')){
   lines.push(line)
   add(title,line+' → копируем','Строка не начинается с PORT=. Сохраняем её целиком.')
  }else if(!found){
   lines.push('PORT='+port)
   found=1
   add(title,line+' → PORT='+port,'Первое совпадение. Условие (( found == 0 )) истинно. Записываем новый порт и меняем флаг с 0 на 1.')
  }else{
   add(title,line+' → пропускаем','Дубль. Флаг уже равен 1, поэтому ничего не печатаем.')
  }
 }
 if(!found)lines.push('PORT='+port)
 add('После цикла',found?'(( found == 0 )) → нет':`printf "PORT=%s\\n" "${port}" >> app.new`,
  found?'Запись уже есть. Добавлять вторую не нужно.':'В исходнике ключ не встретился. Дописываем его в конец через >>. Значение found остаётся 0.')
 add('Замена','mv app.new app.conf','Файл app.new получил имя app.conf и заменил старую версию целиком. Отдельного файла app.new больше нет.',lines.join('\n'),null)
 return steps
}
