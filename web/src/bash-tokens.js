import {StringStream} from '@codemirror/language'

const parameter=/\$(?:\{[^}]*\}|[a-zA-Z_]\w*|[0-9@*#?$!_-])/
const command=/^(?:if|then|else|elif|fi|exit|return|for|in|do|done|while|case|esac|function|set|trap|local|continue|break|printf|read|shopt|cat|echo|bash|awk|sort|uniq|cut|chmod|mkdir|ls|mv|cp|rm|tar|diff|stat|unset|export|true|false|mktemp|gzip)$/

// Keep expansions visible inside double quotes. Single-quoted strings stay literal.
export const bashTokens={
 startState:()=>({quote:''}),
 token(stream,state){
  if(state.quote){
   if(stream.eat(state.quote)){state.quote='';return 'string'}
   if(state.quote==='"'){
    if(stream.match(parameter))return 'propertyName'
    if(stream.match(/\\.|[^"$\\]+/))return 'string'
   }else if(stream.match(/[^']+/))return 'string'
   stream.next()
   return 'string'
  }
  if(stream.eatSpace())return null
  if(stream.match(/#.*/))return 'comment'
  if(stream.match(parameter))return 'propertyName'
  if(stream.match(/\\./))return 'string'
  if(stream.eat(/['"]/)){state.quote=stream.current();return 'string'}
  if(stream.match(/\w+(?==[^=~])/))return 'propertyName'
  if(stream.match(/\d+\b/))return 'number'
  if(stream.match(/[a-zA-Z_]\w*/))return command.test(stream.current())?'keyword':null
  if(stream.match(/(?:&&|\|\||>>|<<<|=~|==|[{};=|&<>()[\]])/))return 'punctuation'
  stream.next()
  return null
 }
}

export function formatBash(text,esc){
 const state=bashTokens.startState()
 const tags={string:'em',keyword:'b',propertyName:'strong',comment:'i'}
 return text.split('\n').map(line=>{
  const stream=new StringStream(line,4,2)
  let html=''
  while(!stream.eol()){
   stream.start=stream.pos
   const tag=tags[bashTokens.token(stream,state)]
   const token=esc(stream.current())
   html+=tag?'<'+tag+'>'+token+'</'+tag+'>':token
  }
  return html
 }).join('\n')
}
