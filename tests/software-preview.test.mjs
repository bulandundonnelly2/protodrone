import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../assets/vendor/three.module.min.js';
import {createRenderer,lightScene} from '../lab/hardware.mjs';
import {framePaths} from '../lab/component-paths.mjs';
import {buildAirframe} from '../lab/model.mjs';

async function device(){
  let image;
  const ctx={
    createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(4*w*h)}),
    putImageData:value=>{image=value}
  };
  const canvas={getContext:mode=>mode==='2d'?ctx:null};
  const renderer=await createRenderer(T,canvas,true);
  renderer.setSize(200,160);
  return {renderer,pixels:()=>image.data.slice()};
}

test('without WebGL visibility and occlusion follow the scene for both cameras',async()=>{
  const {renderer,pixels}=await device();
  const scene=new T.Scene();
  lightScene(T,scene,renderer);
  const add=(size,z,color)=>{
    const m=new T.Mesh(new T.PlaneGeometry(size,size),new T.MeshStandardMaterial({color}));
    m.position.z=z;scene.add(m);return m;
  };
  const front=add(1,1,0xff0000);
  add(2,0,0x00ff00);
  for(const cam of [new T.OrthographicCamera(-2,2,2,-2,.1,100),new T.PerspectiveCamera(48,1.25,.1,100)]){
    cam.position.z=5;
    front.visible=true;
    renderer.render(scene,cam);
    const centre=4*(200*80+100),view=pixels();
    assert.equal(view[3],0);
    assert.equal(view[centre+3],255);
    assert.ok(view[centre]>view[centre+1]);
    front.visible=false;
    renderer.render(scene,cam);
    const behind=pixels();
    assert.ok(behind[centre+1]>behind[centre]);
  }
});

test('rotating the editable airframe in software changes the image and leaves all vertices intact',async()=>{
  const {renderer,pixels}=await device();
  const scene=new T.Scene(),group=new T.Group();
  lightScene(T,scene,renderer);
  scene.add(group);
  let id=0;
  buildAirframe(T,group,framePaths(()=>++id,6));
  const cam=new T.OrthographicCamera(-480,480,384,-384,.1,4000);
  cam.up.set(0,0,1);cam.position.set(460,-800,600);cam.lookAt(0,0,0);
  const before=group.children.map(m=>m.geometry.attributes.position.array.slice());
  renderer.render(scene,cam);
  const a=pixels();
  assert.ok(a.filter((v,i)=>i%4===3&&v===255).length>1400);
  cam.position.x=-520;cam.lookAt(0,0,0);
  renderer.render(scene,cam);
  assert.notDeepEqual(a,pixels());
  for(const [i,m] of group.children.entries())assert.deepEqual(m.geometry.attributes.position.array,before[i]);
});
