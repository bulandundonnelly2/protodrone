import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerGuide} from '../lab/trace-contour.mjs';
import {requestStudy,readStudies,reusePrimaryStudy} from '../lab/trace-study.mjs';
import {geometryGuides} from '../lab/trace-geometry.mjs';
import {traceIds} from '../lab/transfer.mjs';

// Analytic boundaries let us measure accuracy independently of the noisy
// input points. These fixtures exercise registration, not animal recognition.
const width=640,height=480;
const tail={subject:'Cat',feature:'Trailing tail contour'};
const feet={subject:'Grey seal',feature:'Paired hind flippers'};
function fixture(pair,seed=0,gap=false){
  const data=new Uint8ClampedArray(width*height*4);
  const centres=pair?[250,390]:[230+seed*15],tip=344+seed*9,r=pair?55:32;
  const point=(c,u,v)=>pair?[c+u,v]:[v+125,c-u];
  const truth=[],lines=[];
  for(const c of centres){
    for(let x=0;x<width;x++)for(let y=0;y<height;y++){
      const [u,v]=pair?[x-c,y]:[c-y,x-125];
      const inside=Math.hypot(u,Math.max(0,v-tip))<=r&&!(gap&&v>120&&v<230);
      if(inside){
        // Stripes of higher contrast than the actual perimeter.
        const i=(y*width+x)*4,a=(Math.cos(v*.32+u*.16+seed)>0?195:80);
        data[i]=data[i+1]=data[i+2]=a;
      }
    }
    const q=[];
    for(let v=40;v<tip;v+=2)q.push(point(c,-r,v));
    for(let i=0;i<=90;i++)q.push(point(c,-r*Math.cos(i*Math.PI/90),tip+r*Math.sin(i*Math.PI/90)));
    for(let v=tip-2;v>=40;v-=2)q.push(point(c,r,v));
    truth.push(q);
    lines.push(q.filter((_,i)=>i%12===0||i===q.length-1).map((p,i)=>
      p.map((x,k)=>Math.round((x+7*Math.sin(i*1.7+k+seed)+3)*1000/(k?height:width)))));
  }
  return {pixels:{width,height,data},guide:{lines},truth};
}
function p95(a,b){
  // Sample both polylines at one pixel intervals, including the end caps.
  const distances=[];
  let next=0;
  for(let i=1;i<a.length;i++){
    const [x,y]=a[i-1],dx=a[i][0]-x,dy=a[i][1]-y,len=Math.hypot(dx,dy);
    for(;next<len;next++){
      const u=x+dx*next/len,v=y+dy*next/len;
      let nearest=Infinity;
      for(let j=1;j<b.length;j++){
        const [l,h]=b[j-1],du=b[j][0]-l,dv=b[j][1]-h;
        const t=Math.max(0,Math.min(1,((u-l)*du+(v-h)*dv)/(du*du+dv*dv||1)));
        nearest=Math.min(nearest,(u-l-t*du)**2+(v-h-t*dv)**2);
      }
      distances.push(Math.sqrt(nearest));
    }
    next-=len;
  }
  return distances.sort((x,y)=>x-y)[Math.ceil(.95*distances.length)-1];
}
for(const pair of [false,true])test((pair?'Separated flippers':'Striped tails')+' stay on their boundaries in three fixtures',()=>{
  for(let seed=0;seed<3;seed++){
    const {guide,pixels,truth}=fixture(pair,seed);
    const fitted=registerGuide(guide,pair?feet:tail,pixels);
    assert.equal(fitted?.lines.length,truth.length);
    fitted.lines.forEach((q,i)=>{
      assert.ok(q.length<=96);
      const line=q.map(([x,y])=>[x*width/1000,y*height/1000]);
      for(const error of [p95(line,truth[i]),p95(truth[i],line)]){
        assert.ok(error<=height*.01,'95th percentile error '+error.toFixed(2)+' px');
      }
      if(pair)assert.ok(line.every(([x])=>i?x>320:x<320));
    });
  }
});
test('no suggested stroke bridges a missing perimeter or duplicates a flipper',()=>{
  const {guide,pixels}=fixture(true);
  const [one]=guide.lines;
  assert.equal(registerGuide({lines:[one]},feet,pixels),null);
  assert.equal(registerGuide({lines:[one,one]},feet,pixels),null);
  assert.equal(registerGuide(guide,tail,pixels),null);
  assert.equal(registerGuide(guide,{...feet,feature:'Curved spine arch'},pixels),null);
  const broken=fixture(false,0,true);
  assert.equal(registerGuide(broken.guide,tail,broken.pixels),null);
});
test('requests share one in-flight render per project and abort superseded views',async t=>{
  const requests=[];
  t.mock.method(globalThis,'fetch',(_,options)=>new Promise((_,reject)=>{
    requests.push(JSON.parse(options.body));
    options.signal.addEventListener('abort',()=>reject(options.signal.reason));
  }));
  const a=new AbortController(),b=new AbortController(),c=new AbortController();
  const book={},spec={...tail,key:'cat',angle:'auto'};
  const one=requestStudy(book,spec,a.signal),two=requestStudy(book,spec,b.signal);
  const other=requestStudy({},spec,c.signal);
  assert.equal(requests.length,2);
  a.abort();
  const next=requestStudy(book,{...feet,angle:'overhead',key:'seal'},b.signal);
  assert.equal(requests.length,3);
  assert.deepEqual(requests[0],{...tail,angle:'auto'});
  b.abort();c.abort();
  for(const p of [one,two,other,next])await assert.rejects(p,{name:'AbortError'});
});
test('study revisions and edited coordinates round trip without upgrading legacy data',()=>{
  const legacy={...feet,angle:'auto',key:'old',kind:'gemini-study',model:'gemini-test',edited:true,
    image:'data:image/jpeg;base64,AAAA',aspect:4/3,guide:{label:'Flippers',rule:'Sweep back',lines:fixture(true).guide.lines}};
  const list=[legacy,{...legacy,key:'new',revision:2},{...legacy,key:'hidden',guide:null,edited:false,issue:'unsuitable',revision:1}];
  assert.deepEqual(readStudies(JSON.parse(JSON.stringify(list))),list);
});
test('only present, non-construction links from this quality reach Apply',()=>{
  const ctx={study:{},trait:{aiPathIds:[9,10,11,13],manualPathIds:[15]}};
  const view={paths:[{id:9},{id:10,formIntent:{type:'construction'}},{id:11,lab:{kind:'sweep'}},{id:15},{id:17}]};
  assert.deepEqual([...traceIds(ctx,view)],[9,15]);
  assert.equal(traceIds({...ctx,trait:{}},view).size,0);
});

const toGuide=q=>q.map(([x,y])=>[Math.round(x*1000/width),Math.round(y*1000/height)]);
const toPixels=q=>q.map(([x,y])=>[x*width/1000,y*height/1000]);

function webbedPair(outer=205){
  const data=new Uint8ClampedArray(width*height*4);
  const truth=[],lines=[];
  // Both feet join the same torso. One has a dark outer edge, the other
  // has bright ribs that could be mistaken for an edge. The water varies.
  const rim=[[outer,115],[196,158],[170,210],[134,264],[111,310],[110,335],
    [121,346],[146,336],[160,365],[175,335],[195,365],[210,338],[232,368],
    [242,344],[264,360],[279,348],[276,311],[255,240],[252,187],[259,144]];
  const mirror=([x,y])=>[width-x,y];
  truth.push(rim,rim.map(mirror).reverse());
  const body=[[outer,0],...truth[0],[291,144],[320,186],[349,144],...truth[1],[width-outer,0]];
  for(let y=0;y<height;y++){
    const cuts=[];
    for(let i=1;i<body.length;i++){
      const [x0,y0]=body[i-1],[x1,y1]=body[i];
      if((y0<=y)!==(y1<=y))cuts.push(x0+(x1-x0)*(y-y0)/(y1-y0));
    }
    cuts.sort((a,b)=>a-b);
    for(let x=0;x<width;x++){
      const water=55+20*Math.sin((x+y)/40),ink=x<320?(x%40<6?210:112):15;
      const inside=cuts.filter(u=>u<=x).length%2;
      data.set(inside?[ink,ink+3,ink+5,255]:[2,water,water+10,255],(y*width+x)*4);
    }
  }
  for(const [i,edge] of truth.entries()){
    // Input misses the notches and starts on an internal seam.
    lines.push(toGuide(edge.map(([x,y])=>[x,y>=332?348:y])
      .map(([x,y],j)=>j===0&&!i?[x+32,y]:[x,y])));
  }
  return {pixels:{data,width,height},guide:{lines},truth};
}

test('webbing keeps its tips and gaps against variable water in either direction',()=>{
  const {pixels,guide,truth}=webbedPair();
  for(const input of [guide.lines,guide.lines.map(q=>q.toReversed()).reverse()]){
    const fit=registerGuide({lines:input},feet,pixels);
    assert.equal(fit?.lines.length,2);
    const sides=fit.lines.map(toPixels).sort((a,b)=>a[0][0]-b[0][0]);
    sides.forEach((line,i)=>{
      assert.ok(line.length<=96);
      assert.ok(p95(line,truth[i])<=height*.01);
      assert.ok(p95(truth[i],line)<=height*.01);
      // Check every fingertip independently of the overall score.
      for(const [x,y] of truth[i].filter(p=>p[1]>=360)){
        assert.ok(line.some(([a,b])=>Math.hypot(a-x,b-y)<7));
      }
      assert.ok(line.every(([x])=>i?x>355:x<285));
    });
  }
});

test('short flipper guides reach the bend where each outer edge meets the torso',()=>{
  const {pixels,guide}=webbedPair(220);
  // Each end falls short by about a third of the first segment.
  guide.lines[0][0]=toGuide([[212,129]])[0];
  guide.lines[1][guide.lines[1].length-1]=toGuide([[width-212,129]])[0];
  for(const lines of [guide.lines,guide.lines.map(q=>q.toReversed()).reverse()]){
    const fit=registerGuide({lines},feet,pixels);
    assert.equal(fit?.lines.length,2);
    const ends=fit.lines.map(toPixels).flatMap(line=>[line[0],line.at(-1)]);
    for(const x of [220,width-220]){
      assert.ok(ends.some(([u,v])=>Math.hypot(u-x,v-115)<5));
    }
  }
});

test('reject a duplicate, a missing foot or a line crossing a water gap',()=>{
  const {pixels,guide}=webbedPair();
  const [a,b]=guide.lines;
  assert.equal(registerGuide({lines:[a,a.toReversed()]},feet,pixels),null);
  assert.equal(registerGuide({lines:[a,[...b.slice(0,4),...a.slice(4)]]},feet,pixels),null);
  for(let y=220;y<276;y++)for(let x=340;x<width;x++)pixels.data.set([2,60,70,255],4*(y*width+x));
  assert.equal(registerGuide(guide,feet,pixels),null);
});

test('a body arch stops where a darker limb rises from the back',()=>{
  const data=new Uint8ClampedArray(width*height*4);
  const boundary=x=>180+80*Math.sin((x-80)*Math.PI/480);
  const end=490;
  const arc=Array.from({length:42},(_,i)=>[80+i*10,boundary(80+i*10)]);
  const limb=x=>boundary(end)-(x-end)*2.2;
  for(let x=0;x<width;x++)for(let y=0;y<height;y++){
    const ink=y<(x<=end?boundary(x):limb(x))?190:x<=end?132:12;
    data.set([ink,ink,ink,255],(y*width+x)*4);
  }
  const estimate=toGuide([...arc,[499,limb(499)],[508,limb(508)],[517,limb(517)]]);
  const guide=registerGuide({lines:[estimate]},{subject:'Grey seal',feature:'Body arch'},{data,width,height});
  const line=toPixels(guide.lines[0]);
  assert.ok(Math.abs(line.at(-1)[0]-end)<10);
  assert.ok(p95(arc,line)<height*.01&&p95(line,arc)<height*.01);
});

test('short backwards hooks at either end of a tail do not enter the fur',()=>{
  const {pixels,truth:[edge]}=fixture(false);
  const points=edge.filter((p,i)=>i%12===0||i===edge.length-1);
  // Both terminal segments turn back and end inside the tail.
  const hooked=toGuide([[186,240],...points,[190,223]]);
  for(const line of [hooked,hooked.toReversed()]){
    const fit=registerGuide({lines:[line]},tail,pixels);
    assert.equal(fit?.lines.length,1);
    const actual=toPixels(fit.lines[0]);
    for(const [x,y] of [actual[0],actual.at(-1)]){
      assert.ok(Math.abs(x-165)<6);
      assert.ok(Math.abs(Math.abs(y-230)-32)<5);
    }
    assert.ok(p95(edge,actual)<height*.01&&p95(actual,edge)<height*.01);
  }
});

test('a tail stops at its base even when a sharp body edge continues below it',()=>{
  const {pixels,truth:[edge]}=fixture(false);
  for(let y=262;y<height;y++)for(let x=0;x<=165;x++){
    pixels.data.set([152,152,152,255],4*(y*width+x));
  }
  const points=edge.filter((_,i)=>i%12===0||i===edge.length-1);
  const estimate=toGuide([[165,284],[165,273],...points]);
  for(const line of [estimate,estimate.toReversed()]){
    const fit=registerGuide({lines:[line]},tail,pixels);
    assert.equal(fit?.lines.length,1);
    const actual=toPixels(fit.lines[0]);
    for(const [x,y] of [actual[0],actual.at(-1)]){
      assert.ok(Math.hypot(x-165,Math.abs(y-230)-32)<10);
    }
    assert.ok(p95(edge,actual)<height*.01&&p95(actual,edge)<height*.01);
  }
});


test('primary AI inspiration is reused without a new render; real photos are not promoted',async t=>{
 globalThis.Image=class {naturalWidth=800;naturalHeight=600;async decode(){}};
 t.after(()=>delete globalThis.Image);
 const spec={subject:'Shark',feature:'Body outline',key:'shark',angle:'auto'};
 const reference={license:'AI-generated reference (Gemini)',image:'data:image/jpeg;base64,AAAA'};
 const study=await reusePrimaryStudy(reference,spec);
 assert.equal(study.image,reference.image);assert.equal(study.reused,true);assert.equal(study.aspect,4/3);
 assert.equal(readStudies([study])[0].reused,true);
 assert.equal(await reusePrimaryStudy({...reference,license:'CC BY 4.0'},spec),null);
});
test('construction guides describe the trace plane, not unrelated geometry',()=>{
 const g=geometryGuides([[[100,200],[200,200],[300,200],[400,200]]]);
 assert.equal(g.angle,0);assert.deepEqual(g.axis,[[100,200],[400,200]]);
 assert.equal(geometryGuides([[[100,100],[100,200],[200,200],[200,100]]]),null);
});
