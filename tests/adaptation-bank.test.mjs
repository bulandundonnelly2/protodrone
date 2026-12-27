import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeBankFrame,settingsFor,targetFor,componentOf,previewAdaptation,acceptAdaptation,activeLayer} from '../lab/adaptation-bank.mjs';
import {buildAirframe} from '../lab/model.mjs';
import * as T from '../assets/vendor/three.module.min.js';
import {validDesign} from '../lab/part-design.mjs';

const traits=[
 {source:'Dragonfly',referenceId:'dragonfly',quality:'Wing vein lattice',feature:'wing veins',relevance:{operation:'veins',mode:'internal',compatible:['multirotor']}},
 {source:'Barn owl',referenceId:'owl',quality:'Serrated blades',feature:'serrated feathers',relevance:{operation:'edge',mode:'acoustic',compatible:['multirotor']}},
 {source:'Kingfisher',referenceId:'kingfisher',quality:'Tapered nose',feature:'tapered beak',relevance:{operation:'nose',mode:'fuselage',compatible:['multirotor']}},
 {source:'Honeycomb',referenceId:'honeycomb',quality:'Cellular cover',feature:'hexagonal cells',relevance:{operation:'cell',mode:'internal',compatible:['multirotor']}}
];
const label=t=>t.referenceId,part=(paths,target)=>paths.filter(p=>componentOf(p)===target);
const rest=(paths,target)=>paths.filter(p=>componentOf(p)!==target);
const clone=v=>JSON.parse(JSON.stringify(v));
function fresh(settings={}){
 let uid=0,paths=makeBankFrame(settings,()=>++uid),records=new Map();
 return {get paths(){return paths},get records(){return records},get uid(){return uid},apply(trait,strength=65){
  const target=targetFor(trait),before=paths;
  const preview=previewAdaptation({paths,records,trait,key:label(trait),strength,uid});
  assert.strictEqual(paths,before,'preview is non-destructive');
  assert.equal(preview.physics.ok,true,preview.physics.errors.join('; '));
  const batch=preview.uid+1,result=acceptAdaptation(preview,trait,batch);
  if(result.record){uid=batch;records.set(batch,result.record)}
  paths=result.paths;
  assert.deepEqual(rest(paths,target),rest(before,target),'other components stay byte-for-byte identical');
  assert.equal(new Set(paths.map(p=>p.id)).size,paths.length);
  return result;
 }};
}
test('four biological features assemble into one editable model and retain independent provenance',()=>{
 const d=fresh(),base=clone(d.paths);
 for(const t of traits)d.apply(t);
 assert.equal(d.paths.length<=120,true);
 for(const t of traits){
  const target=targetFor(t),layer=activeLayer(d.paths,d.records,target);
  assert.equal(layer.key,label(t));assert.equal(layer.strength,65);assert.equal(layer.dirty,false);
  assert(part(d.paths,target).some(p=>p.inspirationKeys?.includes(label(t))));
  assert.notDeepEqual(part(d.paths,target).map(p=>p.pts),part(base,target).map(p=>p.pts));
 }
 const scene=new T.Group();assert.deepEqual(buildAirframe(T,scene,d.paths),[]);
 assert(scene.children.length>10);
 assert(scene.children.every(m=>m.geometry.attributes.position.array.every(Number.isFinite)));
});
test('influence edits and removal are scoped to the chosen component',()=>{
 const d=fresh();const original=clone(d.paths);
 traits.forEach(t=>d.apply(t));
 const prior=clone(d.paths);d.apply(traits[1],35);
 assert.notDeepEqual(part(prior,'prop').map(p=>p.pts),part(d.paths,'prop').map(p=>p.pts));
 assert.equal(activeLayer(d.paths,d.records,'prop').strength,35);
 d.apply(traits[1],0);
 assert.deepEqual(part(d.paths,'prop'),part(original,'prop'));
 assert.equal(activeLayer(d.paths,d.records,'prop'),null);
 for(const t of [traits[0],traits[2],traits[3]])assert.equal(activeLayer(d.paths,d.records,targetFor(t)).dirty,false);
});
test('a project round trip and undo restore independently managed layers',()=>{
 const d=fresh();d.apply(traits[0]);const first=clone(d.paths);d.apply(traits[1]);
 const copy=clone({paths:d.paths,records:[...d.records]});
 const records=new Map(copy.records);
 assert.equal(activeLayer(copy.paths,records,'arms').dirty,false);
 assert.equal(activeLayer(copy.paths,records,'prop').dirty,false);
 assert.equal(activeLayer(first,records,'prop'),null);
 const next=previewAdaptation({paths:copy.paths,records,trait:traits[0],key:'dragonfly',strength:0,uid:d.uid});
 assert.equal(next.remove,true);
 assert.equal(activeLayer(next.paths,records,'prop').dirty,false);
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const validate=new Function('validDesign',html.slice(html.indexOf('const projectPlain='),html.indexOf('function projectPairs('))+'return projectGeometry')(validDesign);
 assert.doesNotThrow(()=>validate(copy.paths));
});
test('conflicts never overwrite existing adaptations and edits are not silently discarded',()=>{
 const d=fresh();d.apply(traits[0]);
 const competing={...traits[0],source:'Bamboo',referenceId:'bamboo',relevance:{operation:'tube',compatible:['multirotor']}};
 const args={paths:d.paths,records:d.records,strength:65,uid:d.uid};
 assert.throws(()=>previewAdaptation({...args,trait:competing,key:'bamboo'}),/Another adaptation occupies/);
 const edited=clone(d.paths);part(edited,'arms')[0].pts[1].x+=3;
 assert.throws(()=>previewAdaptation({...args,paths:edited,trait:traits[0],key:'dragonfly',strength:30}),/edited since/);
 const moved=clone(d.paths);const rotor=moved.find(p=>p.lab.kind==='sweep');rotor.pts.forEach(p=>p.x+=2);
 assert.equal(settingsFor(moved),null);
 assert.throws(()=>previewAdaptation({...args,paths:moved,trait:traits[0],key:'dragonfly',strength:20}),/original motor layout/);
 const research={...traits[0],relevance:{operation:'research'}};
 assert.equal(targetFor(research),null);
});
test('the bank uses the accepted H-frame and guard dimensions',()=>{
 const d=fresh({architecture:'H',diameter:10,guard:true});
 assert.equal(settingsFor(d.paths).architecture,'H');
 assert.equal(settingsFor(d.paths).diameter,10);
 assert.equal(settingsFor(d.paths).guard,true);
 d.apply(traits[1],50);
 assert.equal(settingsFor(d.paths).guard,true);
});
