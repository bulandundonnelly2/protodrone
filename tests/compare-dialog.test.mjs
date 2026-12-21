import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const handler=html.slice(html.indexOf("$('compareFrames').onclick="),html.indexOf('function refreshCreativePreview('));
// Exercise the production click handlers and dialog setup without a graphics device.
test('Compare aircraft opens at the selected influence and reports errors on both tabs',async()=>{
 const elements=new Map();
 function $(id){
  if(!elements.has(id))elements.set(id,{
   querySelector(){return {}},addEventListener(){},
   showModal(){this.open=true},replaceChildren(child){this.child=child}
  });
  return elements.get(id);
 }
 const preview={component:{current:()=>({compareFrames:true,params:{architecture:'X',width:364,spacing:300,diameter:9}})},physics:{}};
 const install=new Function('$','visualPreview','visualLevel','node','loadGeometryTools','modules',
  handler.replaceAll("import('./lab/","modules('"));
 install($,preview,()=>75,(_,s)=>s,async()=>{throw Error('3D unavailable')},async()=>({}));
 for(const id of ['compareFrames','frameTab','conceptTab']){
  await $(id).onclick();
  assert.equal($('frameChooser').open,true);
  assert.match($('mixNote').textContent,/75%/);
  assert.equal($('mixTools').hidden,id==='frameTab');
  assert.match($('frameGrid').child,/3D unavailable/);
 }
});
