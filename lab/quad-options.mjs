import {softwarePreview} from './software-preview.mjs';

export const frames=[
 ['direct','Compact','Check equipment access and tip stability with a smaller footprint.'],
 ['reference','Original','Keep your chosen ambition and reference geometry.'],
 ['braced','Wide','Check the trade-off between support, added mass and drag.']
];

// Identical camera, lighting and scale for the three editable Studio meshes.
export function renderFrame(T,canvas,group,params,underside=false){
 const renderer=softwarePreview(T,canvas,false);
 renderer.setSize(680,510);
 const scene=new T.Scene();
 scene.background=new T.Color(0x142221);
 scene.add(group);
 const {width,spacing,diameter}=params;
 const half=Math.max(408,(width*.49+spacing*.87)*.56+diameter*17);
 const camera=new T.OrthographicCamera(-half,half,.75*half,-.75*half,1,3000);
 camera.up.set(0,0,1);
 camera.position.set(300,-540,underside?-180:900);
 camera.lookAt(0,0,0);
 const light=new T.DirectionalLight(0xfff5de,2.4);
 light.position.set(-200,-120,underside?-180:180);
 scene.add(light,new T.HemisphereLight(0xffffff,0x526575,1.45));
 renderer.render(scene,camera);
}
