// Same three input files as lesson 14. null means absent, '' means empty.
export const sources=[
 ['events','z\na\nz'],
 ['app log',''],
 ['missing',null]
]

export function reportSteps(sample,pipefail){
 const [name,input]=sources[sample]
 const missing=input===null
 const failed=missing&&pipefail
 const output=input?[...new Set(input.split('\n'))].sort().join('\n'):''
 const result=failed?'old':output
 const reason=missing?(pipefail?'Ошибка cat видна по коду конвейера.':'Код sort скрывает ошибку cat.'):
  input?'Из строк z, a, z получились a и z.':'Файл существует. Читать нечего, ошибок нет.'
 const stages=[
  ['Создание','tmp=$(mktemp ./report.XXXXXX) || exit 1','','old',
   'mktemp создал пустой файл. В tmp хранится путь ./report.K7a2Qp. Имя в реальном запуске будет своим.'],
  ['Очистка при выходе','trap \'rm -f "$tmp"\' EXIT','','old',
   'Bash запомнил команду. Файл остаётся на месте до выхода или перемещения.'],
  ['Конвейер',`cat "${name}" | sort -u > "$tmp"`,output,'old',reason],
  failed?['Ошибка','exit 1',output,'old','До mv не дошли. Сейчас Bash вызовет обработчик EXIT.']:
   ['Замена','mv "$tmp" report',null,result,missing?'Ошибка осталась незамеченной. Пустой файл заменил прежний отчёт.':'Временный файл получил имя report. Отдельного временного файла больше нет.'],
  ['Выход','rm -f "$tmp"',null,result,failed?'Обработчик EXIT удалил временный файл. Прежний report сохранён.':'Обработчик EXIT проверил старый путь. После mv удалять по нему уже нечего.']
 ]
 return stages.map(([title,command,tmp,report,note],i)=>({
  title,command,tmp,report,note,
  status:i<2?'':i===2?`cat ${missing?1:0} · sort 0 · итог ${failed?1:0}`:i===4?`Код скрипта ${failed?1:0}`:''
 }))
}
