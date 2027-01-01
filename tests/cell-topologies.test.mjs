import {test} from 'node:test';
import assert from 'node:assert/strict';
import {quadPreview,cellTopology} from '../lab/quad-design.mjs';
import {acceptedHoles,openPoints} from '../lab/outlines.mjs';
import {designIdentity,identityPixel} from '../lab/design-identity.mjs';
const refs=[
 ['Honeycomb','Uniform hexagonal cells with shared walls','hex',6],
 ['Lattice dome pavilion','Intersecting diagonal timber diagrid','diagrid',4],
 ['Orthogonal waffle slab','Square grid of perpendicular structural ribs','orthogonal',4],
 ['Trabecular bone lattice','Irregular pores of variable size in an open-cell network','porous',10]
];
const trait=([source,feature])=>({source,feature,quality:'Lightweight structure',relevance:{operation:'cell',classification:'strong',mode:'internal',compatible:['multirotor'],repetition:.5}});
const preview=(ref,settings)=>{let uid=0;return quadPreview({traits:[trait(ref)],key:()=>ref[0],id:()=>++uid,settings})};
for(const architecture of ['X','H']) test(architecture+' geometry differentiates four cellular topologies',()=>{
 for(const ambition of [1,2,3,4]){
  const signatures=new Set(),arms=new Set(),motors=[];
  for(const ref of refs){
   assert.equal(cellTopology(trait(ref)),ref[2]);
   const p=preview(ref,{architecture,ambition}),r=p.at(100),deck=r.paths.find(p=>p.lab.kind==='deck'),holes=r.paths.filter(p=>p.lab.kind==='opening'),cuts=holes.filter(p=>p.lab.part==='deck');
   assert(r.ok,ref[0]+': '+r.errors.join('; '));
   assert(cuts.length>=5);assert(cuts.every(p=>openPoints(p).length===ref[3]));assert.equal(acceptedHoles(deck,holes).length,cuts.length);
   signatures.add(JSON.stringify(cuts.map(p=>p.pts)));
   arms.add(JSON.stringify(r.paths.filter(p=>p.lab.kind==='arm').map(p=>p.pts)));
   motors.push(r.paths.find(p=>p.skeleton).skeleton.motors);
   assert.equal(p.at(0).paths.filter(p=>p.lab.kind==='opening').length,0);
  }
  assert.equal(signatures.size,4);assert.equal(arms.size,4);motors.forEach(m=>assert.deepEqual(m,motors[0]));
 }
});
test('orthogonal and porous designs screen at intermediate strengths and fail undersized deck thickness',()=>{
 for(const ref of refs.slice(2))for(const architecture of ['X','H'])for(const variant of ['reference','direct','braced']){
  const p=preview(ref,{architecture,variant,ambition:4,minimumWeb:3});
  for(const strength of [25,50,75,100]){const r=p.at(strength);assert(r.ok,ref[0]+' '+architecture+' '+variant+' '+strength+': '+r.errors.join('; '));}
  assert(!preview(ref,{architecture,ambition:4,minimumWeb:5}).at(100).ok);
 }
});
test('visual identities are recognisably different and explicitly identified',()=>{
 const styles=refs.map(r=>designIdentity(r[0],[trait(r)],42));
 assert.deepEqual(styles.map(s=>s.pattern),['hex','truss','grid','pores']);
 const samples=styles.map(s=>JSON.stringify(Array.from({length:64},(_,i)=>identityPixel(s,'body',((i%8)+.5)/8,(Math.floor(i/8)+.5)/8))));
 assert.equal(new Set(samples).size,4);
});
