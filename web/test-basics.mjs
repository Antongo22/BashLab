import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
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
