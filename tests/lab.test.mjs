import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../assets/vendor/three.module.min.js';
import {aircraft, measures, keys, parameters} from '../lab/geometry.mjs';
import {defaults, hover, flatStock, stockDefaults, coefficients, operatingPoint} from '../lab/engineering.mjs';
import {references} from '../lab/references.mjs';
import {buildAirframe} from '../lab/model.mjs';

import {plan} from '../lab/viewer.mjs';
import {lime} from '../lab/hardware.mjs';

test('built-in Lab highlighting can be removed from every adapted part without changing geometry',()=>{
  const paths=aircraft(defaults,{dragonfly:6,owl:1.5,kingfisher:120,honeycomb:3}),before=structuredClone(paths);
  const a=new T.Group(),b=new T.Group();
  assert.deepEqual(buildAirframe(T,a,paths),buildAirframe(T,b,paths,{highlight:false}));
  assert.equal(a.children.length,b.children.length);
  assert(a.children.some(m=>m.material.color.getHex()===lime));
  assert(b.children.every(m=>m.material.color.getHex()!==lime&&m.material.emissiveIntensity!==.42));
  a.children.forEach((m,i)=>{
    assert.deepEqual(m.geometry.attributes.position.array,b.children[i].geometry.attributes.position.array);
    assert.deepEqual(m.userData.sourceIds,b.children[i].userData.sourceIds);
    assert.deepEqual(m.position.toArray(),b.children[i].position.toArray());
  });
  assert.match(plan(paths),/#c0fa65/);
  const neutral=plan(paths,{highlight:false});
  assert.doesNotMatch(neutral,/#c0fa65|#638f42/);
  assert.deepEqual(paths,before);
});

const near=(actual,expected,epsilon=1e-8)=>assert.ok(Math.abs(actual-expected)<epsilon,actual+' != '+expected);
const v=Object.fromEntries(keys.map(k=>[k,parameters[k].value]));
const metrics=(traits,values=defaults)=>measures(aircraft(values,traits));

test('UIUC coefficients are reproduced at each station and never extrapolated',()=>{
  for(const {rows} of Object.values(references)){
    for(const [rpm,ct,cp] of rows)assert.deepEqual(coefficients(rows,rpm),{ct,cp});
    assert.equal(coefficients(rows,rows[0][0]-1),null);
    assert.equal(coefficients(rows,rows.at(-1)[0]+1),null);
    const [a,b]=rows, half=coefficients(rows,(a[0]+b[0])/2);
    near(half.ct,(a[1]+b[1])/2);near(half.cp,(a[2]+b[2])/2);
  }
});

test('isolated thrust and shaft power use rev/s and SI diameter',()=>{
  const r=operatingPoint({...defaults,rpm:4687});
  near(r.thrust,2.40068799629);
  near(r.power,17.5709550058);
  assert.equal(operatingPoint({...defaults,rpm:7500}),null);
});

test('four-disc ideal hover, rotor speed match and independent speed checks',()=>{
  const a=hover(defaults), faster=hover({...defaults,rpm:defaults.rpm*1.2});
  near(a.ideal,37.94680340878);near(a.required,2.083913125);
  near(a.match.thrust,a.required);
  near(a.gap,51.4);near(a.chord75,.0227457);
  near(faster.ideal,a.ideal);near(faster.re75/a.re75,1.2);near(faster.mach/a.mach,1.2);
  near(hover({...defaults,mass:1700}).ideal/a.ideal,2**1.5);
  near(hover({...defaults,diameter:10}).ideal/a.ideal,.9);
});

test('out-of-domain cases suppress only the affected results',()=>{
  for(const spacing of [250,254])assert.equal(hover({...defaults,diameter:10,spacing}).ideal,null);
  assert.equal(hover({...defaults,mass:2000,density:.9}).match,null);
  assert.equal(hover({...defaults,rpm:2000}).reference,null);
  assert.ok(hover({...defaults,rpm:2000}).ideal>0);
});

test('each adaptation changes its own dimensions while keeping the other three constant',()=>{
  const plain=metrics({});
  for(const k of keys){
    const m=metrics({[k]:v[k]});
    for(const other of keys)if(k!==other)assert.deepEqual(m[other],plain[other]);
    assert.notDeepEqual(m[k],plain[k]);
    assert.notDeepEqual(metrics({[k]:parameters[k].min})[k],metrics({[k]:parameters[k].max})[k]);
  }
  const edited=metrics(v);
  assert.ok(edited.dragonfly[0][1]<plain.dragonfly[0][1]);
  assert.ok(edited.owl[0][1]>plain.owl[0][1]);
  near(edited.kingfisher[0][1],102);
  near(plain.honeycomb[0][1],91.98);
  assert.ok(metrics({honeycomb:1}).honeycomb[1][1]>metrics({honeycomb:5}).honeycomb[1][1]);
});

test('flat-sheet counterfactual is independent of the fixed-mass result',()=>{
  const a=metrics({}), b=metrics({dragonfly:6});
  const s=flatStock(defaults,stockDefaults,a,b);
  near(s.removed,(a.dragonfly[0][1]-b.dragonfly[0][1])*.3*1.2);
  assert.ok(s.power<s.control);near(s.control,hover(defaults).ideal);
  assert.equal(flatStock({...defaults,mass:250},{density:3,thickness:6},a,b).power,null);
  assert.equal(flatStock({...defaults,spacing:220},stockDefaults,a,b).power,null);
});

test('all combined studies remain in bounds with circular sweeps and under 120 editable paths',()=>{
  for(const diameter of [9,10])for(const spacing of [220,280,340])for(let n=3;n<=10;n++){
    const paths=aircraft({diameter,spacing},{...v,dragonfly:n,kingfisher:136,honeycomb:1,owl:3});
    assert.ok(paths.length<=120);
    const circles=paths.filter(p=>p.lab.kind==='sweep');
    assert.equal(circles.length,4);
    const centre=circles.map(({pts:[a,b]})=>{
      near(b.x-a.x,diameter*25.4);near(a.y-b.y,diameter*25.4);
      return [(a.x+b.x)/2,(a.y+b.y)/2];
    });
    near(Math.abs(centre[0][1]-centre[2][1]),spacing);
    for(const p of paths){
      assert.ok(p.pts.every(pt=>pt.x>0&&pt.y>0&&pt.x<900&&pt.y<700));
      if(p.kind==='pen')assert.deepEqual(p.pts[0],p.pts.at(-1));
    }
  }
});

test('3D model keeps valid openings and links every solid to the editable curves',()=>{
  for(const diameter of [9,10])for(const spacing of [220,340]){
    const paths=aircraft({diameter,spacing},{...v,dragonfly:10,honeycomb:1}).map((p,i)=>({...p,id:i}));
    const g=new T.Group();
    assert.deepEqual(buildAirframe(T,g,paths),[]);
    const ids=new Set(g.children.flatMap(m=>m.userData.sourceIds));
    for(const p of paths)if(p.lab.kind!=='sweep')assert.ok(ids.has(p.id));
    for(const m of g.children){
      assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));
      assert.ok(m.geometry.attributes.normal.array.every(Number.isFinite));
    }
    const hole=paths.find(p=>p.lab.kind==='opening');
    for(const pt of hole.pts)pt.x+=500;
    assert.deepEqual(buildAirframe(T,new T.Group(),paths),[hole]);
  }
});
