import {test} from 'node:test';
import assert from 'node:assert/strict';
import {aircraft,measures} from '../lab/geometry.mjs';
import {buildAirframe} from '../lab/model.mjs';
import * as T from '../assets/vendor/three.module.min.js';
import {defaults,stockDefaults} from '../lab/engineering.mjs';
import {comparison} from '../lab/comparison.mjs';
import {analyse,explode,readBook,sampleOutline} from '../lab/design-checks.mjs';
import {labPlan,metrics,trial,studyControls,geometryKey,resultsCSV} from '../lab/experiments.mjs';

const book=readBook({scale:1});
const plan=(traits={dragonfly:6},settings={})=>labPlan(aircraft({...defaults,...settings},traits));
const check=paths=>analyse({paths,samples:paths.map(sampleOutline)},book);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b);
test('clearance uses moved sweep centres, isolates disconnected hubs, and measures touch as a conflict',()=>{
  const {paths}=plan();
  const initial=check(paths);
  near(initial.pair.gap,51.4);
  assert.equal(initial.discs.length,4);
  assert.equal(initial.links.loose.length,0);
  assert.deepEqual(initial.warnings,[]);
  for(const p of paths)if(p.lab.assembly==='motor1')for(const q of p.pts)q.y-=87;
  const moved=check(paths);
  near(moved.pair.gap,-35.6);
  assert.deepEqual(moved.links.loose.map(g=>g.key),['lab-motor1']);
  assert.deepEqual(moved.warnings.map(w=>w.key),['gap','links']);
  assert.equal(analyse(plan({}, {spacing:228.6}),book).warnings[0].key,'gap');
});
test('rejected or overlapping openings are excluded equally in the mesh and the report',()=>{
  const {paths}=plan();
  const initial=check(paths);
  const holes=paths.filter(p=>p.lab.kind==='opening');
  holes[1].pts=structuredClone(holes[0].pts);
  for(const q of holes[3].pts)q.x+=400;
  const changed=check(paths);
  const group=new T.Group();
  const rejected=buildAirframe(T,group,paths);
  assert.equal(rejected.length,2);
  assert.deepEqual(changed.cuts.invalid,rejected.map(p=>p.id));
  assert.ok(changed.cuts.removed<initial.cuts.removed);
  assert.equal(changed.warnings[0].key,'cuts');
});
test('A/B isolates the chosen adaptation even when the deck and arms are both perforated',()=>{
  const ctx={traits:{dragonfly:6,honeycomb:2},book,state:{stock:stockDefaults,inputs:defaults}};
  const controls=studyControls(ctx);
  const stats=n=>metrics(ctx,trial(ctx,controls,{...ctx.traits,dragonfly:n}),controls[0]);
  const a=stats(6),b=stats(10);
  near(a[0][1],measures(aircraft(defaults,{dragonfly:6})).dragonfly[0][1]);
  assert.equal(a[2][1].toFixed(2),'39.91');
  assert.equal((b[2][1]-a[2][1]).toFixed(2),'2.42');
  assert.equal(a[3][1].toFixed(2),'3.40');
  assert.equal(b[3][1].toFixed(2),'2.37');
  assert.equal(metrics(ctx,trial(ctx,controls,{honeycomb:2}),controls[0])[2][1],0);
  assert.equal(analyse(plan({dragonfly:10}),readBook({minimum:3})).warnings.length,0);
  assert.equal(analyse(plan({dragonfly:10}),readBook({minimum:3,scale:1})).warnings[0].key,'wall');
});
test('partial mass budgets are explicit, and follow the same part when cut count changes',()=>{
  const input=readBook({masses:{'lab-motor1':10,'lab-motor2':30,'lab-hull':-50}});
  assert.equal(analyse(plan(),book).centre,null);
  for(const cells of [3,10]){
    const stats=analyse(plan({dragonfly:cells}),input);
    assert.equal(stats.centre.mass,40);assert.equal(stats.centre.known,2);
    near(stats.centre.x,85);near(stats.centre.y,-140);
  }
  const unknown=check([{kind:'line',id:5,pts:[{x:12,y:13},{x:2,y:9}]}]);
  assert.equal(unknown.pair,null);assert.equal(unknown.links,null);
});
test('per-feature previews only change saved offsets or linked layers, and part resizing moves every stroke together',()=>{
  const paths=plan({dragonfly:6,honeycomb:2}).paths;
  const modules=traits=>traits.map(t=>({quality:t,aiPathIds:paths.filter(p=>p.lab.trait===t).map(p=>p.id)}));
  const traits=modules(['dragonfly','honeycomb']);
  const build=list=>({samples:list.map(sampleOutline)});
  const ctx={study:{original:paths,build,traits},accepted:{paths,...build(paths)},trait:traits[0],comparison:comparison(paths)};
  const controls=studyControls(ctx);
  const values=Object.fromEntries(controls.map(c=>[c.key,c.value]));
  const key=geometryKey(paths);
  const result=trial(ctx,controls,{...values,'trait-0':60});
  assert.notEqual(key,geometryKey(result.paths));
  for(const [i,p] of paths.entries()){
    if(p.lab.kind!=='opening'||p.lab.part==='deck')assert.deepEqual(p,result.paths[i]);
    else assert.notDeepEqual(p,result.paths[i]);
  }
  const scaled=trial(ctx,controls,{...values,'lab-arm0':110});
  assert.equal(check(scaled.paths).cuts.invalid.length,0);
  assert.deepEqual(scaled.paths.filter(p=>p.lab.part!=='arm0'),paths.filter(p=>p.lab.part!=='arm0'));
  assert.equal(geometryKey(paths),key);
  const stats=check(paths),shifts=explode(stats.groups);
  for(const group of stats.groups)assert.ok(group.ids.every(id=>shifts.get(id)===shifts.get(group.ids[0])));
  assert.deepEqual(shifts.get(paths.find(p=>p.lab.kind==='hull').id),[0,0,0]);
});
test('overlapping trait links have a single owner, and applied offsets remain reversible',()=>{
  const paths=[{id:7,kind:'line',pts:[{x:12,y:13},{x:10,y:11}],bioOffset:[[6,0],[4,0]]}];
  const trait={quality:'Taper',aiPathIds:[7]},traits=[trait,{quality:'Second link',manualPathIds:[7]}];
  const ctx={study:{original:paths,traits},accepted:{paths},trait,comparison:comparison(paths)};
  assert.equal(studyControls(ctx).filter(c=>c.trait).length,1);
  const weighted=ctx.comparison.at(100,new Map([[7,50]]));
  assert.equal(weighted[0].pts[0].x,9);
  assert.equal(comparison(weighted).at(0)[0].pts[0].x,6);
});
test('portable test data are bounded, and CSV escapes quoting and spreadsheet formulas',()=>{
  const row={metric:'=1+2',reading:'-2',conditions:'load, "a"'};
  const restored=readBook({minimum:-1,scale:Infinity,results:Array(85).fill(row),masses:{bad:10}});
  assert.equal(restored.results.length,80);
  assert.equal(restored.minimum,2);assert.equal(restored.scale,null);assert.deepEqual(restored.masses,{});
  const csv=resultsCSV(restored.results);
  assert.ok(csv.includes('"\'=1+2","-2"'));assert.ok(csv.includes('"load, ""a"""'));
});

test('changing an imported blade edge updates its measurement while other components stay fixed',()=>{
  const state={focus:'owl',pins:['dragonfly'],inputs:defaults,values:{owl:2,dragonfly:6}};
  const original=plan(state.values).paths;
  for(const p of original)p.dnaBatches=[25];
  const trait={quality:'Serrated blades',referenceId:'lab-owl',
    aiPathIds:original.filter(p=>p.lab.trait==='owl').map(p=>p.id)};
  const build=paths=>({samples:paths.map(sampleOutline)});
  const ctx={book,study:{original,build,traits:[trait]},accepted:{paths:original,...build(original)},
    trait,comparison:comparison(original,[{id:25,labState:state}])};
  const controls=studyControls(ctx);
  const a=Object.fromEntries(controls.map(c=>[c.key,c.value]));
  const before=metrics(ctx,trial(ctx,controls,a),controls[0]);
  const edited=trial(ctx,controls,{...a,'trait-0':40});
  const after=metrics(ctx,edited,controls[0]);
  assert.equal(before[0][0],'First blade edge');
  assert.ok(after[0][1]<before[0][1]);
  assert.equal(edited.paths.filter(p=>p.lab.kind==='opening').length,24);
  near(analyse(edited,book).pair.gap,51.4);
});
