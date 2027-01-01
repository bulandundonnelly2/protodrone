import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readQuadEquipment,skeleton,defaultsX} from '../lab/quad-layout.mjs';
import {quadPreview} from '../lab/quad-design.mjs';
const values={qDiameter:'9',qWidth:'364',qSpacing:'300',qClearance:'8',qWeb:'1.5',qBW:'42',qBL:'78',qBH:'16'};
function controls(overrides={}){
 const fields=Object.fromEntries(Object.entries({...values,...overrides}).map(([id,value])=>[id,{value}]));
 fields.qGuard={checked:false};return {fields,get:id=>fields[id]};
}
test('blank or stale propeller select is visibly restored before generating',()=>{
 for(const value of ['',undefined,'unsupported','0']){
  const {fields,get}=controls({qDiameter:value});
  const input=readQuadEquipment(get);
  assert.equal(input.diameter,9);assert.equal(fields.qDiameter.value,'9');
  let id=0;const preview=quadPreview({settings:{...input,architecture:'X'},traits:[],key:()=>'',id:()=>++id});
  assert(preview.at(0).ok,preview.at(0).errors.join('; '));
 }
});
test('10-inch choice is retained and motor clearances use its radius',()=>{
 const {fields,get}=controls({qDiameter:'10',qWidth:'240',qSpacing:'220'});
 const input=readQuadEquipment(get);assert.equal(fields.qDiameter.value,'10');
 const s=skeleton({...input,architecture:'X'});assert.equal(s.diameter,10);assert.equal(s.motors[0].radius,127);
 assert(s.width>240&&s.spacing>220);
 assert.equal(skeleton({diameter:'10'}).diameter,10);
 assert.throws(()=>skeleton({diameter:11}),/supported propeller/);
});
test('blank equipment fields restore defaults but explicit out-of-range numbers still fail',()=>{
 const {fields,get}=controls({qWidth:'',qSpacing:'',qWeb:''});
 const input=readQuadEquipment(get);assert.equal(input.width,defaultsX.width);assert.equal(fields.qSpacing.value,String(defaultsX.spacing));
 assert.equal(input.minimumWeb,defaultsX.minimumWeb);
 const invalid=readQuadEquipment(controls({qWidth:'125'}).get);
 assert.throws(()=>skeleton(invalid),/width must be between/);
});
