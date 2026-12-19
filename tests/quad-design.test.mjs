import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../assets/vendor/three.module.min.js';
import * as detail from '../lab/component-detail.mjs';
import {groupComponents} from '../lab/component-paths.mjs';
import {buildAirframe as labBuild} from '../lab/model.mjs';
import {applySurfaceStudy} from '../lab/surface-study.mjs';
import {sampleConceptPath} from '../lab/physical-plausibility.mjs';
import {analyse} from '../lab/design-checks.mjs';
import {inspectGenerated,structuralPreview} from '../lab/parametric-adaptation.mjs';
import {wedgePreview,wedgeTrait} from '../lab/wedge-study.mjs';
import {unlinkedReference} from '../lab/studio-review.mjs';
import {comparison} from '../lab/comparison.mjs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const block=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
let uid=0;
const deps={THREE,labBuild,groupComponents,id:()=>++uid,applySurfaceStudy,...detail};
const {droneScaffold,buildStudioParts}=new Function(...Object.keys(deps),
 block('function droneScaffold(type)','function canAcceptPreview')+block('const palette={graphite:', 'function buildScene(')+
 'return {droneScaffold,buildStudioParts}')( ...Object.values(deps));
import {quadPreview} from '../lab/quad-design.mjs';
import {composeLanguage} from '../lab/airframe-language.mjs';
import {validDesign} from '../lab/part-design.mjs';
import {trim} from '../lab/quad-checks.mjs';
const validate=new Function('validDesign',block('const projectPlain=','function projectPairs(')+'return projectGeometry')(validDesign);
const examples=['long beak','wing veins','hexagonal cells','hollow stem','serrated feathers','impact attenuation','carapace','acoustic wedges'];
function design(features,settings={}){
 const traits=features.map(feature=>({feature,quality:feature})),key=v=>v.feature;
 const style=composeLanguage(null,traits,new Map(),key,()=>({}));
 const options=Object.fromEntries(['frame arms','prop','mount','gear','fuselage'].map(k=>[k,style?.family||'']));
 return quadPreview({traits,key,id:deps.id,settings,controls:{options,style:()=>style}});
}
function mesh(paths){
 const g=new THREE.Group(),samples=paths.map(p=>sampleConceptPath(p).map(([x,y])=>[x-450,350-y]));
 buildStudioParts(g,paths,samples,[],[]);
 return g;
}
for(const feature of examples)test('Editable X quad / '+feature,()=>{
 const p=design([feature]);
 for(const level of [0,65,100]){
  const r=p.at(level);
  assert.ok(r.ok,JSON.stringify(r.errors));
  const paths=validate(JSON.parse(JSON.stringify(r.paths)));
  assert.equal(paths.filter(q=>q.lab?.kind==='shaft').length,4);
  if(level)assert(paths.some(q=>q.inspirationKeys?.includes(feature)));
  const g=mesh(paths);
  assert(g.children.length>10);
  assert(g.children.every(m=>m.geometry.attributes.position.array.every(Number.isFinite)));
 }
});
test('Packing, manufacturing, trim and disconnected edits',()=>{
 const p=design([],{width:240,spacing:220,diameter:10,guard:true});
 assert.equal(p.params.corrections.length,2);
 assert(p.at(100).ok);
 assert(!design([],{batteryHeight:35}).at(100).ok);
 assert(!design(['hexagonal cells'],{minimumWeb:6}).at(100).ok);
 assert(trim(p.params.motors,{mass:1000,x:0,y:0,thrust:3}).reserve>0);
 assert(trim(p.params.motors,{mass:1000,x:200,y:0,thrust:3}).reserve<0);
 const paths=p.at(100).paths;
 paths.find(q=>q.lab?.kind==='arm').pts.forEach(pt=>pt.x+=120);
 assert(!inspectGenerated(paths,'multirotor').ok);
});
test('Material inputs change the stock and bending checks',()=>{
 const input={mass:1500,thrust:7,x:0,y:0,density:1.2,modulus:5,allowable:50};
 const screen=(f,values=input)=>inspectGenerated(design(f).at(100).paths,'multirotor',values);
 const tube=screen(['hollow stem']),solid=screen([]);
 assert(tube.ok&&solid.ok);
 assert(tube.checks.quad.stock<solid.checks.quad.stock);
 assert(tube.checks.quad.deflection>0);
 assert(!screen([],{...input,allowable:.01}).ok);
 assert(!screen([],{...input,mass:120}).ok);
 assert.equal(screen(['wing veins']).checks.quad.stress,0);
});
test('Combined traits retain distinct operations and hardware at baseline',()=>{
 const r=design([examples[0],examples[1],examples[4],examples[5]]).at(100);
 assert(r.ok,JSON.stringify(r.errors));
 const paths=validate(JSON.parse(JSON.stringify(r.paths)));
 assert.equal(paths.find(p=>p.skeleton).designRationale.length,4);
 assert.equal(mesh(paths).children.filter(m=>m.name==='bio_brace').length,2);
 const base=comparison(paths).at(0);
 assert(!base.some(p=>p.lab?.kind==='brace'));
 assert(inspectGenerated(base,'multirotor').ok);
});
test('Structured AI operation can drive geometry without a species match',()=>{
 const trait={feature:'cross-linked membrane',designPlan:{target:'frame',operation:'lattice'}};
 const r=quadPreview({traits:[trait],key:v=>v.feature,id:deps.id,settings:{}}).at(100);
 assert(r.ok);
 assert.equal(r.paths.filter(p=>p.lab?.kind==='brace').length,2);
 assert.equal(r.paths.find(p=>p.skeleton).designRationale[0].chain.length,6);
});
