import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../assets/vendor/three.module.min.js';
import {buildAirframe} from '../lab/model.mjs';
import {quadPreview} from '../lab/quad-design.mjs';
import {inspectGenerated} from '../lab/parametric-adaptation.mjs';
import {gravity} from '../lab/engineering.mjs';
import {balance,frameStock,hitsDisk,sweepTest} from '../lab/test-lab.mjs';

function model(architecture='X',op='',guard=false){
 let id=0;
 return quadPreview({settings:{architecture,guard},traits:op?[{relevance:{operation:op}}]:[],id:()=>++id,key:()=>op}).at(100).paths;
}
function solid(paths){
 const group=new T.Group();
 assert.equal(buildAirframe(T,group,paths).length,0);return group;
}
const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' differs from '+y);
for(const architecture of ['X','H']){
 test(architecture+' frame moments match the stock calculation including tubes and lattice cuts',()=>{
  for(const op of ['','tube','veins','cell','arch']){
   const paths=model(architecture,op),before=JSON.stringify(paths);
   const stock=frameStock(paths,1.24),report=inspectGenerated(paths,'multirotor',{density:1.24});
   near(stock.g,report.checks.quad.stock);
   near(stock.x,0);near(stock.y,0);
   assert.equal(before,JSON.stringify(paths));
  }
 });
 test(architecture+' hover loads obey weight and moment balance in physical station order',()=>{
  const paths=model(architecture),motors=inspectGenerated(paths,'multirotor').checks.quad.motors;
  const stock={g:500,x:0,y:0};
  const centered=balance(stock,motors,[{g:500,x:0,y:0}],3);
  assert(centered.possible);
  centered.loads.forEach(f=>near(f,gravity/4));
  const result=balance(stock,motors,[{g:500,x:120,y:40}],3);
  assert(result.ratio>1);assert(!result.possible);near(result.x,60);near(result.y,20);
  for(const axis of ['x','y','spin'])near(result.loads.reduce((s,f,i)=>s+f*motors[i][axis],0),gravity*(result[axis]||0));
  assert.equal(balance(stock,motors,[{g:500,x:0,y:0}],NaN).possible,null);
 });
 test(architecture+' swept-volume check identifies added obstruction above a rotor only when it enters blade height',()=>{
  const paths=model(architecture,'edge'),group=solid(paths);
  const report=sweepTest(T,group,paths,0),d=report.disks[0];
  assert.equal(report.conflicts.length,0);
  const m=new T.Mesh(new T.BoxGeometry(4,4,4));
  group.add(m);m.position.set(d.x+60,d.y,d.top+5);
  assert.equal(sweepTest(T,group,paths,0).conflicts.length,0);
  assert.equal(sweepTest(T,group,paths,4).conflicts[0].motor,d.key);
  m.position.z=d.top;
  assert.equal(sweepTest(T,group,paths,0).conflicts[0].motor,d.key);
 });
}
test('Cylinder checks detect triangles spanning the disc even when every vertex is outside',()=>{
 const d={x:0,y:0,bottom:0,top:1,r:1};
 const tri=[{x:-5,y:-3,z:.5},{x:5,y:-3,z:.5},{x:0,y:5,z:.5}];
 assert(hitsDisk(tri,d));assert(!hitsDisk(tri.map(p=>({...p,z:2})),d));
 assert(!hitsDisk(tri.map(p=>({...p,x:p.x+10})),d));
});
test('A guard can violate the margin without intersecting the blade disk',()=>{
 const paths=model('X','edge',true),group=solid(paths);
 assert.equal(sweepTest(T,group,paths,0).conflicts.length,0);
 assert(sweepTest(T,group,paths,8).conflicts.some(c=>c.other==='guard'));
});

import {installTestPanel} from '../lab/test-panel.mjs';
test('Matched comparison reconciles cutouts and side braces with the reference stock',()=>{
 const plain=frameStock(model(),1.24),study=frameStock(model('X','veins'),1.24);
 near(study.g,study.gross+study.rails-study.removed);
 assert(study.g>plain.g&&study.removed>0&&study.rails>0);
 near(study.g-plain.g,89.31017333218);
});
test('Test Lab opens, changes material, recomputes loads, toggles the baseline and preserves geometry',async t=>{
 const fields={},tag=()=>({style:{},dataset:{},children:[],append(...args){this.children.push(...args)},
  replaceChildren(){this.children=[]},setAttribute(){},showModal(){},querySelector(k){return fields[k]??=tag()},
  get valueAsNumber(){return this.value===''?NaN:Number(this.value)}});
 const old=globalThis.document;
 t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document});
 globalThis.document={head:tag(),body:tag(),createElement:tag};
 const paths=model('X','veins'),before=JSON.stringify(paths);
 const open=installTestPanel({getPaths:()=>paths,baseline:()=>model(),inspect:(p,opts)=>inspectGenerated(p,'multirotor',opts),shape:tag,el:tag,
  build:p=>({T,group:solid(p),dispose(){}})});
 const dlg=document.body.children[0],field=k=>dlg.querySelector('#tl'+k);
 field('Density').value=1.24;field('Thrust').value='';
 await open();
 const report=()=>field('Report').children[1].children[0].textContent;
 assert.match(report(),/unverified/);
 assert.match(field('Delta').textContent,/89.3 g more/);
 field('Stock').value='1.27';dlg.oninput({target:field('Stock')});
 assert.match(field('Delta').textContent,/91.5 g more/);
 field('Thrust').value=4;dlg.oninput({target:field('Thrust')});
 assert.match(report(),/possible under/);
 field('Compare').onclick();assert.match(field('Title').textContent,/Plain frame/);
 assert.equal(JSON.stringify(paths),before);
});
