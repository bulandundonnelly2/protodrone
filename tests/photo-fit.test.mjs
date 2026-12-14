import {test} from 'node:test';
import assert from 'node:assert/strict';
import {previewStats,distinctViews,subjectMatches,bestPhotos,photoTerms} from '../lab/reference-photos.mjs';
import {cleanGuide,guideFor,guidePoint,referenceQuery,traceFocus,sideProfile,profileDiagram,traceReference} from '../lab/photo-guide.mjs';
import {narrative,photo} from '../lab/transfer.mjs';
import {metrics} from '../lab/experiments.mjs';
import handler from '../api/analyse.js';

const trait={quality:'Functional geometry',feature:'A triangular dorsal fin',key:'x',
  guide:{label:'Dorsal fin silhouette',rule:'Raise a surface',lines:[[[442,310],[442,375],[442,423]]]}};
const ref={english:'Dolphin',image:'data:image/jpeg;base64,AAAA'};
const good={...trait.guide,lines:[[[350,550],[400,460],[425,330],[467,482],[575,527]]]};
test('a generic seal query looks for wildlife and specific subjects keep their own search terms',()=>{
  assert.deepEqual(photoTerms('Seal','Seal side view'),['harbour seal','grey seal']);
  assert.deepEqual(photoTerms('elephant seal','elephant seal side view'),['elephant seal','elephant seal side view']);
  assert.deepEqual(photoTerms('wax seal',''),['wax seal']);
  assert.deepEqual(photoTerms('owl','owl macro'),['owl','owl macro']);
  assert.deepEqual(photoTerms('shark','shark side view'),['shark fish underwater','shark fish side profile']);
});

test('local candidates are never published and cancelled reviews never republish them',async t=>{
  const data=new Uint8ClampedArray(64*64*4);
  data.fill(255,data.length/2);
  const ctx={drawImage(){},fillRect(){},fillText(){},getImageData:()=>({data})};
  globalThis.document={createElement:()=>({getContext:()=>ctx,toDataURL:()=>''})};
  globalThis.Image=class {naturalWidth=480;naturalHeight=320;async decode(){}};
  t.after(()=>{delete globalThis.document;delete globalThis.Image});
  const item={name:'Harbour seal',i:{url:'seal.jpg'},score:1};
  for(const failed of [false,true]){
    const controller=new AbortController(),{signal}=controller;
    const started=Promise.withResolvers(),review=Promise.withResolvers();
    let local;
    const pending=bestPhotos([item],{query:'seal',review:true,signal,isCurrent:()=>!signal.aborted,
      onLocal:picks=>{local=picks},
      analyse:(payload,actualSignal)=>{started.resolve(actualSignal);return review.promise}});
    assert.equal(await started.promise,signal);
    assert.equal(local,undefined);
    controller.abort();
    if(failed)review.reject(Error('Cancelled'));
    else review.resolve({picks:[{id:1,tip:'Late result'}]});
    assert.equal(await pending,undefined);
  }
});

test('a similar feature on a different named subject is not a match',()=>{
  const match=(name,query)=>subjectMatches({name,i:{}},query);
  assert.equal(match('Harbor porpoise dorsal fin','Dolphin dorsal fin'),false);
  assert.equal(match('Notches on a dolphin dorsal fin','Dolphin dorsal fin'),true);
  assert.equal(match('Damselfly wing','Dragonfly wing'),false);
  assert.equal(match('Harbor porpoise dorsal fin','Dorsal fin'),true);
  assert.equal(match('N700 series','Shinkansen side view'),true);
  assert.equal(match('BYD Shark 6 side view in West Gosford','shark'),false);
  assert.equal(match('Whitetip Reef shark side view','shark'),true);
  assert.equal(match('BYD Shark 6 pickup truck','BYD Shark truck'),true);
  assert.equal(match('Official seal of a city','seal'),false);
  assert.equal(match('Grey seal swimming','seal'),true);
  assert.equal(referenceQuery({english:'Dolphin dorsal fin'},trait),'Dolphin dorsal fin');
});

test('reject a pointer in place of an automatic outline, including in old projects',()=>{
  assert.equal(guideFor(trait),null);
  assert.equal(guidePoint(trait),null);
  assert.equal(referenceQuery(ref,trait),'Dolphin Dorsal fin');
  assert.equal(guideFor({...trait,guide:{lines:[[[0,0],[100,100],[400,400]]]}}),null);
  assert.equal(guideFor({...trait,guide:{lines:[[[10,10],[12,13],[9,30]]]}}),null);
  assert.deepEqual(guideFor({...trait,guide:good}),good);
  assert.deepEqual(guideFor({...trait,notes:{photoGuide:trait.guide}}),trait.guide);
  assert.ok(guideFor({feature:'Long axis',guide:{lines:[[[200,550],[550,550]]]}}));
  assert.doesNotMatch(photo(narrative({study:{},ref,trait})),/pd-guide/);
});
test('separate trace photos keep their credit, preserve the original, and never load arbitrary links',()=>{
  const r={name:'Side view',artist:'Test author',image:'data:image/jpeg;base64,BBBB'};
  const updated={...trait,notes:{photoGuide:{...good,reference:r}}};
  const n=narrative({study:{},ref,trait:updated});
  assert.equal(n.photo,r.image);
  assert.match(n.credit,/Test author/);
  assert.match(n.origin,/alternate/);
  assert.equal(ref.image,'data:image/jpeg;base64,AAAA');
  updated.notes.photoGuide.reference={image:'https://example.org/image'};
  assert.equal(traceReference(updated),null);
  assert.equal(guideFor(updated),null);
});
test('playback frames the entire outline even at the corners',()=>{
  assert.equal(traceFocus(cleanGuide({lines:[[[0,0],[890,90]]]})),null);
  for(const offset of [0,400,890]){
    const trace={lines:[[[offset,offset],[offset+50,offset+100],[offset+110,offset]]]};
    const {scale,origin}=traceFocus(trace);
    assert.ok(scale>1&&scale<=2.8);
    for(const point of trace.lines[0])point.forEach((v,i)=>{
      const mapped=origin[i]+(v/1000-origin[i])*scale;
      assert.ok(mapped>=-1e-6&&mapped<=1+1e-6);
    });
  }
});
test('a raised feature uses its actual profile and reports its rise instead of zero plan width',()=>{
  const stations=[[0,11,12],[45,13,45],[90,12,13]];
  const v={paths:[{id:34}],samples:[[[0,0],[0,45],[0,90]]],
    group:{children:[{userData:{sourceIds:[34],sideProfile:stations}}]}};
  const ids=new Set([34]);
  assert.equal(sideProfile(v,ids),stations);
  assert.equal(sideProfile(v,new Set([34,35])),null);
  assert.equal(sideProfile(v,new Set([9])),null);
  assert.match(profileDiagram(stations,true),/pd-draw-link/);
  const m=metrics({study:{},book:{scale:2}},v,{ids},{box:{w:0}});
  assert.deepEqual(m.slice(1,3),[['Max. rise',64,'mm'],['Attachment chord',180,'mm']]);
});
test('skip flat previews and nearly identical photos before visual review',()=>{
  function stats(pixel){
    const rgb=new Uint8ClampedArray(64*64*4);
    for(let i=0;i<4096;i++)rgb.fill(pixel(i%64,Math.floor(i/64)),i*4,i*4+3);
    return previewStats(rgb);
  }
  const a=stats(x=>x>20?255:0),copy=stats(x=>x>20?250:4),b=stats((x,y)=>y>40?255:0);
  const flat=stats(()=>90);
  const result=distinctViews([{stats:copy,rank:1},{stats:flat,rank:9},{stats:a,rank:4},{stats:b,rank:3}]);
  assert.deepEqual(result.map(v=>v.rank),[4,3]);
});
test('enforce a three-photo maximum and discard a suggested pointer at the API boundary',async t=>{
  const key=process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY='fixture';
  t.after(()=>{if(key===undefined)delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=key});
  let response={picks:[1,2,3,4,5].map(id=>({id,tip:'Check the outline'}))};
  let requestBody;
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    requestBody=JSON.parse(options.body);
    return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify(response)}]}}]})};
  });
  const request=mode=>handler({method:'POST',headers:{},body:{mode,image:ref.image,topic:trait.feature,source:'gemini-study'}},
    {setHeader(){},json:x=>x});
  assert.equal((await request('curate')).picks.length,2);
  response={picks:[]};
  assert.deepEqual((await request('curate')).picks,[]);
  response={guide:trait.guide};
  assert.equal((await request('trace')).guide,null);
  response={qualities:[trait]};
  const result=await request('qualities');
  const schema=requestBody.generationConfig.responseSchema;
  for(const field of ['qualities','visualQualities']){
    const item=schema.properties[field].items;
    assert.ok(item.required.includes('traceLabel'));
    assert.ok(item.required.includes('traceRule'));
    assert.equal(item.properties.guide,undefined);
  }
  assert.equal(result.qualities[0].guide,undefined);
  assert.equal(result.qualities[0].traceLabel,trait.guide.label);
});


test('visual review failure offers only high-confidence title matches',async t=>{
 const data=new Uint8ClampedArray(64*64*4);data.fill(255,data.length/2);
 const ctx={drawImage(){},fillRect(){},fillText(){},getImageData:()=>({data})};
 globalThis.document={createElement:()=>({getContext:()=>ctx,toDataURL:()=>''})};
 globalThis.Image=class {naturalWidth=480;naturalHeight=320;async decode(){}};
 t.after(()=>{delete globalThis.document;delete globalThis.Image});
 const items=[{name:'BYD Shark pickup truck',i:{url:'truck.jpg'},score:999},{name:'Reef shark side view',i:{url:'shark.jpg'},score:1}];
 const options={query:'shark',review:false,isCurrent:()=>true};
 const ok=await bestPhotos(items,{...options,analyse:async p=>{assert.deepEqual(p.titles,['Reef shark side view']);return {picks:[{id:1,tip:'Study the profile'},{id:2,tip:'Wrong tile'}]}}});
 assert.equal(ok.reviewed,true);assert.equal(ok.picks.length,1);assert.equal(ok.picks[0].name,'Reef shark side view');
 const failed=await bestPhotos(items,{...options,analyse:async()=>{throw Error('Unavailable')}});
 assert.deepEqual(failed,{picks:[items[1]],reviewed:false,unavailable:true});
 const empty=await bestPhotos(items,{...options,analyse:async()=>({picks:[]})});
 assert.deepEqual(empty,{picks:[],reviewed:true});
});
