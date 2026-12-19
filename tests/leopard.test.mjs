import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../assets/vendor/three.module.min.js';
import {groupComponents} from '../lab/component-paths.mjs';
import {buildAirframe as labBuild} from '../lab/model.mjs';
import * as detail from '../lab/component-detail.mjs';
import {softwarePreview} from '../lab/software-preview.mjs';
import {applySurfaceStudy,surfaceKind,hasSurfaceEvidence} from '../lab/surface-study.mjs';
import {airframeLanguagePreview,chooseFormLanguage} from '../lab/airframe-language.mjs';
import {sampleConceptPath,pusherConflicts,inspectConcept} from '../lab/physical-plausibility.mjs';
import {comparison} from '../lab/comparison.mjs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const block=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
let uid=0;
const deps={THREE,labBuild,groupComponents,id:()=>++uid,applySurfaceStudy,...detail};
const {droneScaffold,buildStudioParts}=new Function(...Object.keys(deps),
 block('function droneScaffold(type)','function canAcceptPreview')+block('const palette={graphite:', 'function buildScene(')+
 'return {droneScaffold,buildStudioParts}')( ...Object.values(deps));
const style=chooseFormLanguage(null,[{quality:'Elongated arched body volume',description:'muscular torso profile tapering toward both ends'}],new Map(),()=> 'torso');
const base=droneScaffold('swept');
test('The original twin pods conflict, and moved pods are rejected',()=>{
 const pod=base.at(-1);
 const legacy=[...base.slice(0,-1),...[426,474].map(x=>({...pod,id:x,pts:[{x:x-12,y:420},{x:x+12,y:478}]}))];
 assert(pusherConflicts(legacy).includes(426));
 assert(!inspectConcept(legacy,'swept').ok);
 const moved=structuredClone(base);moved.at(-1).pts.forEach(q=>q.y-=80);
 assert(inspectConcept(moved,'swept').pusherCollision);
});
test('Leopard sketch, pusher fitting and visible broken-ring surface',()=>{
 const T=THREE,kind=surfaceKind({quality:'Disruptive rosette patterning',translation:'Two-tone disruptive livery'},{operation:'twoTone'});
 assert.equal(kind,'rosettes');
 for(const strength of [0,35,65,100]){
  const result=airframeLanguagePreview(base,{form:'swept',style,strength});
  assert(result.ok,result.errors.join('; '));
  const paths=structuredClone(result.paths);
  assert.equal(paths.filter(p=>p.partType==='pusher').length,1);
  assert.deepEqual(comparison(paths).at(0).at(-1).pts,base.at(-1).pts);
  const spec={kind,strength:strength/100,keys:['pattern']};
  for(const p of paths)if(['body','shell'].includes(p.surfaceRole))p.finishAdaptations=[spec];
  const g=new T.Group(),samples=paths.map(p=>sampleConceptPath(p).map(([x,y])=>[x-450,350-y]));
  buildStudioParts(g,paths,samples,[],[]);
  const skin=g.children.filter(m=>/^sculpted_(body|shell)$/.test(m.name));
  assert.equal(skin.length,3);
  assert(skin.every(m=>hasSurfaceEvidence(m,spec)===!!strength));
  const blades=g.children.filter(m=>m.name==='component_pusher').slice(-9);
  assert.equal(blades.length,9);
  const aft=Math.min(...skin.map(m=>new T.Box3().setFromObject(m).min.y));
  assert(blades.every(m=>new T.Box3().setFromObject(m).max.y<aft-3));
  if(strength!==100)continue;
  let pixels;
  const renderer=softwarePreview(T,{getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:i=>pixels=i.data})},false);
  renderer.setSize(840,672);
  const scene=new T.Scene();scene.background=new T.Color(0x192529);scene.add(g);
  g.children.forEach(m=>m.visible=detail.visiblePart(m,true));
  const cam=new T.OrthographicCamera(-365,365,292,-292,1,3000);cam.up.set(0,0,1);cam.position.set(300,-540,900);cam.lookAt(0,0,0);
  const light=new T.DirectionalLight(0xffffff,2);light.position.set(-200,-120,180);scene.add(light);
  renderer.render(scene,cam);
  let ochre=0,dark=0;
  for(let i=0;i<pixels.length;i+=4){
   if(pixels[i]>130&&pixels[i]>pixels[i+2]*1.6)ochre++;
   if(pixels[i]<65&&pixels[i]>pixels[i+2]*1.3)dark++;
  }
  assert(ochre>5000&&dark>1000);
 }
});

import {designParts,fittings} from '../lab/part-design.mjs';
import {structuralPreview,inspectGenerated} from '../lab/parametric-adaptation.mjs';
import {prepareLanguagePaths} from '../lab/airframe-language.mjs';
const options={prop:true,mount:true,gear:true,fin:true};
function assembly(paths){
 const g=new THREE.Group(),samples=paths.map(p=>sampleConceptPath(p).map(([x,y])=>[x-450,350-y]));
 buildStudioParts(g,paths,samples,[],[]);
 for(const m of g.children)assert(m.geometry.attributes.position.array.every(Number.isFinite),m.name);
 return g;
}
test('Fixed wing hardware follows the outline and can be switched independently',()=>{
 const draft=airframeLanguagePreview(base,{form:'swept',style,strength:100});
 const design=opts=>designParts(draft,style,1,opts,'swept',inspectGenerated).paths;
 const all=design(options),g=assembly(all);
 assert.equal(g.children.filter(m=>m.name==='component_stabiliser').length,2);
 assert.equal(g.children.filter(m=>m.name==='component_skid').length,6);
 assert.equal(fittings(all).filter(f=>f.kind==='mount').length,1);
 assert.deepEqual(fittings(design({...options,gear:false})),fittings(all).filter(f=>f.kind!=='skid'));
 assert.equal(fittings(comparison(all).at(0)).length,0);
 const blades=g=>g.children.filter(m=>m.name==='component_pusher').slice(-9).map(m=>m.geometry.attributes.position.array);
 assert.notDeepEqual(blades(g),blades(assembly(design({...options,prop:false}))));
 assert.deepEqual(all.map(p=>p.pts),draft.paths.map(p=>p.pts));
});
for(const feature of ['Wing vein lattice','Tapered beak','Hexagonal cells','Coiled shell'])test('Independent multirotor hardware – '+feature,()=>{
 const style=chooseFormLanguage(null,[{feature}],new Map(),v=>v.feature);
 const form='multirotor',preview=structuralPreview(style,()=>++uid);
 const draft=airframeLanguagePreview(prepareLanguagePaths(preview.at(100).paths),{style,form,strength:100,inspect:inspectGenerated});
 const all=designParts(draft,style,1,options,form,inspectGenerated).paths;
 assert(inspectGenerated(all,form).ok);
 const parts=(paths,kind)=>paths.filter(p=>p.lab?.kind===kind).map(p=>p.pts);
 for(const k of ['shaft','sweep','arm','hull'])assert.deepEqual(parts(all,k),parts(draft.paths,k));
 assert.notDeepEqual(parts(all,'blade'),parts(draft.paths,'blade'));
 assert.equal(fittings(all).filter(f=>f.kind==='mount').length,4);
 assert.equal(fittings(all).filter(f=>f.kind==='skid').length,2);
 assert.equal(fittings(all).filter(f=>f.kind==='stabiliser').length,0);
 const g=assembly(all);
 assert.equal(g.children.filter(m=>m.name==='component_skid').length,6);
});
test('Mixed profiles stay local to the selected parts',()=>{
 const form='swept';
 const draft=airframeLanguagePreview(base,{style:{...style,byPart:{wings:'swept'},exclude:['fuselage']},form});
 assert(draft.ok);
 assert.deepEqual(draft.paths.slice(0,4),base.slice(0,4));
 assert.equal(draft.paths[7].morphology.kind,'swept');
 const selected={prop:'slender',mount:'faceted',gear:'rounded',fin:'broad'};
 const mix=o=>designParts(draft,style,1,o,form,inspectGenerated).paths;
 const all=mix(selected),alternate=mix({...selected,mount:'segmented'});
 assert.equal(all.at(-1).partDesign.family,'slender');
 assert.equal(all[7].partDesign.family,'broad');
 assert.equal(all[0].partDesign.family,'rounded');
 assert.equal(fittings(all).find(f=>f.kind==='mount').q.length,12);
 assert.equal(fittings(alternate).find(f=>f.kind==='mount').q.length,16);
 assert.deepEqual(fittings(all).filter(f=>f.kind!=='mount'),fittings(alternate).filter(f=>f.kind!=='mount'));
});
