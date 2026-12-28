// Basic Linux permissions for regular files, without special mode bits.
export const classes=['Владелец','Группа','Остальные']
export const rights=[['r',4,'Чтение'],['w',2,'Запись'],['x',1,'Запуск']]
export const examples=[
 ['token','600','Только владелец может читать и менять токен.'],
 ['info','644','Владелец может менять файл. Читать его могут все три категории.'],
 ['start.sh','750','Владелец может менять и запускать скрипт. Группа может читать и запускать его. Остальным доступ закрыт.']
]
export const flags=digit=>rights.map(([letter,weight])=>digit&weight?letter:'-').join('')
export const fileMode=mode=>'-'+[...mode].map(flags).join('')
export const weights=digit=>rights.filter(([,weight])=>digit&weight).map(([,weight])=>weight).join(' + ')||'0'
