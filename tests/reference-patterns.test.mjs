import {test} from 'node:test';
import assert from 'node:assert/strict';
import {quadPreview,cellTopology} from '../lab/quad-design.mjs';
import {acceptedHoles,openPoints} from '../lab/outlines.mjs';
import {designIdentity,decorateIdentity,identityPixel,applyDesignIdentity} from '../lab/design-identity.mjs';
const refs=[
 ['Anechoic chamber','Suspended tension wire mesh floor spanning the perimeter','orthogonal',4],
 ['X-braced steel truss','Crossed diagonal bracing and triangular open bays','cross',3],
 ['Perforated metal plate','Uniform circular perforations','round',16]
];
const trait=([source,feature])=>({source,feature,quality:'Lightweight structure',relevance:{operation:'cell',classification:'strong',mode:'internal',compatible:['multirotor'],repetition:.5}});
for(const architecture of ['X','H'])test(architecture+' cross braces, round perforations and wire mesh remain distinct and valid',()=>{
 for(const ref of refs){
  assert.equal(cellTopology(trait(ref)),ref[2]);
  let uid=0;
  const p=quadPreview({traits:[trait(ref)],key:()=>ref[0],id:()=>++uid,settings:{architecture,ambition:4,minimumWeb:3}});
  for(const strength of [25,50,75,100]){
   const r=p.at(strength);assert(r.ok,ref[0]+' '+strength+': '+r.errors.join('; '));
   const holes=r.paths.filter(p=>p.lab.kind==='opening');
   for(const arm of r.paths.filter(p=>p.lab.kind==='arm')){
    const cuts=holes.filter(p=>p.lab.part===arm.lab.part);
    assert(cuts.length>=3);assert(cuts.every(p=>openPoints(p).length===ref[3]));
    assert.equal(acceptedHoles(arm,holes).length,cuts.length);
   }
  }
  assert.equal(p.at(0).paths.filter(p=>p.lab.kind==='opening').length,0);
 }
});
test('source-specific surface families reach body, deck and arms',()=>{
 const cases=[['Anechoic chamber','baffles'],['Honeycomb','hex'],['Architectural lattice','truss'],['Perforated metal plate','dots'],['Parallel lines','lines'],['Owl feathers','feather'],['Fish scales','scales'],['X-braced steel truss','cross'],['Square grid','grid']];
 const parts=['hull','arm','deck','shaft'].map((kind,id)=>({id,lab:{kind}}));
 const samples=[];
 for(const [source,pattern] of cases){
  const d=designIdentity(source,[],42);assert.equal(d.pattern,pattern);
  const styled=decorateIdentity(parts,d);assert(styled.slice(0,3).every(p=>p.designIdentity.pattern===pattern));assert(!styled[3].designIdentity);
  samples.push(JSON.stringify(Array.from({length:100},(_,i)=>identityPixel(d,'panel',(i%10+.5)/10,(Math.floor(i/10)+.5)/10))));
 }
 assert.equal(new Set(samples).size,cases.length);
});
test('local extruded lid and arm receive textures, backing layers stay unpainted',()=>{
 const d=designIdentity('Anechoic chamber',[],42);
 const coords=[-20,-40,0,20,40,4];const p={count:2,getX:i=>coords[i*3],getY:i=>coords[i*3+1]};
 const geometry={attributes:{position:p},computeBoundingBox(){this.boundingBox={min:{x:-20,y:-40,z:0},max:{x:20,y:40,z:4}}},clone(){return {...this,attributes:{...this.attributes},setAttribute(k,v){this.attributes[k]=v}}}};
 const material={clone(){return {...this,color:{set(){}},emissive:{set(){}}}}};
 const T={BufferAttribute:class{},DataTexture:class{},RGBAFormat:1,SRGBColorSpace:'srgb'};
 for(const [kind,z,expected] of [['deck',30,true],['deck',26,false],['arm',-5,true]]){
  const m={isMesh:true,name:'bio_'+kind,userData:{},position:{z},geometry,material};
  assert.equal(applyDesignIdentity(T,m,{lab:{kind},designIdentity:d}),expected);
  if(expected)assert(m.material.map.name.includes('acoustic'));
 }
});
