import {test} from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/study.js';
import {studySpec,storeStudy,locateStudy,snapLine,isStudy} from '../lab/trace-study.mjs';
import {alignContour,frame,studyArt} from '../lab/trace-geometry.mjs';
import {readBook} from '../lab/design-checks.mjs';
import {narrative,photo} from '../lab/transfer.mjs';

const input={ref:{english:'Grey seal',image:'data:image/jpeg;base64,AAAA',name:'Private original.jpg'},
  trait:{key:'feature12',referenceId:'R0',traceLabel:'Rear flipper silhouette',
    feature:'Curled caudal fin-flipper assembly',translation:'Confidential sketch notes',aiPathIds:[3]}};
const spec=studySpec(input,{});
const line=[[50,780],[270,200],[490,100],[635,530],[660,760]];
const guide={label:'Outer edge',rule:'Follow the curve',lines:[line]};
const study={...spec,kind:'gemini-study',model:'gemini-3.1-flash-image',
  image:'data:image/jpeg;base64,BBBB',aspect:1.4,guide,edited:true};

test('a folded seal is given a new view of the paired feet without passing the original to image generation',async t=>{
  assert.equal(spec.subject,'Grey seal');
  assert.match(spec.feature,/Paired hind flippers/);
  assert.doesNotMatch(spec.feature,/curled|caudal/i);
  assert.equal(studySpec({ref:{name:'Personal filename'},trait:{quality:'Studio sketch'}},{}).subject,'');
  assert.equal(studySpec({ref:{english:'Seal'},trait:{feature:'Foreflipper'}},{}).feature,'Foreflipper');
  const bodyTrait=studySpec({...input,trait:{traceLabel:'Fusiform taper',feature:'From mid-torso down to the base of the hind flippers'}},{});
  assert.match(bodyTrait.feature,/^Fusiform taper/);
  assert.notEqual(spec.key,bodyTrait.key);
  const key=process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY='fixture';
  t.after(()=>{if(key===undefined)delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=key});
  const calls=[];
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    calls.push(JSON.parse(opts.body));
    const inlineData={mimeType:'image/png',data:'c3R1ZHk='};
    return {ok:true,json:async()=>({candidates:[{content:{parts:[{inlineData}]}}]})};
  });
  const send=(body,headers={})=>handler({body,method:'POST',headers},{
    headers:{},setHeader(k,v){this.headers[k]=v},status(code){this.code=code;return this},
    json(){return this.code},send(image){return {image,headers:this.headers}}
  });
  const {subject,feature,angle}=spec,body={subject,feature,angle};
  assert.equal(await send({...body,image:input.ref.image}),400);
  assert.equal(await send({...body,paths:[line]}),400);
  assert.equal(await send({...body,angle:'__proto__'}),400);
  assert.equal(await send(body,{'sec-fetch-site':'cross-site'}),403);
  assert.equal(calls.length,0);
  const [one,two]=await Promise.all([send(body),send(body)]);
  assert.equal(calls.length,1);
  assert.equal(one.image.toString(),'study');
  assert.equal(calls[0].generationConfig.candidateCount,1);
  assert.equal(calls[0].generationConfig.imageConfig.aspectRatio,'4:3');
  assert.equal(two.headers['Content-Type'],'image/png');
  assert.match(one.headers['X-Study-Model'],/^gemini-/);
  assert.deepEqual(calls[0].generationConfig.responseModalities,['IMAGE']);
  const parts=calls[0].contents[0].parts;
  assert.deepEqual(Object.keys(parts[0]),['text']);
  assert.match(parts[0].text,/overhead/);
  assert.match(parts[0].text,/water between the tips/);
  assert.doesNotMatch(JSON.stringify(calls),/Confidential|Private|AAAA|feature12|sketch|drone|inline_data/);
  await send({...body,feature:bodyTrait.feature});
  assert.match(calls[1].contents[0].parts[0].text,/entire body/);
  assert.doesNotMatch(calls[1].contents[0].parts[0].text,/water between the tips/);
  await send({...body,subject:'Cat',feature:'Trailing tail contour'});
  assert.match(calls[2].contents[0].parts[0].text,/lateral profile.*attachment.*rounded tip.*legs/i);
  await send({...body,feature:'Body arch · Curve reaching the hind flippers'});
  assert.match(calls[3].contents[0].parts[0].text,/lateral profile.*entire body/i);
  assert.doesNotMatch(calls[3].contents[0].parts[0].text,/overhead/);
  for(const feature of ['crescent outline','curved spine arch','dorsal torso contour']){
    await send({...body,feature},{'x-real-ip':'fixture-body'});
    assert.match(calls.at(-1).contents[0].parts[0].text,/lateral profile.*entire body/i);
  }
});

test('no legacy photo, pasted link or untyped study can open the trace viewer or trigger location',async()=>{
  for(const original of [input.ref,{...study,kind:'reference'},{...study,model:''},
    {...study,image:'https://example.org/a.jpg'},{...study,aspect:NaN}]){
    assert.ok(!isStudy(original));
    assert.equal(studyArt(original),'');
    await assert.rejects(locateStudy(original),/Generate a study first/);
  }
  assert.doesNotMatch(photo(narrative({study:{},...input})),/<svg|<path/);
  const svg=studyArt(study);
  assert.match(svg,/viewBox="0 0 1400 1000"/);
  assert.match(svg,/M70 780/);
  assert.doesNotMatch(svg,/AAAA/);
});
test('each feature keeps one study on save, with new images replacing the previous lines',()=>{
  const book=readBook({studies:[input.ref]});
  assert.deepEqual(book.studies,[]);
  storeStudy(book,study);
  const saved=readBook(JSON.parse(JSON.stringify(book)));
  assert.deepEqual(saved.studies,[study]);
  storeStudy(saved,{...study,angle:'overhead',image:'data:image/jpeg;base64,DDDD',guide:null});
  assert.equal(saved.studies.length,1);
  assert.equal(saved.studies[0].guide,null);
  assert.equal(book.studies[0].guide,guide);
  for(let i=0;i<25;i++)storeStudy(saved,{...study,key:'another'+i});
  assert.equal(saved.studies.length,24);
});
test('the same contour can rotate and scale into a linked path, but unrelated lines and construction geometry are ignored',()=>{
  const sample=line.map(([x,y])=>[120-y*.25,60-x*study.aspect*.25]).reverse();
  const view={paths:[{id:3},{id:4},{id:5,formIntent:{type:'construction'}},{id:6,lab:{kind:'sweep'}}],
    samples:[sample,[[0,0],[50,0]],sample,sample]};
  const fit=alignContour(study,view,new Set([3,4]));
  assert.equal(fit.id,3);
  assert.ok(Math.abs(fit.scale-.25)<.000001);
  assert.ok(Math.abs(fit.angle-90)<.000001);
  assert.ok(fit.error<.00001);
  assert.equal(alignContour(study,view,new Set([4,5,6])),null);
  assert.equal(alignContour(study,view,new Set()),null);
  const target=frame([fit.line],1400,1000);
  for(const [x,y] of fit.line){
    assert.ok(x*target.scale+target.x>=0&&x*target.scale+target.x<=1400);
    assert.ok(y*target.scale+target.y>=0&&y*target.scale+target.y<=1000);
  }
});
test('registration rejects blank pixels and gently corrects a visible contour',()=>{
  const pixels={width:640,height:480,data:new Uint8ClampedArray(4*640*480)};
  const estimate=[[200,510],[400,510],[600,510],[800,510]];
  assert.equal(snapLine(estimate,pixels),null);
  pixels.data.fill(150,4*640*240);
  const adjusted=snapLine(estimate,pixels);
  assert.ok(adjusted.length>=estimate.length);
  assert.ok(adjusted.every(([,y])=>Math.abs(y-500)<5));
});


test('primary design studies request accurate, readable anatomy, not invented drone geometry',async t=>{
 const key=process.env.GEMINI_API_KEY;process.env.GEMINI_API_KEY='fixture';
 t.after(()=>{if(key===undefined)delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=key});
 let prompt;
 t.mock.method(globalThis,'fetch',async(url,opts)=>{prompt=JSON.parse(opts.body).contents[0].parts[0].text;return {ok:true,json:async()=>({candidates:[{content:{parts:[{inlineData:{mimeType:'image/png',data:'c3R1ZHk='}}]}}]})}});
 await handler({body:{subject:'Shark',feature:'Design reference: clear silhouette and proportions',angle:'auto'},method:'POST',headers:{'x-real-ip':'primary-study-test'}},{setHeader(){},status(code){this.code=code;return this},json(){return this.code},send(image){return image}});
 assert.match(prompt,/accurate anatomy/);assert.match(prompt,/true lateral full-body profile/);assert.match(prompt,/Do not invent, exaggerate or reshape anatomy/);assert.match(prompt,/never a namesake product/);
});
