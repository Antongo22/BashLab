import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {cpSync, mkdtempSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {full,lessonPlan} from './src/deck.js'

// Never open the server in the learner's checkout.
const root=fileURLToPath(new URL('../',import.meta.url))
const tmp=mkdtempSync(join(tmpdir(),'bashlab-screen-'))
let server,browser
try{
 for(const name of ['lab','tools','examples','GUIDE.md','lessons','starters','web/index.html','web/dist']){
  cpSync(join(root,name),join(tmp,name),{recursive:true})
 }
 cpSync(join(tmp,'starters'),join(tmp,'work'),{recursive:true})
 const port=String(20000+process.pid%20000)
 server=spawn('./lab',['web','--port',port],{cwd:tmp,stdio:['ignore','pipe','inherit']})
 const ready=await Promise.race([once(server.stdout,'data'),once(server,'exit')])
 assert.match(String(ready[0]),/http:/)
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome'})
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 page.on('pageerror',error=>errors.push(String(error)))
 for(const [route,pages] of [['show/start/1',full],['class/1',lessonPlan]]){
  await page.goto('http://127.0.0.1:'+port+'/#'+route)
  await page.waitForSelector('#slideTitle',{timeout:5000})
  await page.evaluate(()=>document.fonts.ready)
  let states=0
  for(const item of pages){
   const result=await page.evaluate(()=>{
    const el=id=>document.getElementById(id)
    const title=el('slideTitle').textContent
    const problems=new Set()
    let count=0
    function measure(){
     count++
     if(el('docScroll').scrollHeight>el('docScroll').clientHeight+1)problems.add('height')
     for(const node of document.querySelectorAll('#docPage *, .d-head, .d-top, .d-foot, #docSteps')){
      if(node.clientWidth && node.scrollWidth>node.clientWidth+2)problems.add('width '+(node.id||node.className||node.tagName))
     }
    }
    measure()
    el('docReveal').click()
    measure()
    if(el('syntaxExample')){
     el('syntaxExample').click()
     measure()
     el('syntaxExplain').click()
    }
    for(const choice of document.querySelectorAll('.d-visual button[data-frame],.d-visual button[aria-pressed],.d-visual button[data-bit]')){
     choice.click()
     measure()
    }
    for(const next of document.querySelectorAll('.d-visual button[id$="Next"]')){
     for(let i=0;i<8&&!next.disabled;i++){next.click();measure()}
    }
    el('docNext').click()
    return {title,count,problems:[...problems]}
   })
   assert.equal(result.title,item.title)
   if(result.problems.length)errors.push(item.title+': '+result.problems.join(', '))
   states+=result.count
  }
  assert.deepEqual(errors,[])
  console.log(route,pages.length,'slides,',states,'states fit at 1280×720')
 }
 // Start with a fresh editor, preserving the original checkout and progress.
 await page.goto('about:blank')
 await page.goto('http://127.0.0.1:'+port+'/#01')
 page.setDefaultTimeout(5000)
 await page.waitForSelector('#filePath span')
 await page.evaluate(()=>document.fonts.ready)
 await page.click('#filePicker')
 await page.click('[data-file="пример/example.sh"]')
 assert.ok(await page.isDisabled('#reset'))
 assert.equal(await page.locator('.cm-content').getAttribute('contenteditable'),'false')
 await page.click('#backToWork')
 await page.click('#extra')
 await page.click('#opt-params')
 await page.fill('#vars','args="student api" db')
 await page.click('#setVars')
 await page.locator('#modal').waitFor({state:'hidden'})
 const mark=page.locator('.cm-line').getByText('$1',{exact:true}).first()
 await mark.hover()
 assert.match(await page.locator('#variableHelp').innerText(),/student api/)
 await page.click('#variableHelp .var-link')
 assert.match(await page.locator('#filePath').innerText(),/команда.txt/)
 await page.click('#backToWork')
 await page.locator('.cm-line').getByText('printf',{exact:true}).first().dblclick()
 await page.waitForSelector('#editorHelp')
 await page.keyboard.press('Escape')
 await page.locator('#tabs button').nth(1).click()
 assert.ok(await page.locator('#jumpTheory option').count()>2)
 await page.click('#lessonSlides')
 assert.ok(page.url().endsWith('#show/01/3'))
 await page.click('#docLessons')
 await page.fill('#docPicker input','awk')
 await page.keyboard.press('Enter')
 await page.keyboard.press('s')
 await page.hover('#syntaxTable tr:nth-child(3)')
 assert.deepEqual(await page.locator('.linked-code .marked').evaluateAll(rows=>rows.map(r=>r.dataset.src)),['3'])
 await page.click('#docOutput')
 assert.match(await page.locator('#lessonView').innerText(),/lab example 8/)
 for(const view of ['files','bash','theory']){
  await page.click('[data-view="'+view+'"]')
  await page.waitForSelector('#lessonView '+(view==='theory'?'.reading h3':'pre'))
 }
 await page.keyboard.press('Escape')
 await page.click('#docClose')
 assert.deepEqual(errors,[])
 console.log('Read-only files, input overrides, hover, selection, search, syntax and theory OK')
}finally{
 await browser?.close()
 if(server&&server.exitCode===null){
  const done=once(server,'exit')
  server.kill('SIGINT')
  await done
 }
 rmSync(tmp,{recursive:true,force:true})
}
