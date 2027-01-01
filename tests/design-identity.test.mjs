import {test} from 'node:test';
import assert from 'node:assert/strict';
import {designIdentity,decorateIdentity,identityPixel,validDesignIdentity,applyDesignIdentity} from '../lab/design-identity.mjs';
const structural=[{quality:'Lightweight lattice structure',description:'Open cells with repeating load-bearing webs'}];
test('shared engineering traits do not force a shared visual identity',()=>{
 const honey=designIdentity('Honeycomb',structural,16),lattice=designIdentity('Architectural lattice',structural,16);
 assert.equal(honey.pattern,'hex');assert.equal(lattice.pattern,'truss');assert.notEqual(honey.base,lattice.base);assert.notEqual(honey.finish,lattice.finish);
 const pixels=d=>Array.from({length:64},(_,i)=>identityPixel(d,'body',((i%8)+.5)/8,(Math.floor(i/8)+.5)/8));
 assert.notDeepEqual(pixels(honey),pixels(lattice));
 assert.deepEqual(honey,designIdentity('Honeycomb',structural,16));
 assert.notDeepEqual(honey,designIdentity('Honeycomb',structural,17));
 assert(validDesignIdentity(JSON.parse(JSON.stringify(honey))));
});
test('cosmetic identity does not alter engineering paths or apply to propellers and fittings',()=>{
 const d=designIdentity('Honeycomb',structural,7);
 const paths=[{id:1,lab:{kind:'hull'},pts:[{x:1,y:2}],skeleton:{motor:42}},{id:2,lab:{kind:'blade'},pts:[]},{id:3,fixedWingRole:'wing-left',pts:[]},{id:4,fixedWingRole:'propulsion',pts:[]}];
 const decorated=decorateIdentity(paths,d);assert(decorated[0].designIdentity&&decorated[2].designIdentity);assert(!decorated[1].designIdentity&&!decorated[3].designIdentity);assert(!paths[0].designIdentity);
 const restored=decorated.map(({designIdentity,...p})=>p);assert.deepEqual(restored,paths);
});
test('mesh styling changes only appearance; an explicit graphic survives',()=>{
 const d=designIdentity('Architectural lattice',structural,23),path={lab:{kind:'hull'},designIdentity:d};
 const coords=[-20,-40,10,20,40,15];const p={count:2,getX:i=>coords[i*3],getY:i=>coords[i*3+1],getZ:i=>coords[i*3+2]};
 const geometry={attributes:{position:p},computeBoundingBox(){this.boundingBox={min:{x:-20,y:-40,z:10},max:{x:20,y:40,z:15}}},clone(){return {...this,attributes:{...this.attributes},setAttribute(k,v){this.attributes[k]=v}}}};
 const material={clone(){return {...this,color:{set(){}},emissive:{set(){}}}}};
 const T={BufferAttribute:class{},DataTexture:class{},RGBAFormat:1,SRGBColorSpace:'srgb'};
 const m={isMesh:true,name:'bio_hull',userData:{},geometry,material};
 assert(applyDesignIdentity(T,m,path));assert.equal(m.geometry.attributes.position,p);assert.deepEqual(coords,[-20,-40,10,20,40,15]);assert(m.material.map.name.includes('lattice'));assert.equal(m.userData.designIdentity,d);
 const custom={isMesh:true,name:'bio_hull',userData:{surfaceEvidence:[{category:'graphic',kind:'rosettes'}]},geometry,material};
 assert.equal(applyDesignIdentity(T,custom,path),false);assert.equal(custom.material,material);assert.equal(custom.userData.designIdentity,d);
});
