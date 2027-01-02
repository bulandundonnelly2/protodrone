import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixedWingPreview,inspectFixedWing} from '../lab/fixed-wing.mjs';
import {decorateIdentity,designIdentity} from '../lab/design-identity.mjs';
const model=(input={},traits=[])=>{let i=0;return fixedWingPreview(input,traits,q=>q.feature,()=>++i)};
test('explicit delta-inspired visual study is distinct and keeps a separate conventional tail',()=>{
 const base=model().baseline,delta=model({planform:'delta'});
 assert.equal(delta.form,'delta');assert.match(delta.explanation,/civilian visual study/);
 assert.notDeepEqual(delta.baseline.find(p=>p.fixedWingRole==='wing-left').pts,base.find(p=>p.fixedWingRole==='wing-left').pts);
 assert.deepEqual(delta.baseline.filter(p=>p.fixedWingRole.includes('tail')),base.filter(p=>p.fixedWingRole.includes('tail')));
 for(const strength of [0,35,65,100])assert(inspectFixedWing(delta.at(strength)).ok);
});
test('normal automatic fixed-wing selection is unaffected',()=>{
 const q=[{source:'Barn owl',feature:'Rounded wing tip'}];
 assert.deepEqual(model({},q).at(100),model({planform:'auto'},q).at(100));
});
test('delta study retains the existing visual finish support',()=>{
 const q=[{source:'Fish scales',feature:'Imbricated pattern'}];
 const delta=model({planform:'delta'},q).at(100);
 const styled=decorateIdentity(delta,designIdentity('Fish scales',q,42));
 assert(styled.filter(p=>p.fixedWingRole!=='propulsion').every(p=>p.designIdentity?.pattern==='scales'));
});
