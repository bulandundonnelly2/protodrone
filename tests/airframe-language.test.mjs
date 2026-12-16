import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {extraConfigurationPaths} from '../lab/drone-configurations.mjs';
import {groupComponents,groupLabParts} from '../lab/component-paths.mjs';
import {aircraft} from '../lab/geometry.mjs';
import {defaults} from '../lab/engineering.mjs';
import {inspectGenerated} from '../lab/parametric-adaptation.mjs';
import {comparison} from '../lab/comparison.mjs';
import {sampleConceptPath} from '../lab/physical-plausibility.mjs';
import {inferredLanguage,chooseFormLanguage,airframeLanguagePreview,prepareLanguagePaths} from '../lab/airframe-language.mjs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const start=html.indexOf('function droneScaffold(type)'),end=html.indexOf('function canAcceptPreview',start);
let uid=0;const id=()=>++uid;
// Exercise the production scaffold without mounting a DOM.
const scaffold=new Function('id','extraConfigurationPaths','groupComponents',html.slice(start,end)+';return droneScaffold;')(id,extraConfigurationPaths,groupComponents);
const families=['arched','slender','rounded','faceted','broad','swept','segmented'];
const style=family=>({family,key:family,depth:0,sweep:0,bend:0,width:0,elongation:0});
test('Leopard macro trait is shape evidence; an unrelated rosette pattern is not',()=>{
 const torso={quality:'Torso Proportions and Taper',description:'Elongated, muscular torso profile with an arched thoracic region tapering smoothly into a narrower abdominal cross-section.'};
 const rosette={quality:'High-Contrast Disruptive Rosette Pattern',description:'Scattered irregular ring-shaped spots with dark outer edges.'};
 assert.equal(inferredLanguage(torso),'arched');assert.equal(inferredLanguage(rosette),'');
 assert.equal(chooseFormLanguage({family:'arched',linkId:'V0'},[torso,rosette],new Map([['V0',torso.quality]]),v=>v.quality).family,'arched');
});
for(const form of ['swept','multirotor','flapping','enclosed'])test(form+' supports distinct airframe families and exact baseline restoration',()=>{
 const base=scaffold(form),signatures=new Set();assert(inspectGenerated(base,form).ok);
 for(const family of families){
  const r=airframeLanguagePreview(base,{style:style(family),form,strength:65,inspect:inspectGenerated});
  assert(r.ok&&r.difference.meaningful);assert(r.paths.some(p=>p.surfaceRole==='body'&&p.morphology));
  const role=form==='multirotor'?'frame':'shell';assert(r.paths.filter(p=>p.surfaceRole===role&&p.morphology).length>=6);
  const signature=r.paths.filter(p=>p.morphology).map(p=>p.pts.map(q=>[Math.round(q.x),Math.round(q.y)])).flat().join(',');
  assert(!signatures.has(signature));signatures.add(signature);
  const zero=comparison(r.paths).at(0);
  for(const p of zero){const old=base.find(x=>x.id===p.id),q=sampleConceptPath(p),o=sampleConceptPath(old);assert(q.every((v,i)=>Math.hypot(v[0]-o[i][0],v[1]-o[i][1])<1e-8));}
  assert(r.paths.filter(p=>p.visualRole==='ring').every(p=>JSON.stringify(p.pts)===JSON.stringify(base.find(q=>q.id===p.id).pts)));
 }
});
test('Parametric lab arms maintain stable identity and motor attachment',()=>{
 const base=prepareLanguagePaths(groupLabParts(aircraft(defaults,{}).map(p=>({...p,id:id(),generatedConfiguration:'multirotor'}))));
 const r=airframeLanguagePreview(base,{style:style('arched'),form:'multirotor',inspect:inspectGenerated});
 assert(r.ok);assert.equal(r.paths.filter(p=>p.lab?.kind==='arm'&&p.morphology).length,4);
 assert(r.paths.some(p=>p.lab?.kind==='hull'&&p.morphology));assert.equal(r.paths.length,base.length);
});
test('Stock seam and wing guides are re-fitted to the arched concept',()=>{
 const base=scaffold('swept'),r=airframeLanguagePreview(base,{style:style('arched'),form:'swept',strength:65,inspect:inspectGenerated});
 const details=r.paths.filter(p=>p.visualRole==='detail'&&['body','fin'].includes(p.partType));
 assert.equal(details.length,5);
 const inside=(q,poly)=>{let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [a,b]=poly[i],[u,v]=poly[j];if((b>q[1])!==(v>q[1])&&q[0]<(u-a)*(q[1]-b)/(v-b)+a)hit=!hit;}return hit;};
 for(const p of details){const poly=r.paths.filter(q=>q.partGroup===p.partGroup&&q.surfaceGroup).sort((a,b)=>a.surfaceOrder-b.surfaceOrder).flatMap(sampleConceptPath);assert(sampleConceptPath(p).every(q=>inside(q,poly)));assert(!p.inspirationKeys?.length);}
});