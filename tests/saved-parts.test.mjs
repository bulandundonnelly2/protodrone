import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {quadPreview} from '../lab/quad-design.mjs';
import {partNames,partsStore,capturePart,fitPart} from '../lab/saved-parts.mjs';
import {inspectGenerated} from '../lab/parametric-adaptation.mjs';
import {validDesign,fittings} from '../lab/part-design.mjs';
import {sampleConceptPath} from '../lab/physical-plausibility.mjs';
import * as THREE from '../assets/vendor/three.module.min.js';
import * as detail from '../lab/component-detail.mjs';
import {groupComponents} from '../lab/component-paths.mjs';
import {buildAirframe as labBuild} from '../lab/model.mjs';
import {applySurfaceStudy} from '../lab/surface-study.mjs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const block=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const validate=new Function('validDesign',block('const projectPlain=','function projectPairs(')+'return projectGeometry')(validDesign);
let uid=0;
const id=()=>++uid;
function model(ops,settings={}){
 return quadPreview({traits:ops.map(operation=>({relevance:{operation}})),id,key:t=>t.relevance.operation,settings}).at(100).paths;
}
const deps={THREE,labBuild,groupComponents,id,applySurfaceStudy,...detail};
const build=new Function(...Object.keys(deps),block('function droneScaffold(type)','function canAcceptPreview')+block('const palette={graphite:', 'function buildScene(')+'return buildStudioParts')(...Object.values(deps));
const save=(source,k)=>capturePart(source,k,'Sample');
test('Browser library restores independent copies, rejects duplicates and removes only the selected part',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const source=model(['edge','impact']);
 const a=save(source,'prop'),b=save(source,'gear');
 partsStore(storage).save(a);partsStore(storage).save(b);
 assert.throws(()=>partsStore(storage).save(a),/different name/);
 const reloaded=partsStore(storage);
 assert.deepEqual(reloaded.read(),[b,a]);
 reloaded.remove(a);assert.deepEqual(partsStore(storage).read(),[b]);
});
for(const architecture of ['X','H'])test(architecture+' accepts six saved families, preserves mounts and rebuilds actual solids',()=>{
 const from=model(['veins','edge','impact','nose','cell'],{architecture,ambition:3});
 let dest=model([],{architecture});
 const anchors=structuredClone(dest.find(p=>p.skeleton).skeleton);
 for(const k of Object.keys(partNames)){
  const original=JSON.stringify(dest),saved=save(from,k);
  const next=fitPart(dest,JSON.parse(JSON.stringify(saved)),id,validate);
  assert.equal(JSON.stringify(dest),original);
  dest=next.paths;assert(next.ids.length>0);
  const checked=inspectGenerated(dest,'multirotor');
  assert(checked.ok,k+' '+checked.errors.join(' '));
  assert.deepEqual(dest.find(p=>p.skeleton).skeleton,anchors);
  assert.equal(new Set(dest.map(p=>p.id)).size,dest.length);
 }
 const restored=validate(JSON.parse(JSON.stringify(dest)));
 assert.equal(fittings(restored).filter(f=>f.profiles).length,2);
 assert.equal(restored.filter(p=>p.lab?.trait==='owl').length,8);
 assert(!restored.some(p=>p.inspirationKeys?.length));
 const g=new THREE.Group();
 build(g,restored,restored.map(p=>sampleConceptPath(p).map(([x,y])=>[x-450,350-y])),[],[]);
 assert(g.children.some(m=>m.name==='component_skid'));
 for(const m of g.children)assert(m.geometry.attributes.position.array.every(Number.isFinite));
});
test('Swaps respect frame topology and diameter. Blades relocate to new motor positions',()=>{
 const source=model(['edge','tube']);
 const props=save(source,'prop'),arms=save(source,'arms');
 assert.throws(()=>fitPart(model([],{architecture:'H'}),arms,id,validate),/frame/);
 assert.throws(()=>fitPart(model([],{width:410}),arms,id,validate),/spacing/);
 assert.throws(()=>fitPart(model([],{diameter:10}),props,id,validate),/inch/);
 const other=model([],{architecture:'H',width:405});
 const result=fitPart(other,props,id,validate);
 const checked=inspectGenerated(result.paths,'multirotor');
 assert(checked.ok,checked.errors.join(' '));
});
test('Transfer retains blade handedness relative to each motor across layouts',()=>{
 const source=model(['edge'],{architecture:'X'}),target=model([],{architecture:'H'});
 const dest=fitPart(target,save(source,'prop'),id,validate).paths;
 function winding(paths){
  return paths.filter(p=>p.lab?.kind==='blade').map(p=>{
   const [a,b,c]=p.pts;
   const motor=paths.find(q=>q.lab?.kind==='shaft'&&q.lab.assembly===p.lab.assembly);
   return motor.lab.spin*Math.sign((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x));
  });
 }
 assert.deepEqual(winding(source),winding(dest));
});

import {familyOf} from '../lab/saved-parts.mjs';
test('Saved parts dialog saves, reopens on a blank sketch, previews and commits once',()=>{
 const fields={},storage=new Map(),noop=()=>{};
 function node(tag,textContent){
  return {tag,textContent,options:[],children:[],dataset:{},value:'',classList:{contains:()=>true},
   add(o){this.options.push(o);this.value||=o.value},
   replaceChildren(){this.options=[];this.children=[];this.value=''},
   append(...items){this.children.push(...items)},setAttribute:noop,showModal:noop,close:noop};
 }
 const $=key=>fields[key]??=node('div');
 const context={$,node,Option:class{constructor(label,value){this.value=value}},window:{localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}},
  capturePart,fitPart,familyOf,partsStore,partNames,projectGeometry:validate,inspectGenerated,quadPreview,
  quadSettings:()=>({}),lensId:()=>'',hoverInput:()=>({}),shape:()=>node('path'),sourceModel:model(['veins']),workspace:node('div'),
  setTool:noop,setComponentLibrary:noop,setDrawingSettings:noop};
 const app=new Function(...Object.keys(context),`
 let uid=5000,proposed=[],paths=sourceModel,selected=null,drawing=null,drag=null,partMode=null,componentContextDismissed=null;
 let projectBusy=false,generationRun=null,creativeStage=1,wireReady=false,sculptReady=false,suggestion=null,commits=0;
 function commit(){commits++}
 ${block('function initSavedParts(){','initSavedParts();')}
 initSavedParts();
 return {reset(){paths=[]},state(){return {commits,paths}}};
 `)(...Object.values(context));
 $('openParts').onclick();
 $('storePart').onsubmit({preventDefault:noop});
 assert.equal(storage.size,1);
 app.reset();$('openParts').onclick();
 assert.equal($('insertSaved').disabled,false,$('fitNote').textContent);
 assert.equal(app.state().paths.length,0);
 $('insertSaved').onclick();
 assert.equal(app.state().commits,1);
 assert.equal(app.state().paths.filter(p=>p.lab.kind==='arm'&&p.lab.section==='veins').length,4);
});
