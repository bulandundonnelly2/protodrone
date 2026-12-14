import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tracePlayback} from '../lab/trace-playback.mjs';

const tick=()=>new Promise(resolve=>setImmediate(resolve));
// Drive animation completions explicitly. No wall clock or DOM is needed.
function setup(t,reduced=false){
  const media=Object.assign(new EventTarget(),{matches:reduced});
  const doc=new EventTarget();
  const globals={document:doc,matchMedia:()=>media};
  const cleanup=[];
  for(const [name,value] of Object.entries(globals)){
    const before=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{configurable:true,value});
    cleanup.push(()=>before?Object.defineProperty(globalThis,name,before):delete globalThis[name]);
  }
  const events=[],pending=new Set();
  function node(name){
    return {name,style:{},animate(_,options){
      const a={name,options,paused:false,pause(){a.paused=true},play(){a.paused=false},
        cancel(){pending.delete(a);a.reject(new DOMException('Cancelled','AbortError'))}};
      a.finished=new Promise((resolve,reject)=>{a.finish=resolve;a.reject=reject});
      pending.add(a);
      return a;
    }};
  }
  const photo=node('photo'),group=node('lift'),image=node('hold');
  image.dataset={};
  group.querySelectorAll=()=>[node('left'),node('right')];
  image.querySelector=s=>s==='img'?photo:group;
  const study={aspect:4/3,guide:{lines:[[[90,200],[120,345]],[[780,100],[760,330]]]}};
  const ui={};
  const player=tracePlayback(image,study,(step,links)=>{
    events.push(links?'links':['observe','trace','abstract','model'][step]);
    if(links)return [node('sketch')];
  },(step,label)=>Object.assign(ui,{step,label}),event=>events.push(event));
  t.after(()=>{player.dispose();for(const restore of cleanup)restore()});
  async function finish(...names){
    for(const name of names){
      const a=[...pending].find(a=>a.name===name);
      assert.ok(a&&!a.paused,'expected running animation '+name);
      a.finish();
    }
    await tick();
  }
  return {player,photo,group,events,pending,ui,finish};
}
test('pauses both flippers and waits for the last stroke, lift and sketch before revealing the design',async t=>{
  const {player,events,pending,ui,finish}=setup(t);
  player.start(true);
  assert.deepEqual(events,['observe']);
  assert.ok([...pending][0].options.duration>=800);
  await finish('hold');
  player.pause();
  assert.equal(ui.label,'Resume');
  assert.ok([...pending].every(a=>a.paused));
  player.toggle();
  await finish('left');
  assert.equal(events.at(-1),'stroke-start');
  await finish('right');
  assert.equal(events.at(-1),'stroke-finish');
  await finish('hold');
  await finish('photo');
  assert.equal(events.at(-1),'abstract');
  await finish('lift');
  assert.equal(events.at(-1),'abstract-finish');
  await finish('hold');
  assert.equal(events.at(-1),'links-start');
  await finish('sketch');
  assert.ok(!events.includes('model'));
  await finish('hold');
  assert.equal(events.at(-1),'model');
  assert.equal(ui.label,'Replay');
  player.toggle();
  assert.equal(events.at(-1),'observe');
  player.dispose();await tick();
  assert.equal(pending.size,0);
  assert.equal(events.at(-1),'observe');
});
test('reduced motion keeps the study, isolated outline, linked sketch and model in order',t=>{
  const {player,events,pending,ui,photo,group}=setup(t,true);
  player.start(true);
  assert.equal(ui.label,'Next');
  assert.equal(group.style.visibility,'hidden');
  player.toggle();
  assert.equal(photo.style.opacity,'1');
  assert.equal(group.style.visibility,'visible');
  player.toggle();
  assert.equal(photo.style.opacity,'0');
  player.toggle();
  assert.equal(events.at(-1),'links-start');
  assert.ok(!events.includes('model'));
  player.toggle();
  assert.equal(events.at(-1),'model');
  player.toggle();
  assert.equal(events.at(-1),'observe');
  assert.equal(photo.style.opacity,'1');
  assert.equal(pending.size,0);
});
test('leaving a study mid-stroke cancels any future reveal',async t=>{
  const {player,events,pending,finish}=setup(t);
  player.start(true);
  await finish('hold');
  player.dispose();await tick();
  assert.equal(pending.size,0);
  assert.deepEqual(events,['observe','trace','stroke-start']);
});
