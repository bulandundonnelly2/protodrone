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
