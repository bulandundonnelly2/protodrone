import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gravity} from '../lab/engineering.mjs';
import {hoverBalance,constraints} from '../lab/constraints.mjs';
import {inspectGenerated,structuralPreview} from '../lab/parametric-adaptation.mjs';
import {groupComponents} from '../lab/component-paths.mjs';
import {designParts} from '../lab/part-design.mjs';
const square=[[-100,-100],[100,100],[-100,100],[100,-100]];
const input={mass:1000,thrust:gravity*.3,x:0,y:0};
test('Static hover needs vertical force and feasible roll and pitch moments',()=>{
 assert.equal(hoverBalance(square,{}).state,'unverified');
 assert.equal(hoverBalance(square,{mass:1000,thrust:4}).state,'unverified');
 assert.equal(hoverBalance(square,{...input,thrust:2}).state,'fail');
 assert.equal(hoverBalance(square,input).state,'pass');
 assert.equal(hoverBalance(square,{...input,thrust:gravity/4}).state,'warning');
 assert.equal(hoverBalance(square,{...input,x:20}).state,'warning');
 assert.equal(hoverBalance(square,{...input,x:21}).state,'fail');
 assert.equal(hoverBalance(square,{x:101,y:0}).state,'fail');
 assert.equal(hoverBalance(square,{...input,thrust:gravity*.45,x:70,y:70}).state,'fail');
 assert.equal(hoverBalance(square,{...input,x:9,y:9}).state,'pass');
});
let id=0;
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const scaffold=new Function('id','groupComponents',html.slice(html.indexOf('function droneScaffold(type)'),html.indexOf('function canAcceptPreview'))+'return droneScaffold')(()=>++id,groupComponents);
const lab=()=>structuralPreview({cue:'comb',key:'cell',label:'Hexagonal cells'},()=>++id).baseline;
test('Quad drive layouts use measured envelopes, and invalid edits cannot use the creative override',()=>{
 const gate=new Function(html.slice(html.indexOf('function canInspectConcept'),html.indexOf('function syncProcess()'))+'return canInspectConcept')();
 for(const ps of [lab(),scaffold('multirotor'),scaffold('enclosed')]){
  const form=ps.some(p=>p.partType==='fan')?'enclosed':'multirotor';
  const check=()=>inspectGenerated(ps,form,input);
  assert.equal(gate(check()),true,check().errors.join());
  assert(check().checks.bodyGap>0);
  const hub=ps.find(p=>p.visualRole==='hub');
  hub.pts.forEach(q=>q.x+=3);
  assert(!gate(check()));assert(check().checks.failures.some(f=>f.ids.includes(hub.id)));
  hub.pts.forEach(q=>q.x-=3);
  assert(gate(check()));
 }
});
test('Detect excess blade span, body intersection and missing blade separately',()=>{
 const ps=lab(),p=ps.find(p=>p.lab.kind==='blade');
 const before=structuredClone(p.pts);p.pts[4].x+=330;
 assert(inspectGenerated(ps,'multirotor').errors.some(e=>e.startsWith('Blade extends')));
 p.pts=before;
 assert(!inspectGenerated(ps.filter(q=>q!==p),'multirotor').ok);
 const hull=ps.find(p=>p.lab.kind==='hull');
 hull.pts[2].x+=120;
 assert(constraints(ps,'multirotor').bodyGap<0);
});
test('Scale changes can breach the rear blade ground plane; no gear means unverified',()=>{
 const base=scaffold('swept'),style={key:'test',family:'arched'};
 const draft={paths:base,ok:true,difference:{changed:[],added:[]}};
 assert.equal(constraints(base,'swept').groundGap,null);
 const ps=designParts(draft,style,1,{gear:true},'swept',inspectGenerated).paths;
 assert(constraints(ps,'swept').groundGap>0);
 ps.at(-1).pts=[{x:420,y:450},{x:480,y:580}];
 const result=inspectGenerated(ps,'swept');
 assert(result.checks.groundGap<0);assert(!result.ok);
});
test('Preview and post-edit checks use the same changing load assumptions',()=>{
 const paths=lab();
 const run=new Function('inspectGenerated','paths','configurations','hoverInput',
  'let acceptedPhysicsSignature="",acceptedPhysics;'+html.slice(html.indexOf('function currentPhysics()'),html.indexOf('function syncProcess()'))+
  'return ()=>canInspectConcept(currentPhysics())');
 const assumptions={...input},allowed=run(inspectGenerated,paths,{multirotor:{}},()=>assumptions);
 assert(allowed());
 assumptions.mass=2000;assert(!allowed());
 assumptions.mass=1000;assert(allowed());
 assumptions.thrust=0;assert(!allowed());
 assumptions.thrust=input.thrust;assert(allowed());
 const hub=paths.find(p=>p.lab.kind==='shaft');
 hub.pts.forEach(q=>q.y+=10);assert(!allowed());
 hub.pts.forEach(q=>q.y-=10);assert(allowed());
});
