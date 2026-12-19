import {test} from 'node:test';
import assert from 'node:assert/strict';
import {composeLanguage,airframeLanguagePreview,prepareLanguagePaths} from '../lab/airframe-language.mjs';
import {createParametricPreview,inspectGenerated} from '../lab/parametric-adaptation.mjs';
import {comparison} from '../lab/comparison.mjs';
import {buildAirframe} from '../lab/model.mjs';
import * as T from '../assets/vendor/three.module.min.js';
const lattice={source:'Dragonfly',feature:'Graded hierarchical venation network',key:'veins',relevance:{mode:'internal',mechanism:'wing veins'}};
const length={quality:'Overall proportions',key:'length',profile:{elongation:.9,fullness:-.5}};
const sweep={quality:'Edge sweep',key:'sweep',profile:{edgeSweep:.85}};
const style=traits=>composeLanguage(null,traits,new Map(),v=>v.key,v=>v.profile);
let id=0;
const study=createParametricPreview(lattice,()=>++id);
const coords=list=>list.map(p=>p.pts);
for(const strength of [35,65,100])test('Editable proportions and sweep over lattice at '+strength+'%',()=>{
 const base=prepareLanguagePaths(study.at(strength).paths);
 const run=traits=>airframeLanguagePreview(base,{style:style([lattice,...traits]),strength,form:'multirotor',inspect:inspectGenerated});
 const original=run([]),long=run([length]),bent=run([sweep]),both=run([length,sweep]);
 const part=(r,kind)=>r.paths.filter(p=>p.lab.kind===kind);
 for(const r of [original,long,bent,both]){
  assert(r.ok&&!r.studyReason,r.studyReason);
  assert.deepEqual(buildAirframe(T,new T.Group(),r.paths),[]);
  for(const kind of ['shaft','sweep','blade','optic'])assert.deepEqual(part(r,kind),part({paths:base},kind));
 }
 assert.notDeepEqual(coords(part(original,'hull')),coords(part(long,'hull')));
 assert.deepEqual(part(long,'hull'),part(both,'hull'));
 for(const kind of ['arm','opening']){
  assert(part(both,kind).length);
  assert.notDeepEqual(coords(part(original,kind)),coords(part(bent,kind)));
  assert.deepEqual(part(bent,kind),part(both,kind));
  assert(part(both,kind).every(p=>p.inspirationKeys.includes('sweep')&&!p.inspirationKeys.includes('length')));
 }
 assert(part(both,'hull').every(p=>p.inspirationKeys.includes('length')&&!p.inspirationKeys.includes('sweep')));
 const restored=comparison(both.paths).at(0),neutral=prepareLanguagePaths(study.baseline);
 assert.equal(restored.length,neutral.length);
 restored.forEach((p,i)=>p.pts.forEach((q,j)=>assert(Math.hypot(q.x-neutral[i].pts[j].x,q.y-neutral[i].pts[j].y)<1e-6)));
});
test('Forward and rearward sweep move in opposite directions with the same mounts',()=>{
 const base=prepareLanguagePaths(study.baseline);
 const run=traits=>airframeLanguagePreview(base,{style:style(traits),strength:100,form:'multirotor',inspect:inspectGenerated});
 for(const sign of [-1,1]){
  const r=run([{...sweep,profile:{edgeSweep:sign}},{...length,profile:{elongation:sign}}]);
  assert(r.ok&&!r.studyReason);
  for(const p of r.paths){
   const before=base.find(q=>q.id===p.id);
   if(p.lab.kind==='arm'){
    assert((p.pts[1].y-before.pts[1].y)*sign>5);
    for(const j of [0,2,3,4,5,7,8])assert.deepEqual(p.pts[j],before.pts[j]);
   }
   if(p.lab.kind==='hull'){
    assert((before.pts[0].y-p.pts[0].y)*sign>5);
    for(let j=1;j<10;j++)assert(p.pts[j].y>p.pts[j-1].y);
   }
  }
 }
});
