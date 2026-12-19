import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const client=new Function('fetch','navigator','setTimeout',html.slice(html.indexOf('async function withDeadline('),html.indexOf('function validPhoto('))+';return ai');
function run(responses,online=true){
 const calls=[],retry=[];
 const ai=client(async(url,opts)=>{
  calls.push(opts.body);
  const item=responses.shift();
  if(item instanceof Error)throw item;
  return item;
 },{onLine:online},(fn,ms)=>ms===900?setTimeout(fn,0):setTimeout(fn,ms));
 return {calls,retry,start:(signal,mode='qualities',onRetry=()=>retry.push(true))=>ai({mode,image:'fixture'},signal,onRetry)};
}
const result=()=>Response.json({qualities:['taper']});
test('Discovery retries a dropped connection, truncated body or temporary gateway failure once',async()=>{
 for(const failure of [new TypeError('Load failed'),{ok:true,text:async()=>{throw Error('reset')}},new Response('Gateway',{status:502})]){
  const t=run([failure,result()]);
  assert.deepEqual(await t.start(),{qualities:['taper']});
  assert.equal(t.calls.length,2);assert.equal(t.calls[0],t.calls[1]);assert.equal(t.retry.length,1);
 }
});
test('Persistent interruptions stop after two requests; offline, quota, abort and sketch never repeat',async()=>{
 const drop=new TypeError('Load failed');
 for(const [first,code,n,online,mode] of [[drop,'interrupted',2],[drop,'offline',1,false],[drop,'interrupted',1,true,'sketch'],[Response.json({code:'quota',error:'Busy'},{status:429}),'quota',1],[new DOMException('Timeout','AbortError'),'timeout',1]]){
  const t=run([first,drop],online);await assert.rejects(t.start(undefined,mode),{code});assert.equal(t.calls.length,n);
 }
});
test('Changing reference during recovery cancels the second request',async()=>{
 const controller=new AbortController(),t=run([new TypeError('Load failed'),result()]);
 await assert.rejects(t.start(controller.signal,'qualities',()=>controller.abort()),{name:'AbortError'});
 assert.equal(t.calls.length,1);
});
