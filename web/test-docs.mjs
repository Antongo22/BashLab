import {spawnSync} from 'node:child_process'
import {terms} from './src/terms.js'
import {JSDOM} from 'jsdom'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import {full,lessonPlan,sections,address} from './src/deck.js'

const read=f=>readFileSync(f,'utf8')
const dom=new JSDOM(read('index.html'),{runScripts:'outside-only',pretendToBeVisual:true,url:'https://unit.invalid/'})
const w=dom.window,d=w.document,$=id=>d.getElementById(id)
w.HTMLDialogElement.prototype.showModal ??= function(){this.open=true}
w.Range.prototype.getClientRects=()=>[]
w.Range.prototype.getBoundingClientRect=()=>new w.DOMRect()
w.fetch=async path=>({ok:true,json:async()=>path==='/api/state'?{passed:[]}:
 {text:read('../lessons/01.md'),files:{'task.sh':'echo ok'},outputs:{}}})
try {
 w.eval(read('dist/app.js'))
 await delay(50)
 assert.equal(lessonPlan.length,45)
 assert.equal(lessonPlan[9].visual.type,'redirect')
 assert.equal(lessonPlan[14].visual.type,'port')
 assert.equal(lessonPlan[18].visual.type,'streams')
 assert.equal(new Set(full.map(address)).size,full.length)
 assert.equal(lessonPlan.filter(page=>page.tab==='С нуля').length,15)
 assert.equal(new Set(lessonPlan.map(address)).size,45)
 assert.equal(sections.reduce((sum,s)=>sum+s.minutes,0),90)
 $('openDocs').click()
 for(const page of full){
  assert.equal($('slideTitle').textContent,page.title)
  assert.ok(page.question && page.notes && page.answer)
  assert.ok(!d.querySelector('#docPage').textContent.includes('undefined'))
  $('docReveal').click()
  assert.equal($('docAnswer').hidden,false)
  $('docReveal').click()
  if(page.visual.type==='walk'){
   const lines=page.visual.text.split('\n')
   for(let i=1;i<=lines.length;i++){
    const line=d.querySelector('[data-line="'+i+'"]')
    line.click()
    assert.ok(line.classList.contains('marked'),page.title+' line '+i)
   }
  }
  if(page.visual.type==='streams'){
   const solution=read('../solutions/05/task.sh')
   for(const input of ['empty','name']){
    d.querySelector(`[data-input="${input}"]`).click()
    for(const channel of ['out','err']){
     d.querySelector(`[data-channel="${channel}"]`).click()
     const code=channel==='out'?solution.replace(' >&2',''):solution
     const run=spawnSync('bash',['-c',code],{input:input==='empty'?'\n':'Anna\n',encoding:'utf8'})
     assert.equal(run.status,input==='empty'?1:0)
     assert.equal($('vOut').textContent,run.stdout.trimEnd()||'(пусто)')
     assert.equal($('vErr').textContent,run.stderr.trimEnd()||'(пусто)')
     assert.ok($('vStatus').textContent.startsWith('Код '+run.status))
     assert.ok(code.includes($('vPrint').textContent))
    }
   }
   $('vReset').click()
   assert.equal($('vOut').textContent,'empty')
   assert.equal($('vErr').textContent,'(пусто)')
  }
  if(page.visual.type==='port'){
   const choices=d.querySelectorAll('[data-port]')
   assert.equal(choices.length,7)
   for(const button of choices){
    const value=button.dataset.port
    const args=value?[value]:[]
    const run=spawnSync('bash',['../solutions/04/task.sh',...args],{encoding:'utf8'})
    button.click()
    assert.equal(button.getAttribute('aria-pressed'),'true')
    assert.equal($('vRange').textContent.startsWith('Пропускаем'),['08','abc1',''].includes(value))
    const channel=run.stderr?'stderr':'stdout'
    assert.equal($('vStatus').textContent,`${channel} → ${run[channel].trim()} · код ${run.status}`)
   }
   $('vReset').click()
   assert.equal(d.querySelector('[data-port="8080"]').getAttribute('aria-pressed'),'true')
  }
  if(page.visual.type==='redirect'){
   for(const count of [1,2,3]){
    d.querySelector(`[data-count="${count}"]`).click()
    assert.equal($('vOverwrite').textContent,'ready')
    assert.equal($('vAppend').textContent,Array(count).fill('ready').join('\n'))
   }
   $('vReset').click()
   assert.equal($('vAppend').textContent,'ready')
  }
  if(page.visual.type==='experiment'){
   const pipe=page.visual.pipeline
   d.querySelector('[data-rule="on"]').click()
   assert.equal($('vValue').textContent,pipe?'1':'2')
   d.querySelector('[data-sample="b"]').click()
   assert.equal($('vValue').textContent,pipe?'0':'3')
   $('vReset').click()
   assert.equal($('vValue').textContent,pipe?'0':'1')
  }
  $('docNext').click()
 }
 $('docClass').click()
 for(const page of lessonPlan){
  assert.equal($('slideTitle').textContent,page.title)
  $('docDeep').click()
  $('docClass').click()
  assert.equal($('slideTitle').textContent,page.title)
  $('docNext').click()
 }
 $('docTerms').click()
 assert.equal(d.querySelectorAll('#termList dt').length,terms.length)
 assert.ok($('termList').textContent.includes('=~'))
 console.log(full.length+' slides, 45-slide class, navigation, examples and glossary OK')
} finally {w.close()}
