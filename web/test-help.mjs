import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {syntax} from './src/syntax.js'
import {references,describeTreePath} from './src/file-tree-guide.js'
import {linkedCode} from './src/linked-code.js'
import {inspectVariable} from './src/variable-source.js'
import {explainSelection} from './src/editor-lookup.js'
import {formatBash} from './src/bash-tokens.js'
import samples from '../examples/mini.json' with {type:'json'}

const defaults=JSON.parse(execFileSync('python3',['../tools/examples.py']))
assert.equal(samples.length,15)
for(const [index,sample] of samples.entries()){
 const id=String(index+1).padStart(2,'0')
 const {code,args=[],rows,out}=syntax[index]
 assert.equal(sample.code,code)
 assert.deepEqual(sample.args,args)
 assert.equal(sample.out,out)
 assert.ok(sample.log.includes(out))
 const linked=linkedCode(index+1)
 assert.equal(linked.lines.length,rows.length)
 for(const line of linked.lines.flat())assert.ok(code.split('\n')[line-1]?.trim())
 const original={'task.sh':readFileSync('../starters/'+id+'/task.sh','utf8')}
 const files=references(id,{original,inputs:defaults[id]})
 assert.equal(files['пример/example.sh'].text,code)
 for(const key of Object.keys(files)){
  assert.ok(describeTreePath(key,id)[1])
  assert.ok(!key.startsWith('solutions/'))
 }
 for(const [name,value] of Object.entries(defaults[id].files))assert.equal(files['до/'+name].text,value)
}
function inspect(text,key,inputs=defaults['01'],observations){
 const file='task.sh'
 return inspectVariable({files:{[file]:text},references:{},inputs,observations},file,text.lastIndexOf(key))
}
const inputs={args:['team one','db',''],env:{PORT:''}}
assert.equal(inspect('echo "$1"','$1',inputs).rows[0].value,'"team one"')
assert.equal(inspect('echo "$#"','$#',inputs).rows[0].value,3)
assert.deepEqual(inspect('echo "$@"','$@',inputs).rows[0].value,inputs.args)
assert.equal(inspect('echo "$*"','$*',inputs).rows[0].value,'"team one db "')
assert.equal(inspect('echo ${PORT:-8080}','PORT',inputs).rows[1].value,'"8080"')
assert.equal(inspect('echo ${PORT-8080}','PORT',inputs).rows[1].value,'""')
assert.equal(inspect('echo $4','$4',inputs).rows[0].missing,true)
assert.equal(inspect('service=$1\necho "$service"','service',inputs).rows[0].source.line,1)
assert.equal(inspect('x=$(something)\necho $x','$x',inputs).rows[0].dynamic,true)
assert.equal(inspect("echo '$1'",'$1'),undefined)
assert.equal(inspect('# $1','$1'),undefined)
assert.equal(inspect("awk '{print $1}' access.log",'$1',defaults['08']).rows[0].source.file,'до/access.log')
assert.equal(inspect('while IFS= read -r host; do\necho "$host"\ndone < hosts.txt','$host',defaults['07']).rows[1].source.file,'до/hosts.txt')
assert.equal(inspect('active=$(cat current)\necho "$active"','$active',defaults['15']).rows[0].source.file,'до/current')
const observed={files:{'app.conf':{text:'new',mode:'644'}},out:'',err:'',code:0}
assert.equal(inspect('cat app.conf','app.conf',defaults['11'],observed).rows[1].observed,true)
assert.equal(references('11',{observations:observed})['после/app.conf'].text,'new')
assert.equal(references('11',{})['после/app.conf'],undefined)
for(const term of ['printf','-czf','>>','read','IFS','for','while','case','awk','shopt','nullglob','pipefail','mktemp','trap','$#','$?','$@','$*','$1','$2','${1:-}']){
 const help=explainSelection('task.sh',term,0,term.length)
 assert.ok(help?.definition&&help.example,term)
}
assert.match(formatBash('echo "$1"',s=>s),/<strong>\$1<\/strong>/)
assert.doesNotMatch(formatBash("echo '$1'",s=>s),/<strong>/)
console.log('15 recordings, source links, Bash parameters, stdin, awk, file snapshots and selection help OK')
