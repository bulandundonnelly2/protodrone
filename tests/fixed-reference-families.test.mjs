import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixedWingPreview,inspectFixedWing,referenceWingFamily,fixedWingMesh} from '../lab/fixed-wing.mjs';
import {decorateIdentity,designIdentity,applyDesignIdentity} from '../lab/design-identity.mjs';
const examples=[['Swallow','swallow'],['Dragonfly','dragonfly'],['Albatross','gull'],['Manta ray','manta'],['Falcon','sickle'],['Barn owl','elliptic'],['Maple seed','leaf'],['Architectural lattice','kite'],['Kingfisher','streamline']];
const build=(source,input={},traits=[{source,feature:'Observed silhouette',quality:'Shape'}])=>{let n=0;return fixedWingPreview({...input,subject:source},traits,q=>q.feature,()=>++n)};
test('nine reference archetypes give individually distinct editable silhouettes and common baseline',()=>{
 const wings=new Set(),bodies=new Set(),tails=new Set();
 const neutral=build('',{},[]).baseline;
 for(const [source,family] of examples){
  const model=build(source,{wingStudy:{form:'kite'}});assert.equal(model.form,family);
  assert.deepEqual(model.baseline,neutral);
  for(const strength of [0,25,50,75,100]){
   const paths=model.at(strength),check=inspectFixedWing(paths);
   assert(check.ok,source+' '+strength+': '+check.errors.join('; '));
   assert.deepEqual(paths.map(p=>p.id),neutral.map(p=>p.id));
  }
  const paths=model.at(100);
  const signature=role=>JSON.stringify(paths.find(p=>p.fixedWingRole===role).pts);
  wings.add(signature('wing-left'));bodies.add(signature('fuselage'));tails.add(signature('tail-left'));
  assert(paths.find(p=>p.fixedWingRole==='wing-left').inspirationKeys.length);
 }
 assert.equal(wings.size,9);assert(bodies.size>=8);assert(tails.size>=8);
});
test('dimension extremes and combined traits preserve closed connected geometry',()=>{
 const inputs=[{span:440,chord:100,taper:35,sweep:0,length:360,tail:150},{span:720,chord:170,taper:85,sweep:24,length:440,tail:255},{span:720,chord:170,taper:85,sweep:24,length:360,tail:255}];
 for(const [source] of examples){
  for(const input of inputs)for(const strength of [0,50,100]){
   const model=build(source,input),r=inspectFixedWing(model.at(strength));
   assert(r.ok,source+' '+strength+': '+r.errors.join('; '));
  }
  const features=['slender wing outline','broad wing outline','swept wing outline','streamlined body contour','faceted polygonal shell','rounded body','tail profile'];
  const model=build(source,{},features.map(feature=>({source,feature,quality:feature})));
  assert(inspectFixedWing(model.at(100)).ok);
 }
});
test('unselected reference remains baseline and unsupported traits do not create an archetype',()=>{
 assert.equal(build('Dragonfly',{},[]).form,undefined);
 assert.equal(build('Dragonfly',{},[{source:'Dragonfly',feature:'Not suitable',relevance:{classification:'unsuitable'}}]).form,undefined);
 assert.equal(referenceWingFamily('Swallow',[],{form:'manta'}),'swallow');
});
test('fixed-wing surface identity applies to fuselage, both wings, tail panels and fin, not propeller',()=>{
 const paths=build('Barn owl').at(100),styled=decorateIdentity(paths,designIdentity('Barn owl feathers',[],42));
 assert(styled.filter(p=>p.fixedWingRole!=='propulsion').every(p=>p.designIdentity?.pattern==='feather'));
 assert(!styled.find(p=>p.fixedWingRole==='propulsion').designIdentity);
});
