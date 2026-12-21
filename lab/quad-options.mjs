import {softwarePreview} from './software-preview.mjs';

export const frames=[
 ['direct','Compact','Check equipment access and tip stability with a smaller footprint.'],
 ['reference','Original','Keep your chosen ambition and reference geometry.'],
 ['braced','Wide','Check the trade-off between support, added mass and drag.']
];

// Identical camera, lighting and scale for the three editable Studio meshes.
export function renderFrame(T,canvas,group,params,underside=false,focus=null,angle=0){
 const renderer=softwarePreview(T,canvas,false);
 renderer.setSize(680,510);
 const scene=new T.Scene();
 scene.background=new T.Color(0x142221);
 scene.add(group);
 const {width,spacing,diameter}=params;
 // Keep identical framing when switching between original and edited sections.
 const x=width/2,y=-spacing/2;
 const view=focus&&({
  form:[0,0,4,366,374],body:[0,0,7,158,210],deck:[0,10,32,112,275],
  gear:[0,0,-58,202,-135],mount:[x,y,2,62,-175],
  prop:[x+diameter*6,y-diameter*4,40,diameter*7.4,48],arms:[params.architecture==='H'?x:x*.58,y*.58,0,Math.max(140,width*.36),125]
 })[focus];
 const half=view?.[3]??Math.max(408,(width*.49+spacing*.87)*.56+diameter*17);
 const camera=new T.OrthographicCamera(-half,half,.75*half,-.75*half,1,3000);
 camera.up.set(0,0,1);
 const [cx,cy,cz,,elevation]=view||[0,0,0,half,underside?-180:900];
 camera.position.set(cx+(focus==='prop'?-280:300),cy-540,cz+elevation);
 if(angle)camera.position.applyAxisAngle(new T.Vector3(0,0,1),angle);
 camera.lookAt(cx,cy,cz);
 const light=new T.DirectionalLight(0xfff5de,2.4);
 light.position.set(focus?250:-200,-120,underside||focus==='mount'?-180:180);
 scene.add(light,new T.HemisphereLight(0xffffff,0x526575,1.45));
 renderer.render(scene,camera);
}
