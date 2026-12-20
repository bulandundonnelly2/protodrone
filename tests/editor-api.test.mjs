import test from 'node:test';
import assert from 'node:assert/strict';
import analyse from '../api/analyse.js';
test('AI suggestions stay within the selected family',async t=>{
 const prev=process.env.GEMINI_API_KEY;
 process.env.GEMINI_API_KEY='fixture';
 t.after(()=>{if(prev===undefined)delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=prev});
 let operation='veins';
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  assert.match(opts.body,/triangular lattice/);
  return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify({operation})}]}}]})};
 });
 const request=()=>analyse({method:'POST',headers:{},body:{mode:'edit',component:'arms',topic:'Make it like a dragonfly wing'}},{setHeader(){},json:x=>x,status(){return this}});
 assert.deepEqual(await request(),{operation:'veins'});
 operation='hinge';
 assert.deepEqual(await request(),{operation:'none'});
});
