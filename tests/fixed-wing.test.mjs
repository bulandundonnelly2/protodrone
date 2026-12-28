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
