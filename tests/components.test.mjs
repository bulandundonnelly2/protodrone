import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../assets/vendor/three.module.min.js';
import {aircraft} from '../lab/geometry.mjs';
import {defaults} from '../lab/engineering.mjs';
import {buildAirframe} from '../lab/model.mjs';
import {framePaths,componentPaths,groupComponents,groupLabParts,transformPath,moveHandle} from '../lab/component-paths.mjs';
import {buildComponents,hasParts,visiblePart} from '../lab/component-detail.mjs';
import {footprint} from '../lab/comparison.mjs';

function draw(paths){
  const group=new T.Group();
  assert.deepEqual(buildAirframe(T,group,paths),[]);
  group.updateMatrixWorld(true);
  return group.children;
}

test('the Lab and a blank Studio with six cells per arm build identical meshes',()=>{
  let next=0;
  const paths=framePaths(()=>++next,6);
  assert.equal(paths.length,47);
  assert.equal(new Set(paths.map(p=>p.id)).size,47);
  assert.equal(new Set(paths.map(p=>p.partGroup)).size,11);
  const assembled=draw(JSON.parse(JSON.stringify(paths)));
  const lab=draw(aircraft(defaults,{dragonfly:6}));
  assert.equal(assembled.length,lab.length);
  assembled.forEach((mesh,i)=>{
    const expected=lab[i];
    assert.deepEqual(mesh.geometry.attributes.position.array,expected.geometry.attributes.position.array);
    assert.deepEqual(mesh.geometry.index?.array,expected.geometry.index?.array);
    assert.deepEqual(mesh.matrixWorld.elements,expected.matrixWorld.elements);
    assert.equal(mesh.material.color.getHex(),expected.material.color.getHex());
    assert.ok(mesh.userData.sourceIds.every(id=>paths.some(p=>p.id===id)));
  });
});

test('each group is independently placeable, editable and removable',()=>{
  let i=0;
  const id=()=>++i;
  const parts=['labArm','labDrive','labDeck','labBody','labCamera'].map(type=>componentPaths(type,id,4));
  const [arm,drive]=parts;
  assert.equal(arm.length,5);
  assert.equal(drive.length,4);
  assert.equal(new Set(parts.flat().map(p=>p.partGroup)).size,5);
  assert.equal(new Set(parts.flat().map(p=>p.id)).size,i);
  assert.ok(draw(parts.flat()).some(m=>m.name==='bio_optic'));
  assert.ok(!draw(arm).some(m=>m.name==='bio_shaft'));
  assert.equal(draw(arm)[0].userData.sourceIds.length,5);
  assert.equal(draw(arm.slice(0,-1))[0].userData.sourceIds.length,4);
  const before=draw(drive);
  for(const p of drive){
    const rotate=v=>({x:200+(v.x-v.y)/Math.SQRT2,y:100+(v.x+v.y)/Math.SQRT2});
    p.pts=transformPath(p,rotate);p.partAngle=45;
  }
  const after=draw(drive);
  assert.equal(after[0].position.x-before[0].position.x,200);
  assert.equal(after[0].position.y-before[0].position.y,-100);
  assert.deepEqual(after[0].geometry.attributes.position.array,before[0].geometry.attributes.position.array);
  assert.notDeepEqual(after.at(-1).geometry.attributes.position.array,before.at(-1).geometry.attributes.position.array);
});

test('older generated paths receive component handles without changing points or claiming reference strokes',()=>{
  const paths=Array.from({length:4},(_,id)=>({id,kind:'bezier',surfaceGroup:'shell',surfaceRole:'body',surfaceCount:4,pts:[{x:id,y:50}]}));
  const pod={id:4,kind:'ellipse',visualRole:'pod',pts:[{x:10,y:20},{x:32,y:79}]};
  paths.push(pod,{...pod,id:5,bioLayer:true},{...pod,id:6,inspirationKeys:['wing']},{...pod,id:7,formIntent:{type:'solid'}});
  const raw=structuredClone(paths);
  groupComponents(paths);
  assert.equal(pod.partType,'pusher');
  assert.ok(paths.slice(0,4).every(p=>p.partGroup===0));
  assert.deepEqual(paths.slice(5),raw.slice(5));
  assert.deepEqual(paths.map(p=>p.pts),raw.map(p=>p.pts));
  assert.deepEqual(groupComponents(structuredClone(raw.slice(4))),raw.slice(4));
  const old=aircraft(defaults,{dragonfly:5,honeycomb:3}).map((p,id)=>({...p,id}));
  const grouped=groupLabParts(old);
  assert.ok(grouped.filter(p=>p.lab.part==='deck').every(p=>p.partType==='labDeck'));
  assert.ok(draw(grouped).length>0);
});

function symbol(group,id){
  const m=new T.Mesh(new T.BoxGeometry(12,25,4),new T.MeshStandardMaterial());
  m.userData.sourceIds=[id];group.add(m);return m;
}

test('the removable pusher follows the user outline and blade count without inflating engineering measurements',()=>{
  const path={id:32,partType:'pusher',partGroup:1};
  const part={role:'pod',indices:[0],q:[[15,40],[35,40],[35,90],[15,90]],solid:true};
  const make=bladeCount=>{
    const group=new T.Group(),base=symbol(group,32),measured=footprint(group);
    const fittings=buildComponents(T,group,[{...path,bladeCount}],[part]);
    assert.ok(hasParts(group));
    assert.ok(visiblePart(base,false)&&!visiblePart(base,true));
    assert.ok(fittings.every(f=>visiblePart(f,true)&&!visiblePart(f,false)&&f.userData.sourceIds[0]===32));
    assert.ok(fittings.every(f=>f.position.x===25&&f.position.y===65));
    assert.deepEqual(footprint(group),measured);
    return fittings;
  };
  assert.equal(make(4).length-make(2).length,6);
  const group=new T.Group(),base=symbol(group,32);
  assert.deepEqual(buildComponents(T,group,[{id:32}],[part]),[]);
  assert.ok(visiblePart(base,true)&&visiblePart(base,false));
});

test('guarded rotors respect deleted blades and recognise legacy paired blade edges',()=>{
  const group=new T.Group();
  const paths=['ring','hub','blade','blade'].map((role,id)=>({id,partType:'rotor',partGroup:9,
    ...(id>1?{surfaceRole:role,surfaceGroup:'edges',pts:[{x:419,y:340},{x:481,y:360}]}:{visualRole:role})}));
  const parts=[{role:'ring',indices:[0],q:[[-49,-49],[49,49]]},{role:'hub',indices:[1],q:[[-7,-7],[7,7]]}];
  symbol(group,0);symbol(group,1);
  assert.deepEqual(buildComponents(T,group,paths.slice(0,3),parts),[]);
  assert.ok(buildComponents(T,group,paths,parts).some(m=>m.name==='component_motor'));
});

test('moving a joined handle keeps a wing closed and leaves other groups alone',()=>{
  const a={partGroup:8,surfaceGroup:'wing',pts:[{x:20,y:50},{x:120,y:25}]};
  const b={...a,pts:[{x:120,y:25},{x:20,y:50}]};
  const other={...a,partGroup:9,pts:structuredClone(a.pts)};
  moveHandle([a,b,other],a,1,{x:130,y:16});
  assert.deepEqual(b.pts[0],a.pts[1]);
  assert.deepEqual(other.pts[1],{x:120,y:25});
});
