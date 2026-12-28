import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from '../assets/vendor/three.module.min.js';
import {comparison,extent,footprint,pathIds,reindex} from '../lab/comparison.mjs';
import {nameOf,description,engineering,planView,credit} from '../lab/studio-report.mjs';
import {aircraft} from '../lab/geometry.mjs';
import {defaults} from '../lab/engineering.mjs';
import {buildAirframe} from '../lab/model.mjs';
import {studioMaterial} from '../lab/viewer.mjs';
import {lime} from '../lab/hardware.mjs';

function near(n,x,tolerance=1e-5){assert.ok(Math.abs(n-x)<tolerance,n+' vs '+x)}
const paths=[
  {id:31,kind:'line',pts:[{x:5,y:8},{x:6,y:14}],bioOffset:[[1,2],[1,2]]},
  {id:32,kind:'line',pts:[{x:0,y:1},{x:0,y:7}],bioLayer:true,spatial:{height:20}},
  {id:34,kind:'line',pts:[{x:8,y:10},{x:13,y:4}]}
];

test('accepted displacement is reversible, with manual changes retained and original paths untouched',()=>{
  const snapshot=structuredClone(paths);
  const model=comparison(paths);
  assert.deepEqual(model.at(100),paths);
  const middle=model.at(50);
  assert.deepEqual(middle[0].pts[0],{x:4.5,y:7});
  assert.deepEqual(middle[1].pts,[{x:0,y:2.5},{x:0,y:5.5}]);
  assert.equal(middle[1].spatial.height,10);
  const base=model.at(0);
  assert.deepEqual(base.map(p=>p.id),[31,34]);
  assert.deepEqual(base[0].pts[0],{x:4,y:6});
  assert.deepEqual(base[1],paths[2]);
  assert.deepEqual(paths,snapshot);
});

test('removing a reference layer remaps style and grouping indices by stable path ID',()=>{
  const input={styles:[{index:1},{index:2,role:'rib'}],volumeGroups:[{indices:[0,1]},{indices:[0,2]}]};
  const next=reindex(input,paths,comparison(paths).at(0));
  assert.deepEqual(next,{styles:[{index:1,role:'rib'}],volumeGroups:[{indices:[0,1]}]});
});

test('legacy projects explicitly compare details or curvature, with an unmodified fallback',()=>{
  const p={id:1,kind:'bezier',pts:[{x:0,y:0},{x:10,y:8},{x:20,y:8},{x:30,y:0}]};
  const q={...p,id:2,visualRole:'motif',provenanceVersion:2};
  const legacy=comparison([p,q]);
  assert.equal(legacy.label,'Feature size');assert.deepEqual(legacy.at(0),[p]);
  const manual=comparison([p]);
  assert.equal(manual.label,'Curve influence');assert.equal(manual.at(0)[0].pts[1].y,2);
  assert.equal(comparison([paths[2]]).enabled,false);
  assert.deepEqual([...pathIds({manualPathIds:[1,2],aiPathIds:[2,5]})],[2,5,1]);
});

test('mixed lab reference geometry compares cuts and the original nose, preserving later edits',()=>{
  const s={focus:'honeycomb',pins:['dragonfly','kingfisher','owl'],inputs:defaults,
    values:{owl:1.5,kingfisher:120,dragonfly:6,honeycomb:3}};
  const edited=aircraft(s.inputs,s.values).map((p,i)=>({...p,id:i+1,dnaBatches:[5]}));
  const hull=list=>list.find(p=>p.lab.kind==='hull').pts;
  hull(edited)[8].x+=4;
  const c=comparison(edited,[{id:5,labState:s}]);
  const base=c.at(0);
  assert.equal(base.some(p=>p.lab.kind==='opening'),false);
  near(hull(base)[8].x,hull(aircraft(s.inputs,{}))[8].x+4);
  assert.deepEqual(c.at(100),edited);
  const group=new T.Group();
  assert.deepEqual(buildAirframe(T,group,base),[]);
  assert.ok(footprint(group,100).area>0);
});

test('projected triangle union counts overlapping meshes once after transforms',()=>{
  const group=new T.Group();
  for(const x of [0,4]){
    const mesh=new T.Mesh(new T.BoxGeometry(10,5,8));mesh.position.set(x,20,1);group.add(mesh);
  }
  let m=footprint(group);
  near(m.width,14);near(m.length,5);near(m.height,8);near(m.area,70);near(m.coverage,100);near(m.offset,0);
  group.rotation.z=Math.PI/2;
  m=footprint(group);
  near(m.width,5);near(m.length,14);near(m.area,70);
  assert.equal(footprint(new T.Group()),null);
  assert.equal(extent([[]]),null);
});

test('projected area ignores a real opening and is insensitive to reversed triangle winding',()=>{
  const g=new T.Group();
  const shape=new T.Shape();shape.moveTo(-10,-10);shape.lineTo(-10,10);shape.lineTo(10,10);shape.lineTo(10,-10);shape.closePath();
  const hole=new T.Path();hole.moveTo(0,0);hole.lineTo(5,0);hole.lineTo(5,5);hole.lineTo(0,5);hole.closePath();shape.holes.push(hole);
  const mesh=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:3,bevelEnabled:false}));
  g.add(mesh);const r=footprint(g);near(r.area,375);near(r.offset,-62.5/375);
  g.scale.x=-1;const reflected=footprint(g);near(reflected.area,375);near(reflected.offset,-r.offset);
});

test('reference text remains inert and only HTTPS source links are exported',()=>{
  const unsafe='<img src=x onerror="alert(1)">';
  assert.ok(!description({feature:unsafe}).includes('<img'));
  assert.equal(nameOf({english:'Ginkgo',name:'upload.webp'}),'Ginkgo');
  assert.ok(!credit({sourceUrl:'javascript:alert(1)',name:unsafe}).includes('<'));
  assert.ok(credit({sourceUrl:'https://example.org/1'}).includes('https://example.org/1'));
  assert.match(planView({paths,samples:[[[1,1],[2,2]],[],[]]},new Set([31])),/#c6ff77/);
});

test('scale derives from the accepted model, using squared scale for area',()=>{
  const data=(width,area)=>({samples:[[[0,0],[width,2]]],percent:50,paths:[],solidIds:new Set(),
    footprint:{width,area,length:5,height:4,coverage:33,offset:0}});
  const t=engineering({original:paths},comparison(paths),data(10,20),data(12,24),data(20,30),{quality:'Shape'},200);
  assert.match(t.metrics,/Width \(mm\).*?<td>100<\/td><td>120<\/td>/);
  assert.match(t.metrics,/area ≈ \(mm²\).*?<td>2,000<\/td><td>2,400<\/td>/);
});

test('turning off link highlighting restores neutral materials without mutating geometry or skin',()=>{
  const mesh=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({color:lime,emissive:0x618609,emissiveIntensity:.42}));
  mesh.name='bio_arm';
  const neutral=studioMaterial(mesh);
  assert.equal(neutral.color.getHex(),0xa6b4b6);
  assert.equal(neutral.emissiveIntensity,0);
  assert.equal(mesh.material.color.getHex(),lime);
  assert.equal(mesh.material.emissiveIntensity,.42);
  mesh.material.color.set(0x446688);
  const skin=studioMaterial(mesh);
  assert.equal(skin.color.getHex(),0x446688);
  assert.equal(skin.emissiveIntensity,0);
});

test('Detail isolates the same paths with or without link highlighting',()=>{
  const data={paths,samples:[[[1,1],[2,2]],[[0,0],[0,7]],[[8,10],[13,4]]]};
  const selected=new Set([31]);
  const on=planView(data,selected,{detail:true});
  const off=planView(data,selected,{detail:true,highlight:false});
  assert.match(on,/#c6ff77/);
  assert.doesNotMatch(off,/#c6ff77/);
  assert.match(off,/M1\.00,-1\.00L2\.00,-2\.00/);
  assert.doesNotMatch(off,/M8\.00,-10\.00/);
});

test('clicking a selected trait toggles links off and on; selecting another trait re-enables them',async()=>{
  const {traitHighlightOnClick}=await import('../lab/studio-review.mjs');
  let highlighted=true;
  highlighted=traitHighlightOnClick(true,highlighted);
  assert.equal(highlighted,false);
  highlighted=traitHighlightOnClick(true,highlighted);
  assert.equal(highlighted,true);
  highlighted=traitHighlightOnClick(true,highlighted);
  assert.equal(traitHighlightOnClick(false,highlighted),true);
});
