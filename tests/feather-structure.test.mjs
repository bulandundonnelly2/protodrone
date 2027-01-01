import {test} from 'node:test';
import assert from 'node:assert/strict';
import {quadPreview,translations} from '../lab/quad-design.mjs';
const traits=[
 {source:'Turkey tail feathers',feature:'Radiating stiff shafts',relevance:{operation:'veins',classification:'strong',compatible:['multirotor']}},
 {source:'Turkey tail feathers',feature:'Layered feather surface pattern',relevance:{operation:'shell',classification:'strong',compatible:['multirotor']}}
];
test('feather motifs do not turn into decorative physical shell flutes while structural arm webs remain',()=>{
 const links=translations(traits,q=>q.feature);assert(links.has('veins'));assert(!links.has('shell'));
 let i=0;const model=quadPreview({traits,key:q=>q.feature,id:()=>++i,settings:{architecture:'X',ambition:4}});
 const result=model.at(100);assert(result.ok,result.errors.join('; '));
 assert(result.paths.some(p=>p.lab.kind==='opening'));assert(!result.paths.find(p=>p.lab.kind==='hull').morphology);
});
