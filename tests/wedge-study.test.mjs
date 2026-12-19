import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../assets/vendor/three.module.min.js';
import * as detail from '../lab/component-detail.mjs';
import {groupComponents} from '../lab/component-paths.mjs';
import {buildAirframe as labBuild} from '../lab/model.mjs';
import {applySurfaceStudy} from '../lab/surface-study.mjs';
import {sampleConceptPath} from '../lab/physical-plausibility.mjs';
import {analyse} from '../lab/design-checks.mjs';
import {inspectGenerated,structuralPreview} from '../lab/parametric-adaptation.mjs';
import {wedgePreview,wedgeTrait} from '../lab/wedge-study.mjs';
import {unlinkedReference} from '../lab/studio-review.mjs';
import {comparison} from '../lab/comparison.mjs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const block=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
let uid=0;
const deps={THREE,labBuild,groupComponents,id:()=>++uid,applySurfaceStudy,...detail};
const {droneScaffold,buildStudioParts}=new Function(...Object.keys(deps),
 block('function droneScaffold(type)','function canAcceptPreview')+block('const palette={graphite:', 'function buildScene(')+
 'return {droneScaffold,buildStudioParts}')( ...Object.values(deps));
const trait={quality:'Alternating wedge arrays',source:'Anechoic chamber',feature:'Repeated triangular acoustic baffles'};
function study(paths){
 const inner={at:()=>({ok:true,paths,mode:'study',difference:{meaningful:false,changed:[],added:[]}})};
 return wedgePreview(inner,[trait],'multirotor',t=>t.quality,deps.id,inspectGenerated);
}
test('Unmodelled features preserve the source photo without inventing links',()=>{
 const s=unlinkedReference([{referenceId:'r'}],new Map([['r',{image:'photo'}]]));
 assert.equal(s.referenceId,'r');assert(!s.key);assert.match(s.feature,/No reference geometry/);
 assert(!wedgeTrait({quality:'Noise reduction'}));assert(!wedgeTrait({quality:'Wedge-shaped beak'}));
});
for(const layout of ['studio','lab'])test(layout+' chamber array produces editable, linked solids within support and rotor limits',()=>{
 const paths=layout==='studio'?droneScaffold('multirotor'):structuralPreview({cue:'bill',key:'f',label:'beak'},deps.id).baseline;
 const preview=study(paths);
 assert.equal(preview.at(0).paths,paths);
 const result=preview.at(100),added=result.paths.filter(p=>p.spatial);
 assert(added.length>=6,JSON.stringify(result.errors));
 assert.deepEqual(preview.at(65).difference.added,result.difference.added);
 assert.equal(comparison(result.paths).at(0).length,paths.length);
 assert(added.every(p=>p.inspirationKeys.includes(trait.quality)));
 const g=new THREE.Group(),samples=result.paths.map(p=>sampleConceptPath(p).map(([x,y])=>[x-450,350-y]));
 const stats=analyse({paths:result.paths,samples},{masses:{}});
 assert.equal(stats.links?.loose.length,0);
 buildStudioParts(g,result.paths,samples,[],[]);
 const wedges=g.children.filter(m=>m.name==='spatial_wedge');
 assert.equal(wedges.length,added.length);
 assert(wedges.every(m=>new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()).z>10));
 const bad=structuredClone(result.paths);bad.at(-1).pts.forEach(q=>q.x+=280);
 assert(!inspectGenerated(bad,'multirotor').ok);
});
