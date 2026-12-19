import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planSketch,cancelSketchPlan} from '../lab/sketch-planning.mjs';
const button=()=>Object.assign(new EventTarget(),{hidden:true});
const payload={direction:{form:'auto',recommended:'multirotor',compatible:['multirotor','swept']}};
const failure=code=>async()=>{throw Object.assign(Error(code),{code})};
test('a successful planner keeps the AI component plan',async()=>{
 const remote={archetype:'swept',adaptationPlans:[{linkId:'F0'}]};
 assert.equal(await planSketch(async()=>remote,payload,button()),remote);
});
test('temporary failures retain the compatible choice or manual configuration',async()=>{
 for(const code of ['timeout','quota','upstream','offline']){
  const local=await planSketch(failure(code),payload,button());
  assert.equal(local.archetype,'multirotor');assert(local.localReason);
  assert.equal((await planSketch(failure(code),{direction:{form:'swept'}},button())).archetype,'swept');
 }
});
test('blocks and invalid inputs never fall back',async()=>{
 for(const code of ['blocked','invalid','request'])await assert.rejects(planSketch(failure(code),payload,button()),{code});
});
const slow=(_,signal)=>new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Object.assign(Error('aborted'),{code:'timeout'}))));
test('build now aborts the pending request and hides the action',async()=>{
 const b=button(),request=planSketch(slow,payload,b,0);
 await new Promise(resolve=>setTimeout(resolve,5));
 assert(!b.hidden);b.dispatchEvent(new Event('click'));
 assert.equal((await request).archetype,'multirotor');assert(b.hidden);
});
test('changing reference cancels planning without publishing a local result',async()=>{
 const b=button(),request=planSketch(slow,payload,b);
 cancelSketchPlan(b);await assert.rejects(request,/aborted/);assert(b.hidden);
});
