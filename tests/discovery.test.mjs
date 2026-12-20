import test from 'node:test';
import assert from 'node:assert/strict';
import {newIdeas} from '../lab/discovery.mjs';
import {assessTrait,assessTraits} from '../lab/functional-adaptation.mjs';
import {quadPreview,translations} from '../lab/quad-design.mjs';
import analyse from '../api/analyse.js';

const pads={operation:'pads',component:'Landing gear',feature:'Broad sole',mechanism:'Spreads contact load',
 principle:'Contact pressure',application:'Broaden the underside pads',benefit:'May limit sinking',
 tradeoff:'Added mass',baseline:'Equal mass on skids on the same sand',measurement:'Sink depth in mm',rejectIf:'Sink depth does not decrease'};
const research={...pads,component:'Camera suspension',application:'Add a compliant bushing',operation:'unknown'};
test('A new application of a known observation can change X and H geometry subject to checks',()=>{
 const [q]=newIdeas([pads],[{feature:pads.feature,operation:'arch'}]);
 let uid=0;
 for(const architecture of ['X','H']){
  const run=batteryHeight=>quadPreview({traits:[assessTrait(q,'Foot')],key:v=>v.feature,id:()=>++uid,settings:{architecture,ambition:4,batteryHeight}});
  const model=run(16);
  assert.equal(model.at(0).checks.quad.landing,'skids');
  assert(model.at(100).ok);
  assert.equal(model.at(100).checks.quad.landing,'pads');
  assert.equal(run(35).at(100).ok,false);
 }
});
test('Unknown and mismatched operations stay research only, even after reloading six previous options',()=>{
 for(const operation of ['unknown','edge','research']){
  const ideas=newIdeas([pads,{...research,operation}]);
  const restored=assessTraits(JSON.parse(JSON.stringify([...Array(6).fill({feature:'test'}),...ideas])),'Foot');
  assert.equal(restored.length,8);
  assert.equal(restored.at(-1).relevance.classification,'unsuitable');
  assert.equal(translations(restored.slice(-1),q=>q.feature).size,0);
 }
 assert.deepEqual(newIdeas([{...pads,rejectIf:''},pads],[{operation:'pads'}]),[]);
 assert.deepEqual(newIdeas([pads],[{application:pads.application.toUpperCase()+'!'}]),[]);
});
test('Discovery sends the original image, exclusions and frame and filters returned ideas',async t=>{
 const saved=process.env.GEMINI_API_KEY;
 process.env.GEMINI_API_KEY='fixture';
 t.after(()=>{if(saved===undefined)delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=saved});
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  const body=JSON.parse(options.body),parts=body.contents[0].parts;
  assert(body.generationConfig.responseSchema.properties.ideas);
  assert(parts.some(p=>p.inline_data?.mime_type==='image/png'));
  assert.match(parts[0].text,/Frame: H/);
  assert.match(parts[0].text,/Broaden the underside/);
  return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify({ideas:[pads,research]})}]}}]})};
 });
 const res={setHeader(){},status(code){this.code=code;return this},json(value){this.value=value}};
 await analyse({method:'POST',headers:{},body:{mode:'discover',image:'data:image/png;base64,AAAA',topic:'Foot',prior:[pads],architecture:'H'}},res);
 assert.deepEqual(res.value,{ideas:newIdeas([research],[])});
});

import {readFileSync} from 'node:fs';
test('Studio appends cards without replacing selections and recovers from errors',async()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const node=(tag,textContent)=>({tag,textContent,children:[],style:{},append(...items){this.children.push(...items)},scrollIntoView(){}});
 const els={findApplication:node('button'),qualityList:node('div'),applicationStatus:node('p')};
 const qualityData=[{feature:'Ribs',relevance:{operation:'tube'}}],chosenQuality=new Set([0]);
 let calls=0;
 const context={node,document:{createTextNode:s=>s},$:id=>els[id],generationRun:null,analysisRun:null,
  biologicalReferences:new Map([['ref',{image:'image'}]]),referenceId:'ref',referenceTopic:'Foot',
  qualityData,chosenQuality,translations,assessTrait,lensId:q=>q.feature,inquiryObjective:()=>'Strength',
  frameSelection:()=>'H',syncQualityButtons(){},ai:async body=>{
   if(calls++)throw Error('Offline');
   assert.equal(body.prior[0].operation,'tube');
   return {ideas:newIdeas([pads,research],body.prior)};
  }};
 new Function(...Object.keys(context),html.slice(html.indexOf('let discoveryRun=null;'),html.indexOf('function showQualities(data)')))(...Object.values(context));
 await els.findApplication.onclick();
 const cards=els.qualityList.children;
 assert.equal(cards.length,2);
 const checkbox=card=>card.children.find(c=>c.tag==='label').children[0];
 assert.equal(checkbox(cards[0]).disabled,false);
 assert.equal(checkbox(cards[1]).disabled,true);
 await els.findApplication.onclick();
 assert.match(els.applicationStatus.textContent,/Offline/);
 assert.equal(els.findApplication.disabled,false);
 assert.equal(qualityData.length,3);
 assert.deepEqual([...chosenQuality],[0]);
});
