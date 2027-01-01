import {test} from 'node:test';
import assert from 'node:assert/strict';
import {quadPreview,cellTopology} from '../lab/quad-design.mjs';
import {openPoints,acceptedHoles} from '../lab/outlines.mjs';
import {comparison} from '../lab/comparison.mjs';
const trait=(source,feature,operation='cell')=>({source,feature,quality:'Lightweight structure',relevance:{operation,classification:'strong',mode:'internal',compatible:['multirotor'],repetition:.5}});
const honey=trait('Honeycomb','Uniform hexagonal tessellation with shared thin boundary walls');
const pavilion=trait('Lattice dome pavilion','Mutually supporting diagonal timber diagrid forming a double-curved dome shell');
const preview=(ref,settings)=>{let uid=0;return quadPreview({traits:[ref],key:()=>ref.source,id:()=>++uid,settings})};
const pathsOf=(paths,kind,part)=>paths.filter(p=>p.lab?.kind===kind&&(!part||p.lab.part===part));
test('topology is derived from visible evidence, not the shared coarse operation',()=>{
 assert.equal(cellTopology(honey),'hex');assert.equal(cellTopology(pavilion),'diagrid');
 assert.equal(cellTopology(trait('Honeycomb lattice','Hexagonal cells')),'hex');
 assert.equal(cellTopology(trait('Engineered structure','Diagonal timber diagrid')),'diagrid');
 assert.equal(preview({...pavilion,relevance:{...pavilion.relevance,operation:'veins'}},{architecture:'X'}).links.get('cell').profile.topology,'diagrid');
});
for(const architecture of ['X','H'])test(architecture+' frame distinguishes honeycomb from pavilion at all ambitions',()=>{
 for(const ambition of [1,2,3,4]){
  const a=preview(honey,{architecture,ambition}),b=preview(pavilion,{architecture,ambition}),x=a.at(100),y=b.at(100);
  assert(x.ok,x.errors.join('; '));assert(y.ok,y.errors.join('; '));
  assert.deepEqual(x.paths.find(p=>p.skeleton).skeleton.motors,y.paths.find(p=>p.skeleton).skeleton.motors);
  assert.deepEqual(x.paths.find(p=>p.skeleton).skeleton.bays,y.paths.find(p=>p.skeleton).skeleton.bays);
  const check=(r,vertices)=>{const deck=pathsOf(r.paths,'deck')[0],holes=pathsOf(r.paths,'opening'),cuts=pathsOf(r.paths,'opening','deck');assert(cuts.length>=5);assert(cuts.every(p=>openPoints(p).length===vertices));assert.equal(acceptedHoles(deck,holes).length,cuts.length);const arm=pathsOf(r.paths,'arm')[0];assert(pathsOf(r.paths,'opening',arm.lab.part).every(p=>openPoints(p).length===vertices));};
  check(x,6);check(y,4);
  assert.notDeepEqual(pathsOf(x.paths,'arm').map(p=>p.pts),pathsOf(y.paths,'arm').map(p=>p.pts));
  assert.match(y.paths.find(p=>p.skeleton).designRationale[0].chain[4],/diamond/);
  assert.equal(pathsOf(a.at(0).paths,'opening').length,0);assert.equal(pathsOf(b.at(0).paths,'opening').length,0);
 }
});
test('diagrid interpolations are screened; a lid below minimum manufacturing thickness remains blocked',()=>{
 for(const architecture of ['X','H'])for(const variant of ['reference','direct','braced']){
  const p=preview(pavilion,{architecture,variant,ambition:4,minimumWeb:3});
  for(const strength of [25,50,75,100])assert(p.at(strength).ok);
  const blocked=preview(pavilion,{architecture,variant,ambition:4,minimumWeb:5}).at(100);
  assert(!blocked.ok);assert(blocked.errors.some(e=>/Lid thickness/.test(e)));
 }
});
test('baseline review removes cosmetic identity from the neutral copy',()=>{
 const p={id:1,kind:'pen',pts:[{x:0,y:0},{x:1,y:1}],designIdentity:{strength:1}};
 const c=comparison([p]);assert(c.enabled);assert.equal(c.at(0)[0].designIdentity,undefined);assert.equal(c.at(50)[0].designIdentity.strength,.5);assert.equal(c.at(100)[0].designIdentity.strength,1);
});
