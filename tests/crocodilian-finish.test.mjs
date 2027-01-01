import {test} from 'node:test';
import assert from 'node:assert/strict';
import {designIdentity,identityPixel,scuteHeight,applyDesignIdentity,restoreReferenceMap,upgradeNaturalIdentity,decorateIdentity} from '../lab/design-identity.mjs';
const traits=[{source:'Crocodilian scales',feature:'Rigid polygonal plates separated by flexible interstitial seams'}];
const d=designIdentity('Crocodilian scales',traits,42);
test('crocodilian plates are distinct from fish scales and architectural grid',()=>{
 assert.equal(d.pattern,'scutes');
 assert.equal(designIdentity('Fish scales',[],42).pattern,'scales');
 for(const role of ['body','panel','deck']){
  const sample=Array.from({length:1600},(_,i)=>identityPixel(d,role,(i%40+.5)/40,(Math.floor(i/40)+.5)/40));
  assert(new Set(sample.map(c=>c.join(','))).size>60);assert(Math.max(...sample.map(c=>c[0]))-Math.min(...sample.map(c=>c[0]))>40);
  const heights=Array.from({length:1600},(_,i)=>scuteHeight(d,role,(i%40+.5)/40,(Math.floor(i/40)+.5)/40));
  assert(Math.max(...heights)>.65&&Math.min(...heights)===0);
 }
});
test('solid display retains generated diffuse map and restores it after manual skin',()=>{
 const cache=new WeakMap(),reference={},manual={},m={userData:{designIdentity:d}},mat={map:reference};
 restoreReferenceMap(cache,m,mat);assert.equal(mat.map,reference);
 mat.map=manual;restoreReferenceMap(cache,m,mat);assert.equal(mat.map,reference);
 const neutral={map:reference};restoreReferenceMap(cache,{userData:{}},neutral);assert.equal(neutral.map,null);
});
test('crocodilian scutes are applied as colour and shallow bump without geometry changes',()=>{
 const p={count:2,getX:i=>i?20:-20,getY:i=>i?40:-40};
 const geometry={attributes:{position:p},computeBoundingBox(){this.boundingBox={min:{x:-20,y:-40,z:0},max:{x:20,y:40,z:12}}},clone(){return {...this,attributes:{...this.attributes},setAttribute(k,v){this.attributes[k]=v}}}};
 const material={clone(){return {...this,color:{set(){}},emissive:{set(){}}}}};
 const T={BufferAttribute:class{},DataTexture:class{},RGBAFormat:1,SRGBColorSpace:'srgb'};
 for(const [kind,z] of [['hull',0],['arm',-5],['deck',30]]){
 const mesh={isMesh:true,name:'bio_'+kind,userData:{},position:{z},geometry,material};
 assert(applyDesignIdentity(T,mesh,{lab:{kind},designIdentity:d}));
 assert(mesh.material.map.name.includes('crocodilian'));assert(mesh.material.bumpMap.name.endsWith(':relief'));assert(mesh.material.bumpScale<.5);
 assert.equal(mesh.geometry.attributes.position,p);
 restoreReferenceMap(new WeakMap(),mesh,mesh.material);assert(mesh.material.map);
 }
});
test('older accepted crocodilian designs recover scale identity without changing geometry or custom identities',()=>{
 const paths=['hull','arm','deck','shaft'].map((kind,id)=>({id,lab:{kind},generatedConfiguration:'multirotor',pts:[{x:id,y:2}]}));
 const prior=decorateIdentity(paths,designIdentity('Fish scales',[],42));
 const next=upgradeNaturalIdentity(prior,'Crocodilian scales',traits,42);
 assert(next.slice(0,3).every(p=>p.designIdentity.family==='crocodilian'));assert(!next[3].designIdentity);
 assert.deepEqual(next.map(({designIdentity,...p})=>p),paths);
 assert.equal(upgradeNaturalIdentity(next,'Crocodilian scales',traits,42),next);
 assert.equal(upgradeNaturalIdentity(paths,'Crocodilian scales',traits,42,0),paths);
 const custom=decorateIdentity(paths,designIdentity('Honeycomb',[],42));
 assert.equal(upgradeNaturalIdentity(custom,'Crocodilian scales',traits,42),custom);
});
test('turkey feathers have barred vanes, distinct from generic feathers and scales',()=>{
 const t=designIdentity('Turkey tail feathers',[{feature:'Radiating stiff central shafts'}],42);
 assert.equal(t.pattern,'barredFeather');assert.equal(designIdentity('Owl feathers',[],42).pattern,'feather');
 for(const role of ['body','panel','deck']){
 const pixels=Array.from({length:2500},(_,i)=>identityPixel(t,role,(i%50+.5)/50,(Math.floor(i/50)+.5)/50));
 assert(new Set(pixels.map(c=>c.join(','))).size>60);assert(Math.max(...pixels.map(c=>c[0]))-Math.min(...pixels.map(c=>c[0]))>60);
 }
});
