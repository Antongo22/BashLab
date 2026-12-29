import {lessonPlan} from './src/deck.js'
import {syntax} from './src/syntax.js'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdtempSync,rmSync,writeFileSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {basics} from './src/basics.js'
import {course} from './src/course.js'

assert.equal(basics.length,course.length)
for(const [title,,code,expected] of basics){
 const cwd=mkdtempSync(join(tmpdir(),'bashlab-intro-'))
 try{
  const result=spawnSync('bash',['--noprofile','--norc','-c',code],{
   cwd,env:{LC_ALL:'C',PATH:process.env.PATH},encoding:'utf8',timeout:5000
  })
  assert.equal(result.status,0,title+' '+result.stderr)
  assert.equal(result.stderr,'',title)
  assert.equal(result.stdout,expected+'\n',title)
 }finally{
  rmSync(cwd,{recursive:true,force:true})
 }
}
console.log(basics.length+' introductory examples checked with Bash')

let fragments=0
assert.equal(syntax.length,course.length)
for(const [i,{title,code,args=[],out}] of syntax.entries()){
 const id=String(i+1).padStart(2,'0')
 const lesson=readFileSync('../lessons/'+id+'.md','utf8')
 assert.ok(lesson.includes(code+'\n```\n\nОжидаемый вывод\n\n```text\n'+out+'\n```'),id)
 for(const [,source] of lesson.matchAll(/^```bash\n([\s\S]*?)\n```$/gm)){
  const check=spawnSync('bash',['--noprofile','--norc','-n'],{
   input:source,env:{PATH:process.env.PATH},encoding:'utf8',timeout:3000
  })
  assert.equal(check.status,0,id+' '+source+' '+check.stderr)
  fragments++
 }
 const cwd=mkdtempSync(join(tmpdir(),'bashlab-syntax-'))
 try{
  writeFileSync(join(cwd,'example.sh'),code+'\n')
  const result=spawnSync('bash',['--noprofile','--norc','example.sh',...args],{
   cwd,env:{LC_ALL:'C',PATH:process.env.PATH},encoding:'utf8',timeout:5000
  })
  assert.equal(result.status,0,id+' '+title+' '+result.stderr)
  assert.equal(result.stderr,'',title)
  assert.equal(result.stdout,out+'\n',title)
 }finally{
  rmSync(cwd,{recursive:true,force:true})
 }
}
console.log(syntax.length+' syntax examples verified against the lessons and Bash')
console.log(fragments+' Bash blocks parsed without executing student scripts')

// Follow the in-class exercises in a disposable directory.
const classroom=mkdtempSync(join(tmpdir(),'bashlab-class-'))
try{
 const run=(source,args=[])=>{
  writeFileSync(join(classroom,'task.sh'),source+'\n')
  const result=spawnSync('bash',['task.sh',...args],{cwd:classroom,env:{PATH:process.env.PATH},encoding:'utf8',timeout:3000})
  assert.equal(result.status,0,result.stderr)
  assert.equal(result.stderr,'')
  return result.stdout
 }
 for(const {visual} of lessonPlan.slice(0,2))assert.equal(run(visual.commands),visual.result+'\n')
 const names=lessonPlan[4].visual.text
 assert.equal(run(names,['night shift']),'group=night shift\n')
 assert.equal(run(names,['night','shift']),'group=night\n')
 const last=lessonPlan.at(-1).answer.match(/printf .*? >> history\.log/)[0]
 writeFileSync(join(classroom,'history.log'),'first\n')
 assert.equal(run(last,['team one']),'')
 assert.equal(readFileSync(join(classroom,'history.log'),'utf8'),'first\nteam one\n')
}finally{rmSync(classroom,{recursive:true,force:true})}
console.log('Class exercises checked with Bash')
