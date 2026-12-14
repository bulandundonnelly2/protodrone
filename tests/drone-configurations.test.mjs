import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hybridSurfaceConflicts} from '../lab/physical-plausibility.mjs';
import {configurations,resolveConfiguration,extraConfigurationPaths} from '../lab/drone-configurations.mjs';
test('six configurations preserve explicit user choice',()=>{
 assert.equal(Object.keys(configurations).length,6);
 for(const key of Object.keys(configurations))assert.equal(resolveConfiguration(key,'Aerodynamics','Shark'),key);
 assert.equal(resolveConfiguration('auto','Adaptability','Shark'),'hybrid');
 assert.equal(resolveConfiguration('auto','Aerodynamics','Shark'),'swept');
});
test('new configuration scaffolds are distinct, bounded and editable',()=>{
 for(const key of ['single','hybrid','flapping']){
  let n=0;const paths=extraConfigurationPaths(key,()=>++n);
  assert.ok(paths.length>8&&paths.length<60);
  assert.equal(new Set(paths.map(p=>p.id)).size,paths.length);
  assert.ok(paths.every(p=>p.pts.every(q=>q.x>=0&&q.x<=900&&q.y>=0&&q.y<=700)));
  const groups=new Set(paths.filter(p=>p.partType==='rotor').map(p=>p.partGroup));
  assert.equal(groups.size,{single:2,hybrid:4,flapping:0}[key]);
  assert.ok(paths.filter(p=>p.surfaceRole==='shell').length>=3);
 }
});

test('hybrid lift envelopes remain separate from wing and tail outlines',()=>{let n=0;const paths=extraConfigurationPaths('hybrid',()=>++n);assert.deepEqual(hybridSurfaceConflicts(paths),[]);const ring=paths.find(p=>p.visualRole==='ring');const group=ring.partGroup;for(const p of paths.filter(p=>p.partGroup===group))for(const q of p.pts)q.y+=54;assert.ok(hybridSurfaceConflicts(paths).length>0);});
