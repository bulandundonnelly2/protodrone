import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerGuide} from '../lab/trace-contour.mjs';
import {requestStudy,readStudies} from '../lab/trace-study.mjs';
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
