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
test('Ten reference mechanisms, four ambition settings, one motor layout',()=>{
 const profiles=new Set();
 for(const feature of [...examples.slice(0,7),'fluted shell','tubercles','parallel veins']){
  for(const ambition of [1,2,3,4]){
   const p=design([feature],{ambition});
   const axes=paths=>paths.filter(p=>p.lab?.kind==='shaft').map(p=>p.pts);
   for(const strength of [0,65,100]){
    const r=p.at(strength);
    assert(r.ok,feature+' '+ambition+' '+JSON.stringify(r.errors));
    const paths=validate(JSON.parse(JSON.stringify(r.paths)));
    assert.deepEqual(axes(paths),axes(p.baseline));
    const rows=paths.find(p=>p.skeleton).designRationale;
    if(!strength){assert.equal(rows.length,0);continue}
    assert(rows.length>0&&rows.every(v=>v.chain.length===8&&v.chain.every(Boolean)),feature);
    assert.equal(rows.some(v=>v.secondary),ambition>1);
    if(ambition===4&&strength===100){
     const g=mesh(paths);
     profiles.add(JSON.stringify(paths.filter(p=>p.lab?.kind==='arm').map(p=>p.pts)));
     assert(g.children.every(m=>m.geometry.attributes.position.array.every(Number.isFinite)));
     if(paths.some(p=>p.lab?.kind==='stiffener'))assert(g.children.some(m=>m.name==='bio_stiffener'));
     for(const amount of [0,50])assert(inspectGenerated(comparison(paths).at(amount),'multirotor').ok,feature+' baseline '+amount);
    }
   }
  }
 }
 assert.equal(profiles.size,10);
});
test('Cover support and reserved space are still required at full ambition',()=>{
 const paths=design(['wing veins'],{ambition:4}).at(100).paths;
 paths.find(p=>p.lab?.kind==='stiffener').pts.forEach(p=>p.x+=55);
 assert(!inspectGenerated(paths,'multirotor').ok);
 assert(!design(['long beak'],{ambition:4,batteryHeight:35}).at(100).ok);
});

import {assessTraits} from '../lab/functional-adaptation.mjs';
import {pathIds} from '../lab/comparison.mjs';
test('Bamboo analysis, accepted project and Lab solid links',()=>{
 const lensId=new Function(html.split('\n').find(l=>l.startsWith('const lensId='))+'return lensId')();
 const pick=new Function('referenceTopic','translations','fixedMode',block('function suggestedPrinciple(','function updateSketchGuide(')+'return suggestedPrinciple')('Bamboo',translations,()=>false);
 for(const data of [[],[{quality:'Lightweight design',feature:'Nodal reinforcement'}],[{quality:'Surface finish',feature:'Green colour'}]]){
  const choices=assessTraits(data,'Bamboo');
  const selected={...choices[pick(choices,'')],source:'Bamboo',referenceId:'photo-1'};
  assert.equal(selected.relevance.operation,'tube');
  for(const ambition of [1,2,3,4]){
   const preview=quadPreview({traits:[selected],key:lensId,id:deps.id,settings:{ambition}});
   const r=preview.at(65);
   assert(r.ok,JSON.stringify(r.errors));
   const {paths,trait}=JSON.parse(JSON.stringify({paths:r.paths,trait:selected}));
   validate(paths);
   const aiPathIds=paths.filter(p=>p.inspirationKeys?.includes(lensId(trait))).map(p=>p.id);
   const ids=pathIds({aiPathIds,manualPathIds:[]});
   const arms=paths.filter(p=>p.lab?.section==='tube');
   assert.equal(arms.length,4);
   const g=mesh(paths);
   for(const p of arms){
    assert(ids.has(p.id));
    assert.equal(g.children.filter(m=>m.name==='bio_arm'&&m.userData.sourceIds.includes(p.id)).length,5);
   }
   assert(!comparison(paths).at(0).some(p=>p.lab?.section==='tube'));
  }
 }
 const unrelated=assessTraits([{feature:'Green colour',quality:'Colour'}],'Bamboo');
 assert(!unrelated.find(t=>t.feature==='Green colour').relevance.operation);
});

import analyseUpload from '../api/analyse.js';
import {translations} from '../lab/quad-design.mjs';
import {operations} from '../lab/reference-map.mjs';

test('Uploaded reference API to model with unfamiliar subjects and no name-based matching',async t=>{
 const saved=process.env.GEMINI_API_KEY;
 process.env.GEMINI_API_KEY='fixture';
 t.after(()=>{if(saved===undefined)delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=saved});
 let fixture;
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  const body=JSON.parse(options.body);
  const schema=body.generationConfig.responseSchema.properties.qualities.items.properties.relevance;
  assert.deepEqual(schema.properties.operation.enum,Object.keys(operations));
  assert(body.contents[0].parts.some(p=>p.inline_data?.mime_type==='image/png'));
  return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify(fixture)}]}}]})};
 });
 const lensId=new Function(html.split('\n').find(l=>l.startsWith('const lensId='))+'return lensId')();
 const pick=new Function('referenceTopic','translations','fixedMode',block('function suggestedPrinciple(','function updateSketchGuide(')+'return suggestedPrinciple')('IMG_42.png',translations,()=>false);
 for(const [name,feature,operation] of [
  ['Stag antler','Diameter decreases from pedicle to tine','graded'],
  ['Mangrove','Prop roots curve away from the trunk','arch'],
  ['Palm frond','Longitudinal strands linked across the blade','ladder'],
  ['Sea fan','Anastomosing skeleton','veins'],
  ['Horsetail','Jointed central cavity','tube'],
  ['Diatom','Polygonal pores in a silica wall','cell']
 ]){
  const row={quality:'Structural strength',feature,relevance:{classification:'exploratory',mode:'internal',mechanism:'Distribute loads through the observed structure',application:'Study the frame under bending',validation:'Compare deflection under matched loading',compatible:['multirotor'],operation,curvature:.7,breadth:.4,repetition:.8}};
  fixture={subjectEnglish:name,qualities:[{...row,feature:'Other characteristic',relevance:{...row.relevance,operation:'research'}},row]};
  const result=await analyseUpload({method:'POST',headers:{},body:{topic:'IMG_42.png',mode:'qualities',image:'data:image/png;base64,AAAA'}},{setHeader(){},json:x=>x});
  const list=assessTraits(result.qualities,'IMG_42.png');
  assert.equal(pick(list,''),1);
  const q={...list[1],referenceId:'upload',source:'IMG_42.png'};
  assert.equal(q.relevance.operation,operation);
  for(const ambition of [1,2,3,4]){
   const preview=quadPreview({traits:[q],key:lensId,id:deps.id,settings:{ambition}});
   const r=preview.at(90);
   assert(r.ok,name+JSON.stringify(r.errors));
   const paths=validate(JSON.parse(JSON.stringify(r.paths)));
   const arms=paths.filter(p=>p.lab?.kind==='arm');
   assert.equal(arms.length,4);
   assert(arms.every(p=>p.lab.section===operation&&p.inspirationKeys.includes(lensId(q))));
   assert(paths.find(p=>p.skeleton).designRationale.some(v=>v.chain[0]===feature));
   assert(mesh(paths).children.some(m=>m.name==='bio_arm'&&m.userData.sourceIds.includes(arms[0].id)));
  }
 }
});
test('Mapped inputs vary the actual mesh and reject unsuitable operations',()=>{
 const run=(operation,profile={})=>quadPreview({traits:[{feature:'Observed member',relevance:{operation,...profile}}],key:q=>q.feature,id:deps.id,settings:{ambition:4}}).at(100);
 const fine=run('ladder',{repetition:4}),sparse=run('ladder',{repetition:-3});
 assert.equal(fine.paths.length-sparse.paths.length,16);
 assert.notDeepEqual(run('arch',{curvature:-1}).paths[0].pts,run('arch',{curvature:1}).paths[0].pts);
 for(const raw of [{operation:'unknown'},{operation:'research'},{operation:'tube',classification:'unsuitable'},{operation:'veins',compatible:['swept']}]){
  assert.equal(translations([{feature:'wing veins',relevance:raw}],q=>q.feature).size,0);
 }
});

test('An unmodelled upload cannot be accepted as an adaptation, but frame-only stays available',()=>{
 const accept=new Function('projectGeometry','inspectGenerated','hoverInput',block('function canAcceptPreview(','const hoverFields=')+'return canAcceptPreview')(validate,inspectGenerated,()=>({}));
 const result=design([],{ambition:2}).at(100);
 const v={creative:true,physics:result,form:'multirotor'};
 assert.equal(accept(v,result.paths,'adapted'),false);
 assert.equal(accept({...v,frameOnly:true},result.paths,'adapted'),true);
 assert.equal(accept({...v,frameOnly:true},result.paths,'baseline'),false);
});
test('Bounded observation extremes keep default equipment and rotor checks intact',()=>{
 for(const operation of Object.keys(operations).filter(o=>o!=='research')){
  for(const curvature of [-1,1])for(const breadth of [-1,1])for(const repetition of [0,1])for(const ambition of [2,4]){
   const r=quadPreview({traits:[{feature:'observed shape',relevance:{operation,curvature,breadth,repetition}}],key:q=>q.feature,id:deps.id,settings:{ambition}}).at(100);
   assert(r.ok,operation+' '+JSON.stringify(r.errors));
   assert(r.difference.meaningful,operation);
  }
 }
});

import {frames,renderFrame} from '../lab/quad-options.mjs';
test('Compare frames retains the rig, editable geometry and reference across a project round trip',()=>{
 for(const feature of examples){
  const models=frames.map(([variant])=>design([feature],{ambition:4,variant}));
  const arms=r=>r.paths.filter(p=>p.lab?.kind==='arm').map(p=>p.pts);
  const baseline=arms(models[1].at(0));
  const volumes=models.map((model,i)=>{
   assert(model.compareFrames);
   assert.deepEqual(arms(model.at(0)),baseline);
   for(const strength of [50,100]){
    const r=model.at(strength);
    assert(r.ok,feature+' '+model.params.variant+' '+r.errors.join(' '));
    const paths=validate(JSON.parse(JSON.stringify(r.paths)));
    const rig=paths.find(p=>p.skeleton).skeleton;
    assert.deepEqual(rig.motors,models[1].params.motors);
    assert.deepEqual(rig.bays,models[1].params.bays);
    assert.equal(rig.variant,frames[i][0]);
    assert(paths.some(p=>p.inspirationKeys?.includes(feature)));
    assert.equal(paths.filter(p=>p.lab?.kind==='brace').length,i===2||i===1&&feature==='wing veins'?2:0);
    const group=new THREE.Group();
    const result=buildStudioParts(group,paths,paths.map(p=>sampleConceptPath(p).map(([x,y])=>[x-450,350-y])),[],[]);
    assert.equal(result.skippedOpenings.length,0);
    if(strength===100&&feature==='wing veins'){
     let pixels;
     const canvas={getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:image=>pixels=image.data})};
     renderFrame(THREE,canvas,group,rig);
     const rgba=new Uint32Array(pixels.buffer);assert(rgba.some(pixel=>pixel!==rgba[0]));
    }
   }
   return model.at(100).checks.quad.volume;
  });
  assert(volumes[0]<volumes[1]&&volumes[1]<volumes[2],feature);
 }
});
test('Comparison respects unsupported traits, limited ambition and manufacturing limits',()=>{
 assert(!design([],{ambition:4}).compareFrames);
 assert(!design(['wing veins'],{ambition:1}).compareFrames);
 for(const [variant] of frames)assert(!design(['hollow stem'],{ambition:4,variant,minimumWeb:5}).at(100).ok);
});

test('Whole-aircraft alternatives change measured parts and respect the selected mechanism',()=>{
 for(const feature of ['wing veins','hollow stem','long beak']){
  const [small,wide]=['direct','braced'].map(variant=>design([feature],{ambition:2,variant}).at(100));
  for(const r of [small,wide]){
   assert(r.ok,r.errors.join(' '));
   assert.deepEqual(new Set(r.paths.flatMap(p=>p.studyRole||[])),new Set(['hull','deck','arms','gear','mount','prop']));
  }
  for(const key of ['shellLength','bladeArea','coverArea','mountArea','stance'])
   assert(small.checks.quad[key]<wide.checks.quad[key],feature+' '+key);
 }
 for(const variant of ['direct','braced']){
  const r=design(['serrated feathers','impact attenuation'],{ambition:2,variant}).at(100);
  assert(r.ok);
  assert(r.paths.filter(p=>p.lab?.kind==='blade').every(p=>p.lab.edgeCount===205&&!p.partDesign?.prop));
  assert(r.paths.some(p=>p.flexure===1));
 }
});
test('Skid support and opposing blade outlines are checked after edits',()=>{
 const {paths}=design(['hollow stem'],{ambition:2,variant:'direct'}).at(100);
 const check=input=>inspectGenerated(paths,'multirotor',input);
 assert.equal(check({}).checks.quad.supportMargin,null);
 assert(check({x:0,y:0}).checks.quad.supportMargin>0);
 assert(check({x:70,y:0}).errors.some(e=>e.includes('skid support')));
 paths.find(p=>p.lab?.kind==='blade').pts[6].x+=1;
 assert(check({}).errors.some(e=>e.includes('opposing blade')));
});

test('An oversized pack opens as a draft with only the casing and battery red until corrected',()=>{
 const r=design(['hollow stem'],{ambition:2,batteryHeight:35}).at(100);
 const v={creative:true,physics:r,form:'multirotor'};
 const accept=new Function('projectGeometry','inspectGenerated','hoverInput',block('function canAcceptPreview(','const hoverFields=')+'return canAcceptPreview')(validate,inspectGenerated,()=>({}));
 const gate=new Function(block('function canInspectConcept','function syncProcess()')+'return canInspectConcept')();
 assert(!accept(v,r.paths,'adapted'));
 assert(!accept(v,r.paths,'baseline',true));
 assert(accept(v,r.paths,'adapted',true));
 assert(!accept(v,[...r.paths,r.paths[0]],'adapted',true));
 assert(!gate(r));
 const el=(tag,attrs)=>({tag,...attrs,setAttribute(k,x){this[k]=x}});
 const draw=new Function('el','shape',block('function drawWarnings(','const batteryKeys=')+'return drawWarnings')(el,p=>el('path',{id:p.id}));
 const layer={append(item){this.items.push(item)},replaceChildren(){this.items=[]}};
 draw(layer,r.paths,r);
 const hull=r.paths.find(p=>p.skeleton);
 assert.deepEqual(layer.items.map(m=>m.tag),['path','rect']);
 assert.equal(layer.items[0].id,hull.id);
 assert.equal(layer.items[1].width,42);
 assert(layer.items.every(m=>m.stroke==='#ff5059'));
 const fields={updateBattery:{},draftBW:{valueAsNumber:42},draftBL:{valueAsNumber:78},draftBH:{valueAsNumber:16},status:{}};
 const inspect=()=>inspectGenerated(r.paths,v.form);
 let commits=0;
 new Function('$','paths','clone','commit','currentPhysics','const creativeStage=2,proposed=[];'+block('const batteryKeys=','function drawPartStudies('))(
  k=>({...fields}[k] && Object.assign(fields[k],{reportValidity:()=>true})),r.paths,structuredClone,()=>commits++,inspect);
 fields.updateBattery.onclick();
 assert.equal(commits,1);
 assert.equal(hull.skeleton.batteryHeight,16);
 assert(gate(inspect()));
 draw(layer,r.paths,inspect());
 assert.equal(layer.items.length,0);
});

import {recommendFrame} from '../lab/quad-design.mjs';
import {readMapping} from '../lab/reference-map.mjs';
test('Frame suggestions use supported AI choices, with objective and local morphology fallbacks',()=>{
 const hint=readMapping({frameChoice:'H',operation:'nose'});
 assert.equal(recommendFrame([{feature:'Taper',relevance:hint}]).architecture,'H');
 assert.equal(recommendFrame([{feature:'wing veins'}]).architecture,'X');
 assert.equal(recommendFrame([{feature:'hollow stem'}]).architecture,'H');
 assert.equal(recommendFrame([],'Structural strength').architecture,'H');
 assert.equal(recommendFrame([{relevance:{operation:'research',frameChoice:'H'}}]).architecture,'X');
 assert.equal(readMapping({frameChoice:'hybrid',operation:'edge'}).frameChoice,undefined);
});
test('H and X preserve motor seats and equipment, H spars and crossmembers stay editable',()=>{
 for(const feature of examples){
  const x=design([feature],{architecture:'X',ambition:4});
  for(const [variant] of frames){
   const h=design([feature],{architecture:'H',ambition:4,variant});
   assert.deepEqual(h.params.bays,x.params.bays);
   h.params.motors.forEach(({x:a,y:b,spin,root},i)=>{
    const seat=x.params.motors[i];
    assert.deepEqual([a,b,spin],[seat.x,seat.y,-seat.spin]);
    assert.deepEqual(root,[a,0]);
   });
   for(const strength of [0,55,100]){
    const r=h.at(strength);
    assert(r.ok,feature+' '+variant+' '+strength+' '+r.errors.join());
    const paths=validate(JSON.parse(JSON.stringify(r.paths)));
    const bridges=paths.filter(p=>p.lab?.kind==='bridge');
    assert.equal(bridges.length,2);
    assert.equal(new Set(bridges.map(p=>p.partGroup)).size,2);
    assert.equal(r.checks.quad.architecture,'H');
    assert(r.checks.bodyGap>=8&&r.checks.rotorGap>=16);
    if(strength===100){
     assert(paths.some(p=>p.inspirationKeys?.includes(feature)));
     const g=mesh(paths);
     for(const b of bridges)assert(g.children.some(m=>m.userData.sourceIds?.includes(b.id)));
     assert(g.children.every(m=>m.geometry.attributes.position.array.every(Number.isFinite)));
    }
   }
  }
 }
});
test('H-frame review catches a severed joint, missing bridge, reversed motor and bad battery',()=>{
 const h=design(['hollow stem'],{architecture:'H',ambition:3,guard:true,diameter:10});
 const {paths}=h.at(100);
 const inspect=ps=>inspectGenerated(ps,'multirotor',{x:0,y:0,mass:1200,thrust:6});
 assert(inspect(paths).ok);
 const bridge=paths.find(p=>p.lab?.kind==='bridge');
 assert(!inspect(paths.filter(p=>p!==bridge)).ok);
 const motor=paths.find(p=>p.lab?.kind==='shaft');
 motor.lab.spin*=-1;
 assert(!inspect(paths).ok);
 motor.lab.spin*=-1;
 bridge.pts.forEach(q=>q.y+=55);
 assert(inspect(paths).checks.failures.some(f=>f.ids.includes(bridge.id)&&f.reason.includes('crossmember')));
 assert(!design([],{architecture:'H',batteryHeight:35}).at(0).ok);
});

import {gearNames} from '../lab/landing.mjs';
test('Landing features drive real supports, sketch contacts and resettable geometry on X and H',()=>{
 const features={feet:'padded toes',extension:'stilt-like legs',hinge:'folding limbs',floats:'buoyant air sacs',pads:'broad soles',skids:'impact attenuation'};
 const draw=new Function('el',block('function drawSupport(','function drawWarnings(')+'return drawSupport')((tag,props)=>({tag,...props}));
 for(const architecture of ['X','H'])for(const [landing,feature] of Object.entries(features)){
  const model=design([feature],{architecture,ambition:4});
  assert.equal(model.at(0).checks.quad.landing,'skids');
  const r=model.at(100);
  assert(r.ok,r.errors.join());
  assert.equal(r.checks.quad.landing,landing);
  const paths=validate(JSON.parse(JSON.stringify(r.paths))),hull=paths.find(p=>p.skeleton);
  assert(hull.inspirationKeys.includes(feature));
  assert(hull.designRationale.some(row=>row.chain[3]==='Landing gear'));
  const supports=landingFittings(paths);
  const marks=[];
  supports.filter(f=>f.kind==='skid').forEach(f=>draw({append:mark=>marks.push(mark)},f));
  assert(marks.some(m=>m.tag===(landing==='floats'?'ellipse':landing==='skids'?'polyline':'circle')));
  const g=mesh(paths),feet=g.children.filter(m=>m.name==='component_skid');
  assert(feet.length>=6);
  const low=ms=>Math.min(...ms.map(m=>new THREE.Box3().setFromObject(m).min.z));
  assert(low(feet)<low(g.children.filter(m=>!feet.includes(m))),landing);
  const base=comparison(paths).at(0).find(p=>p.skeleton);
  assert(!base.partDesign.landing);
 }
});
import {fittings as landingFittings} from '../lab/part-design.mjs';
test('Manual landing selection, immersion upper bound and camera clearance',()=>{
 for(const landing of Object.keys(gearNames)){
  const r=design(['wing veins'],{landing,ambition:4}).at(100);
  assert(r.ok);assert.equal(r.checks.quad.landing,landing);
 }
 const r=design(['buoyant air sacs'],{ambition:2}).at(100);
 assert(r.checks.quad.displacement>0);
 const check=inspectGenerated(r.paths,'multirotor',{mass:r.checks.quad.displacement,x:0,y:0});
 assert.equal(check.checks.quad.supportMargin,null);
 assert(check.errors.some(e=>e.includes('buoyancy reserve')));
 const p=design(['padded toes'],{ambition:2}).at(100).paths;
 p.find(q=>q.lab?.kind==='optic').partScale=3;
 assert(!inspectGenerated(p,'multirotor').ok);
});

import {jointStudy} from '../lab/landing.mjs';
import {modelledTrait} from '../lab/studio-review.mjs';
import {sweepTest} from '../lab/test-lab.mjs';
import {planView as legPlan} from '../lab/studio-report.mjs';
test('articulated reference produces four deployed knees and a matching review after save',()=>{
 for(const architecture of ['X','H'])for(const ambition of [2,4]){
  const q=jointStudy(['Broad femur and slender tibia joined at the knee']);
  const model=quadPreview({traits:[q],key:()=>'joint',id:deps.id,settings:{architecture,ambition}});
  const r=model.at(100);
  assert(r.ok,r.errors.join());
  const paths=validate(JSON.parse(JSON.stringify(r.paths)));
  const legs=landingFittings(paths).filter(f=>f.knees);
  assert.equal(legs.flatMap(f=>f.knees).length,4);
  assert.deepEqual(sweepTest(THREE,mesh(paths),paths,8).conflicts,[]);
  const hull=paths.find(p=>p.skeleton);
  assert.equal(modelledTrait({key:'joint',translation:'cable guides'},paths).modelTitle,'Jointed landing legs');
  const svg=legPlan({paths,samples:paths.map(p=>sampleConceptPath(p).map(([x,y])=>[x-450,350-y]))},new Set([hull.id]),{detail:true,gear:true});
  assert.equal(svg.match(/<circle/g)?.length,8);
 }
});
test('spines alone do not justify a knee or a skid-to-propeller substitution',()=>{
 assert(!jointStudy(['Grasshopper hind leg with tooth-like projections']));
 assert(!translations([{feature:'Linear serrated edge',translation:'Retention notches for cable-management guides or skid edges',relevance:{operation:'edge'}}],()=>1).size);
});

import {choices as editChoices,controls as editControls,editComponent} from '../lab/component-editor.mjs';
test('component profiles survive save, preserve motor stations and keep the base immutable',()=>{
 for(const architecture of ['X','H']){
  const base=design([],{architecture}).at(0).paths,before=JSON.stringify(base);
  const seats=list=>list.filter(p=>p.lab?.kind==='shaft').map(p=>p.pts);
  for(const [kind,profiles] of Object.entries(editChoices))for(const op of [...Object.keys(profiles),'resize']){
   const values=Object.fromEntries(editControls[kind].map(([k,,,,v])=>[k,v+3]));
   const result=editComponent(base,kind,op,values,{id:deps.id,validate});
   const paths=validate(JSON.parse(JSON.stringify(result.paths)));
   assert.deepEqual(seats(paths),seats(base));
   assert(result.ids.length);
   const checks=inspectGenerated(paths,'multirotor',{});
   assert(checks.ok,architecture+' '+kind+' '+op+' '+checks.errors.join());
   assert.deepEqual(sweepTest(THREE,mesh(paths),paths,8).conflicts,[]);
   assert.equal(JSON.stringify(base),before);
  }
  assert.throws(()=>editComponent(base,'prop','hinge',{},{id:deps.id,validate}));
  assert.throws(()=>editComponent(base,'arms','resize',{width:300,bow:0},{id:deps.id,validate}));
 }
});

test('streamlined references vary body stations, dorsal depth and arms at fixed motor seats',()=>{
 const features=['Convex rostrum with rounded tip','Fusiform body with a long rear taper','Straight spear-like pointed bill'];
 for(const architecture of ['X','H']){
  const designs=features.map(feature=>quadPreview({traits:[{feature,relevance:{operation:'nose'}}],key:()=> 'shape',id:deps.id,settings:{architecture,ambition:2}}));
  const outlines=new Set(),arms=new Set(),heights=[];
  const motors=designs[0].at(0).paths.find(p=>p.skeleton).skeleton.motors;
  for(const model of designs)for(const strength of [0,25,50,75,100]){
   const r=model.at(strength);
   assert(r.ok,r.errors.join());
   const paths=validate(JSON.parse(JSON.stringify(r.paths))),hull=paths.find(p=>p.skeleton);
   assert.deepEqual(hull.skeleton.motors,motors);
   const g=mesh(paths);
   assert.deepEqual(sweepTest(THREE,g,paths,8).conflicts,[]);
   if(!strength)assert(!hull.lab.crown);
   if(strength!==100)continue;
   outlines.add(JSON.stringify(hull.pts));
   arms.add(JSON.stringify(paths.find(p=>p.lab?.kind==='arm').pts));
   let peak=0;
   for(const m of g.children.filter(m=>m.name==='bio_hull')){
    const a=m.geometry.attributes.position;
    for(let i=0;i<a.count;i++)if(a.getY(i)<-76)peak=Math.max(peak,a.getZ(i));
   }
   heights.push(peak);
  }
  assert.equal(outlines.size,3);assert.equal(arms.size,3);
  assert(heights[0]>heights[1]&&heights[1]>heights[2],JSON.stringify(heights));
 }
});

test('fairing studies reduce nominal stock and projected overlap while rejecting a detached camera and pinched spar',()=>{
 for(const feature of ['rounded snout','fusiform','pointed bill'])for(const architecture of ['H','X']){
  const r=quadPreview({traits:[{feature,relevance:{operation:'nose'}}],key:()=>feature,id:deps.id,settings:{ambition:2,architecture}}).at(100);
  const {stockDelta,projectionDelta}=r.checks.quad.fairing;
  assert(stockDelta<0&&projectionDelta<0);
  const cam=r.paths.find(p=>p.lab?.kind==='optic');
  cam.pts.forEach(v=>v.y+=250);
  const arm=r.paths.find(p=>p.lab?.kind==='arm');
  arm.pts[6]={...arm.pts[21]};
  const bad=inspectGenerated(r.paths,'multirotor',{});
  assert(!bad.ok);
  assert(bad.errors.some(e=>e.includes('mounting centre')));
  assert(bad.errors.some(e=>e.includes('Spar width')));
 }
});

import {studies,studyReading,edgeLength} from '../lab/objective-studies.mjs';
import {frameStock as goalStock} from '../lab/test-lab.mjs';
test('goal edits keep four fixed drives, fit in X and H and improve the stated geometric proxy',()=>{
 for(const architecture of ['X','H']){
  const base=design([],{architecture}).at(0).paths;
  const inspect=list=>inspectGenerated(list,'multirotor',{x:0,y:0});
  const drives=list=>list.filter(p=>p.lab?.kind==='shaft').map(p=>p.pts);
  for(const [objective,{kind,ops}] of Object.entries(studies))for(const op of ops){
   const r=editComponent(base,kind,op,{},{id:deps.id,validate,objective});
   const paths=validate(JSON.parse(JSON.stringify(r.paths)));
   const check=inspect(paths),label=[architecture,objective,op].join(' ');
   assert(check.ok,label+check.errors.join());
   assert.deepEqual(drives(paths),drives(base));
   assert.deepEqual(sweepTest(THREE,mesh(paths),paths,8).conflicts,[],label);
   const quad=list=>inspect(list).checks.quad;
   assert(studyReading(objective,base,paths,quad).includes('→'));
   if(objective==='Agility')assert(goalStock(paths,1).yawInertia<goalStock(base,1).yawInertia,label);
   if(objective==='Energy efficiency')assert(goalStock(paths,1).volume<goalStock(base,1).volume,label);
   if(objective==='Noise reduction')assert(edgeLength(paths)>edgeLength(base),label);
   if(objective==='Stability')assert(quad(paths).supportMargin>quad(base).supportMargin,label);
   if(objective==='Structural strength'){
    const root=list=>list.find(p=>p.lab?.kind==='arm').pts;
    const width=q=>Math.hypot(q[0].x-q[27].x,q[0].y-q[27].y);
    assert(width(root(paths))>width(root(base)),label);
   }
  }
 }
});
test('uniform square prism matches the analytical yaw inertia at the origin',()=>{
 const p={lab:{kind:'arm'},pts:[[400,300],[500,300],[500,400],[400,400]].map(([x,y])=>({x,y}))};
 const stock=goalStock([p],1);
 assert.equal(stock.g,150);
 assert(Math.abs(stock.yawInertia-150*(.1**2+.1**2)/12)<1e-10);
});

test('the same hollow-stem observation changes wall stock with the selected objective',()=>{
 for(const architecture of ['X','H']){
  const study=objective=>quadPreview({traits:[{feature:'Hollow bamboo stem',relevance:{operation:'tube'}}],objective,key:()=> 'tube',settings:{architecture,ambition:2},id:deps.id});
  const strength=study('Structural strength'),economy=study('Energy efficiency');
  for(const level of [0,50,100]){
   const a=strength.at(level),b=economy.at(level);
   assert(a.ok&&b.ok,[...a.errors,...b.errors].join());
   if(!level){assert.equal(a.checks.quad.volume,b.checks.quad.volume);continue}
   assert(a.checks.quad.volume>b.checks.quad.volume);
   for(const {paths} of [a,b])assert.deepEqual(sweepTest(THREE,mesh(paths),paths,8).conflicts,[]);
  }
 }
});

import {capturePart as saveSection,fitPart as reuseSection} from '../lab/saved-parts.mjs';
test('3D section limits change mesh elevations, transfer with parts and clear swept disks',()=>{
 function elevations(paths){
  const z=[];
  const group=mesh(paths);group.updateMatrixWorld();
  group.traverse(m=>{
   if(!m.isMesh)return;
   const pos=m.geometry.attributes.position;
   let total=0;
   for(let i=0;i<pos.count;i++)total+=new THREE.Vector3().fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld).z**2;
   z.push(Math.round(total));
  });
  return z.sort((a,b)=>a-b);
 }
 for(const architecture of ['X','H']){
  const base=design([],{architecture}).at(0).paths;
  for(const [kind,fields] of Object.entries(editControls)){
   const [key,,min,max]=fields.at(-1);
   const values=Object.fromEntries(fields.map(([k,,,,initial])=>[k,initial]));
   const resize=v=>editComponent(base,kind,'resize',{...values,[key]:v},{id:deps.id,validate}).paths;
   const signatures=[];
   for(const v of [min,max]){
    const paths=validate(JSON.parse(JSON.stringify(resize(v))));
    const result=inspectGenerated(paths,'multirotor',{});
    assert.ok(result.ok,kind+result.errors.join());
    assert.deepEqual(sweepTest(THREE,mesh(paths),paths,8).conflicts,[],kind);
    const saved=saveSection(paths,kind,kind);
    const reused=reuseSection(base,saved,deps.id,validate).paths;
    assert.deepEqual(elevations(reused),elevations(paths),kind);
    signatures.push(elevations(paths));
    if(kind==='arms')assert(Math.abs(goalStock(paths,1).volume-result.checks.quad.volume)<1e-5);
   }
   assert.notDeepEqual(signatures[0],signatures[1],kind);
   assert.throws(()=>resize(max+1));
  }
 }
});

import {concepts,defaultsFor} from '../lab/concept-mix.mjs';
test('three directions keep the same seats and pass the same clearance screen',()=>{
 for(const architecture of ['X','H'])for(const subject of ['long beak','hollow stem','wing veins','serrated feathers','hexagonal cells']){
  const volumes=new Set();
  for(const [key,{variant}] of Object.entries(concepts)){
   const m=design([subject],{architecture,ambition:4,variant});
   const r=m.at(100,defaultsFor(key));
   const tag=architecture+' '+key+' '+subject;
   assert(r.ok,tag+' '+r.errors.join());
   const paths=validate(JSON.parse(JSON.stringify(r.paths)));
   const seats=ps=>ps.filter(p=>p.lab?.kind==='shaft').map(p=>p.pts);
   assert.deepEqual(seats(paths),seats(m.baseline));
   assert.deepEqual(sweepTest(THREE,mesh(paths),paths,8).conflicts,[],tag);
   volumes.add(Math.round(r.checks.quad.volume));
  }
  assert.equal(volumes.size,3,subject);
 }
});

import {families} from '../lab/concept-mix.mjs';
import {familyOf as mixFamily} from '../lab/saved-parts.mjs';
test('influence isolates the six assemblies including shared gear and hull paths',()=>{
 const shape=(paths,k)=>paths.filter(p=>k==='gear'?p.skeleton:mixFamily(p)===k).map(p=>k==='gear'?[p.partDesign,p.flexure]:[p.pts,p.lab,p.morphology,k!=='body'&&p.partDesign]);
 for(const architecture of ['X','H']){
  const model=design(['long beak'],{architecture,ambition:4,variant:'braced'});
  const weights=defaultsFor('radical'),full=model.at(100,weights);
  for(const k of Object.keys(families)){
   const r=model.at(100,{...weights,[k]:0});
   assert.ok(r.ok,k+' '+r.errors.join());
   assert.notDeepEqual(shape(full.paths,k),shape(r.paths,k),k);
   assert.deepEqual(shape(r.paths,k),shape(model.baseline,k),k);
   for(const other of Object.keys(families))if(other!==k)assert.deepEqual(shape(full.paths,other),shape(r.paths,other),k+' changed '+other);
  }
  assert.throws(()=>model.at(100,{...weights,prop:-1}));
 }
});

test('mixed concepts cannot bypass wall checks or retain a removed primary feature',()=>{
 for(const [key,{variant}] of Object.entries(concepts)){
  const model=design(['hollow stem'],{ambition:4,variant,minimumWeb:5});
  const weights=defaultsFor(key);
  assert.equal(model.at(100,weights).ok,false);
  const noArm=model.at(100,{...weights,arms:0});
  assert(!noArm.paths.find(p=>p.skeleton).designRationale.some(r=>!r.secondary&&r.key==='hollow stem'));
 }
});

import {forms as styles3d,applyForm,formStock,addedStock} from '../lab/form-language.mjs';
test('raised triangle volume and plan moments',()=>{
 assert.deepEqual(addedStock([0,0,0,3,0,0,0,2,0],[0,1,2],[2,2,2]),{volume:6,mx:6,my:4});
});
test('surface profiles survive project reload and change height without moving hard points',()=>{
 for(const architecture of ['X','H']){
  const paths=design([],{architecture}).at(0).paths,sums=new Set();
  for(const name of Object.keys(styles3d)){
   const draft=structuredClone(paths);
   applyForm(draft,{name,finish:'neutral',amount:100});
   const list=validate(JSON.parse(JSON.stringify(draft))),group=mesh(list);
   assert.deepEqual(sweepTest(THREE,group,list,8).conflicts,[]);
   const stats=formStock(group);
   assert(stats.volume>0);
   sums.add(Math.round(stats.volume));
   assert.deepEqual(list.map(p=>p.pts),paths.map(p=>p.pts));
   const shell=g=>g.children.find(m=>m.name==='bio_hull'&&m.userData.formStock);
   const high=shell(group),pos=high.geometry.attributes.position;
   applyForm(draft,{name,finish:'neutral',amount:50});
   const low=shell(mesh(draft)).geometry.attributes.position;
   const rise=Array.from({length:pos.count},(_,i)=>2*(pos.getZ(i)-low.getZ(i)));
   assert(Math.max(...rise)>1);
   assert(Math.min(...rise)>=0);
   const measured=addedStock(pos.array,high.geometry.index.array,rise);
   assert(Math.abs(measured.volume-high.userData.formStock.volume)<1);
  }
  assert.equal(sums.size,5);
 }
});

test('A manual landing override can be accepted explicitly as an editable concept without claiming the primary feature',()=>{
 const accept=new Function('projectGeometry','inspectGenerated','hoverInput',block('function canAcceptPreview(','const hoverFields=')+'return canAcceptPreview')(validate,inspectGenerated,()=>({}));
 for(const architecture of ['X','H']){
  for(const features of [['impact attenuation'],['impact attenuation','wing veins']]){
   const model=design(features,{architecture,landing:'pads',ambition:2}),r=model.at(65);
   assert(model.manualGear);
   assert(r.ok,r.errors.join(' '));
   assert.equal(r.checks.quad.landing,'pads');
   assert(!r.paths.some(p=>p.inspirationKeys?.includes('impact attenuation')));
   const v={creative:true,physics:r,form:'multirotor',missingPrimary:true,manualGear:true};
   assert(!accept({...v,manualGear:false},r.paths,'adapted',true));
   assert(!accept(v,r.paths,'baseline',true));
   assert(accept(v,r.paths,'adapted',true));
   assert(!accept(v,[...r.paths,r.paths[0]],'adapted',true));
   assert(mesh(r.paths).children.length>10);
   const restored=design(features,{architecture,landing:'auto',ambition:2}).at(65);
   assert(restored.paths.some(p=>p.inspirationKeys?.includes('impact attenuation')));
  }
 }
});
