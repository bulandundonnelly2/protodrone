import {test} from 'node:test';
import assert from 'node:assert/strict';
import analyse from '../api/analyse.js';
import {cleanGuide,guideFor,guidePoint,simplify} from '../lab/photo-guide.mjs';
import {narrative,photo,principle,linkedIds} from '../lab/transfer.mjs';
import {planView} from '../lab/studio-report.mjs';
import {comparison} from '../lab/comparison.mjs';
import {studyControls,trial,metrics} from '../lab/experiments.mjs';

const guide={label:'Slender abdomen',rule:'Extend the centreline',lines:[[[100,700],[300,540],[600,300]]]};
const trait={key:'sample',quality:'Functional geometry',feature:'Slender abdomen',guide,aiPathIds:[12],manualPathIds:[15]};
const ref={english:'Damselfly',image:'data:image/png;base64,AAAA'};
const context={study:{},trait,ref};
const view={paths:[{id:12},{id:15},{id:21}],samples:[[[0,0],[0,50]],[[10,0],[10,50]],[[99,0],[99,50]]]};

test('photo coordinates are finite, bounded and draw a real stroke',()=>{
  for(const lines of [[],[[[1,1]]],[[[0,0],[1,1]]],[[[1,2],[NaN,3]]],[[['4',5],[100,100]]],
    [[[0,4],[900,1001]]],[[[-1,4],[400,25]]],[Array(97).fill([300,200])]]){
    assert.equal(cleanGuide({lines}),null);
  }
  const valid=cleanGuide({label:' x ',lines:[null,...Array(12).fill([[0,.25],[33.6,1000]])]});
  assert.equal(valid.lines.length,7);
  assert.deepEqual(valid.lines[0],[[0,0],[34,1000]]);
  assert.equal(valid.label,'x');
  assert.deepEqual(simplify([[0,0],[4,1],[10,0],[10,10]],2),[[0,0],[10,0],[10,10]]);
});

test('per-trait corrections survive a JSON round trip and can hide a suggestion',()=>{
  assert.deepEqual(guidePoint(trait),{x:.3,y:.54});
  const corrected=JSON.parse(JSON.stringify({...trait,notes:{photoGuide:{lines:[[[10,60],[70,140]]]}}}));
  assert.deepEqual(guidePoint(corrected),{x:.04,y:.1});
  assert.equal(narrative({...context,trait:corrected}).origin,'Saved trace');
  corrected.notes.photoGuide={hidden:true};
  assert.equal(guideFor(corrected),null);
  assert.deepEqual(guideFor(trait),guide);
});

test('a custom source, its abstraction and its linked plan are distinct',()=>{
  const n=narrative(context),ids=linkedIds(context,view);
  assert.equal(n.name,'Damselfly');
  assert.equal(n.rule,guide.rule);
  assert.equal(n.origin,'Suggested trace');
  assert.match(photo(n),/M100 700L300 540L600 300/);
  n.aspect=2;
  const diagram=principle(n,view,ids);
  assert.match(diagram,/pd-abstract/);
  assert.match(diagram,/M16 137.6L304 22.4/);
  assert.doesNotMatch(diagram,/pd-plan/);
  const plan=planView(view,ids);
  assert.match(plan,/pd-plan/);
  assert.equal(plan.match(/#c6ff77/g).length,2);
  assert.deepEqual([...ids],[12,15]);
});

test('missing guides never fabricate anatomical marks or links',()=>{
  const n=narrative({...context,trait:{...trait,guide:undefined}});
  assert.ok(n.canEdit);
  assert.doesNotMatch(photo(n),/<svg|<i style/);
  assert.match(principle(n,view,new Set([12])),/from linked sketch curves/);
  assert.match(principle(n,view,new Set()),/link it to your sketch/);
  assert.ok(!narrative({...context,ref:{}}).canEdit);
});

test('a zero-influence comparison removes only the selected detail and keeps the accepted copy intact',()=>{
  const paths=[12,21].map(id=>({kind:'line',pts:[{x:id,y:0},{x:id,y:10}],id,bioLayer:true}));
  const sample=paths=>({samples:paths.map(p=>p.pts.map(v=>[v.x,v.y]))});
  const ctx={trait,study:{traits:[trait],original:paths,build:sample},comparison:comparison(paths),
    accepted:{paths,...sample(paths)},book:{}};
  const controls=studyControls(ctx),values=Object.fromEntries(controls.map(c=>[c.key,100]));
  const before=trial(ctx,controls,{...values,[controls[0].key]:0});
  assert.deepEqual(before.paths.map(p=>p.id),[21]);
  assert.deepEqual(trial(ctx,controls,values).paths.map(p=>p.id),[12,21]);
  const row=metrics(ctx,before,controls[0],{box:{w:0}}).find(r=>r[0]==='Overall width');
  assert.deepEqual(row,['Overall width',0,'u']);
});

test('discovery and explicit re-tracing use the same validated photo coordinates',async t=>{
  const key=process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY='fixture';
  t.after(()=>{if(key===undefined)delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=key});
  const calls=[];
  let response={qualities:[trait],visualQualities:[{...trait,translation:'Taper the form'}]};
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    calls.push(JSON.parse(opts.body));
    return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify(response)}]}}]})};
  });
  const request=(mode,image=ref.image)=>analyse({body:{mode,topic:trait.feature,image},headers:{},method:'POST'},
    {setHeader(){},status(code){this.code=code;return this},json(data){return {status:this.code||200,data}}});
  const {data}=await request('qualities');
  assert.deepEqual(data.qualities[0].guide,guide);
  assert.deepEqual(data.visualQualities[0].guide,guide);
  response={guide};
  assert.deepEqual((await request('trace')).data,{guide});
  assert.match(calls[1].system_instruction.parts[0].text,/original photograph/i);
  response={guide:{lines:[[[1,2],[1200,44]]]}};
  assert.deepEqual((await request('trace')).data,{guide:null});
  assert.equal((await request('trace','')).status,400);
  assert.equal(calls.length,3);
});
