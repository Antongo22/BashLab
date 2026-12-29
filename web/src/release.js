// The interactive slide keeps a single history until reset.
export const releaseCommands=['deploy v2','deploy v3','deploy v9','deploy vX','rollback','rollback v2']
const health={v2:'ok',v3:'down'}

export function runRelease({current,previous},command){
 const [action,version]=command.split(' ')
 const rollback=action==='rollback'
 const valid=rollback?version===undefined:action==='deploy'&&/^v[0-9]+$/.test(version)
 if(!valid){
  return {current,previous,code:2,output:'usage',check:'До проверки health не дошли',
   note:rollback?'У rollback не должно быть второго аргумента. Оба файла сохранены.':'После v нужны цифры. Неверный формат версии, оба файла сохранены.'}
 }
 const target=rollback?previous:version
 const check=rollback?'Цель из previous · без проверки health':
  `releases/${target}/health → ${health[target]??'нет файла'}`
 if(!rollback&&health[target]!=='ok'){
  return {current,previous,code:1,output:'unhealthy',check,
   note:'Выпуск остановлен до записи. Активная версия и версия для отката не изменились.'}
 }
 const repeat=target===current
 return {current:target,previous:repeat?previous:current,code:0,output:'active='+target,check,
  note:repeat?`Версия ${target} уже активна. Обе записи пропущены. Для отката остаётся ${previous}.`:
   rollback?`Вернули ${target}. Прежняя активная версия ${current} теперь в previous.`:
   `Проверка пройдена. Запомнили ${current} в previous и переключили current на ${target}.`}
}
