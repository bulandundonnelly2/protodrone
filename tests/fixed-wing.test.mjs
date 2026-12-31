import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from '../assets/vendor/three.module.min.js';
import {fixedWingPreview,fixedWingMesh,inspectFixedWing,fixedOperation} from '../lab/fixed-wing.mjs';
import {inspectGenerated} from '../lab/parametric-adaptation.mjs';
const preview=(settings={},traits=[])=>{let id=0;return fixedWingPreview(settings,traits,q=>q.key,()=>++id)};
const trait=(key,mode,feature)=>({key,feature,relevance:{mode,classification:'exploratory'}});
test('conventional baseline has connected wings, fuselage, tail and one clear propulsion assembly',()=>{
 const paths=preview().baseline,r=inspectGenerated(paths,'swept');
 assert(r.ok,r.errors.join('; '));assert.equal(paths.length,7);
 assert.equal(r.checks.fixedWing.span,620);assert(r.checks.fixedWing.aspectRatio>0);
 assert.equal(paths.filter(p=>p.partType==='pusher').length,1);
});
test('contour adaptation stays paired, uses stable IDs and records only applied links',()=>{
 const m=preview({},[trait('albatross','wing','Long slender wing'),trait('shark','fuselage','Fusiform body'),trait('owl','acoustic','Feather serrations')]);
 const base=m.baseline,at=m.at(85),r=inspectGenerated(at,'swept');
 assert(r.ok,r.errors.join('; '));assert.deepEqual(base.map(p=>p.id),at.map(p=>p.id));
 assert(r.checks.fixedWing.span>620);
 assert(at.find(p=>p.fixedWingRole==='wing-left').inspirationKeys.includes('albatross'));
 assert(at.find(p=>p.fixedWingRole==='fuselage').inspirationKeys.includes('shark'));
 assert(!at.some(p=>p.inspirationKeys.includes('owl')));
 assert(base.every(p=>p.inspirationKeys.length===0));
 assert.equal(fixedOperation(trait('x','internal','Wing vein network')),'');
});
test('engineering gate detects detached wings, missing tail, prop collision and crossed outline',()=>{
 const m=preview(),base=m.baseline;
 for(const modify of [
  p=>p.filter(q=>q.fixedWingRole!=='vertical-tail'),
  p=>p.map(q=>q.fixedWingRole==='wing-left'?{...q,pts:q.pts.map(v=>({x:v.x-100,y:v.y}))}:q),
  p=>p.map(q=>q.fixedWingRole==='propulsion'?{...q,pts:q.pts.map(v=>({x:v.x,y:v.y-120}))}:q),
  p=>p.map(q=>q.fixedWingRole==='tail-right'?{...q,pts:[q.pts[0],q.pts[2],q.pts[1],q.pts[3],q.pts[0]]}:q)
 ])assert(!inspectFixedWing(modify(structuredClone(base))).ok);
});
test('each closed fixed-wing outline generates finite, indexed 3D volume with preserved source ID',()=>{
 for(const p of preview().baseline.filter(p=>p.fixedWingRole!=='propulsion')){
  const mesh=fixedWingMesh(T,p);assert(mesh,p.fixedWingRole);
  assert.deepEqual(mesh.userData.sourceIds,[p.id]);
  const v=mesh.geometry.attributes.position.array;
  assert(v.every(Number.isFinite));assert(mesh.geometry.index.count>0);
  mesh.geometry.computeBoundingBox();const size=mesh.geometry.boundingBox.getSize(new T.Vector3());assert(size.x>0&&size.y>0&&size.z>0);
  mesh.geometry.dispose();mesh.material.dispose();
 }
});

test('nominal loading and longitudinal CG screen require explicitly entered assumptions',()=>{
 const paths=preview().baseline,unknown=inspectGenerated(paths,'swept');
 assert.equal(unknown.checks.fixedWing.loading,null);
 assert.equal(unknown.checks.fixedWing.cg,null);
 const entered=inspectGenerated(paths,'swept',{fixedMass:500,fixedCG:160});
 assert(entered.ok);assert.equal(entered.checks.fixedWing.loading,500/(entered.checks.fixedWing.wingArea/10000));
 assert(Math.abs(entered.checks.fixedWing.cg-160/390*100)<1e-9);
 assert(!inspectGenerated(paths,'swept',{fixedCG:500}).ok);
});

test('reference families produce strongly different, linked silhouettes with unchanged propulsion',()=>{
 const falcon=preview({},[trait('falcon','fuselage','Continuous fusiform body with gradual rearward taper')]);
 const dome=preview({},[trait('dome','internal','Triangulated faceted geodesic dome network')]);
 const broad=preview({},[trait('ray','wing','Broad rounded wing')]);
 const swept=preview({},[trait('swift','wing','Curved swept wing')]);
 const get=(paths,role)=>paths.find(p=>p.fixedWingRole===role);
 const shift=(a,b)=>Math.max(...a.pts.map((p,i)=>Math.hypot(p.x-b.pts[i].x,p.y-b.pts[i].y)));
 for(const [m,key] of [[falcon,'falcon'],[dome,'dome'],[broad,'ray'],[swept,'swift']]){
  const a=m.at(100),b=m.baseline;
  assert(inspectFixedWing(a).ok);
  assert(shift(get(a,'wing-left'),get(b,'wing-left'))>15);
  assert(get(a,'wing-left').inspirationKeys.includes(key));
  assert.deepEqual(get(a,'propulsion'),get(b,'propulsion'));
  for(const p of a)assert.equal(p.pts.length,get(b,p.fixedWingRole).pts.length);
 }
 assert(shift(get(falcon.at(100),'wing-left'),get(dome.at(100),'wing-left'))>20);
 assert.equal(get(dome.at(100),'fuselage').morphology.kind,'faceted');
 const neutral=fixedWingMesh(T,get(dome.baseline,'fuselage')),faceted=fixedWingMesh(T,get(dome.at(100),'fuselage'));
 assert(faceted.material.flatShading);assert(!neutral.material.flatShading);
 assert.notDeepEqual(faceted.geometry.attributes.position.array,neutral.geometry.attributes.position.array);
 neutral.geometry.dispose();neutral.material.dispose();faceted.geometry.dispose();faceted.material.dispose();
});

test('multiple reference families remain connected and paired over representative setup limits',()=>{
 const traits=[trait('dome','internal','Triangulated faceted dome'),trait('falcon','fuselage','Fusiform shape'),trait('swift','wing','Swept curved wing'),trait('tail','stabiliser','Tail outline')];
 for(const span of [440,720])for(const chord of [100,170])for(const length of [360,440])for(const sweep of [0,24]){
  const m=preview({span,chord,length,sweep},traits);
  for(const amount of [0,25,50,75,100]){
   const p=m.at(amount),r=inspectFixedWing(p);
   assert(r.ok,JSON.stringify({span,chord,length,sweep,amount,errors:r.errors}));
  }
 }
});


test('honeycomb rim and cells drive distinct linked outlines, including the tail',()=>{
 const caps=preview({},[trait('rim','fuselage','Capped convex rim')]);
 const cells=preview({},[trait('cells','internal','Hexagonal tessellation')]);
 for(const p of [caps,cells]){
  assert.deepEqual(p.at(0),p.baseline);
  const design=p.at(100);
  for(const i of [0,1,2,3,4]){
   assert.notDeepEqual(design[i].pts,p.baseline[i].pts);
   assert(design[i].inspirationKeys.length);
  }
  assert.deepEqual(design[6],p.baseline[6]);
  assert(inspectFixedWing(design).ok);
 }
 assert.notDeepEqual(caps.at(100)[1].pts,cells.at(100)[1].pts);
});
test('AI-selected silhouettes remain distinct and symmetric with fixed motor interfaces',()=>{
 for(const settings of [{},{span:440,length:360,chord:170,sweep:24,taper:85,tail:255},{span:720,length:440,chord:100,sweep:0,taper:35,tail:150}]){
  const outlines=new Set();
  for(const planform of ['manta','sickle','gull','kite']){
   const m=preview({...settings,wingStudy:{form:planform}},[trait('rim','fuselage','Capped convex rim'),trait('cells','internal','Hexagonal tessellation')]);
   outlines.add(JSON.stringify(m.at(100)[1].pts));
   assert.deepEqual(m.baseline,preview(settings).baseline);
   for(const amount of [0,50,100]){
    const paths=m.at(amount),r=inspectFixedWing(paths);
    assert(r.ok,planform+' '+r.errors.join(' '));
    assert(r.metrics.asymmetry<1e-6);
    assert.deepEqual(paths[6],m.baseline[6]);
    assert.deepEqual(paths.map(p=>p.id),m.baseline.map(p=>p.id));
    for(const p of paths.slice(0,-1)){
     const mesh=fixedWingMesh(T,p);
     assert(mesh.geometry.attributes.position.array.every(Number.isFinite));
     mesh.geometry.dispose();mesh.material.dispose();
    }
   }
  }
  assert.equal(outlines.size,4);
 }
});

test('AI decision overrides legacy settings and falls back to traits for older studies',()=>{
 const traits=[trait('rim','fuselage','Capped convex rim')];
 const m=preview({planform:'gull',wingStudy:{form:'kite',reason:'Polygonal cells suggest angular edges.'}},traits);
 assert.equal(m.form,'kite');
 assert.match(m.explanation,/Polygonal cells/);
 assert.equal(preview({planform:'gull'},traits).form,'manta');
 assert.equal(preview({wingStudy:{form:'unknown'}},traits).form,'manta');
 assert.deepEqual(preview({planform:'gull'}).at(100),preview().baseline);
});
