import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../assets/vendor/three.module.min.js';
import {buildAirframe} from '../lab/model.mjs';
import {comparison} from '../lab/comparison.mjs';
import {structuralPreview,inspectGenerated} from '../lab/parametric-adaptation.mjs';
import {chooseFormLanguage,prepareLanguagePaths,airframeLanguagePreview,structuralCue} from '../lab/airframe-language.mjs';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const validate=new Function(html.slice(html.indexOf('const projectPlain='),html.indexOf('function projectPairs('))+';return projectGeometry')();
const examples=['Wing vein lattice','Tapered beak','Hexagonal cells','Coiled shell'];
const styleFor=feature=>chooseFormLanguage(null,[{feature}],new Map(),v=>v.feature);
function mesh(paths){
 const group=new T.Group();
 assert.deepEqual(buildAirframe(T,group,paths),[]);
 const vertices=group.children.filter(m=>m.name==='bio_hull'||m.name==='bio_arm').flatMap(m=>Array.from(m.geometry.attributes.position.array));
 assert(vertices.length&&vertices.every(Number.isFinite));
 return vertices;
}
test('Only observed structures qualify for a structural study',()=>{
 for(const feature of ['Printed honeycomb','Microscopic wing vein','blue pigment','colour only']){
  assert.equal(structuralCue({source:'Dragonfly',feature}),'');
 }
 assert.equal(structuralCue({feature:'Coiled shell',relevance:{classification:'unsuitable'}}),'');
});
for(const strength of [35,65,100])test('Four references on identical motor stations at '+strength+'%',()=>{
 let initial;
 const hulls=[],models=[];
 for(const feature of examples){
  let n=0;
  const style=styleFor(feature),preview=structuralPreview(style,()=>++n);
  const baseline=prepareLanguagePaths(preview.baseline);
  initial??=baseline;
  assert.deepEqual(baseline,initial);
  const raw=preview.at(strength);
  const result=airframeLanguagePreview(prepareLanguagePaths(raw.paths),{style,form:'multirotor',strength,inspect:inspectGenerated});
  assert(result.ok&&!result.studyReason);
  const paths=validate(JSON.parse(JSON.stringify(result.paths)));
  const propulsion=list=>list.filter(p=>['blade','shaft','sweep'].includes(p.lab.kind));
  assert.deepEqual(propulsion(paths),propulsion(initial));
  const hull=paths.find(p=>p.lab.kind==='hull');
  assert(hull.inspirationKeys.includes(feature));
  assert(paths.filter(p=>p.lab.kind==='arm').every(p=>p.inspirationKeys.includes(feature)));
  if(style.cue==='venation'||style.cue==='comb')assert(paths.some(p=>p.lab.kind==='opening'));
  const model=mesh(paths);
  for(const previous of hulls)assert(hull.pts.some((q,i)=>Math.hypot(q.x-previous[i].x,q.y-previous[i].y)>7));
  for(const previous of models)assert.notDeepEqual(model,previous);
  hulls.push(structuredClone(hull.pts));models.push(model);
  const restored=comparison(paths).at(0);
  assert.equal(restored.length,initial.length);
  restored.forEach((p,i)=>p.pts.forEach((q,j)=>assert(Math.hypot(q.x-initial[i].pts[j].x,q.y-initial[i].pts[j].y)<1e-6)));
  hull.pts[2].x+=2;
  assert(inspectGenerated(paths,'multirotor').ok);
  assert.notDeepEqual(mesh(paths),model);
 }
});
