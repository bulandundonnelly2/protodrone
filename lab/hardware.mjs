// Reusable rotational parts. All dimensions are relative to the selected
// component's drawing. These visual sections do not specify physical hardware.
export const ink=0x161e24, graphite=0x3a4449, alu=0x9aa7aa, ivory=0xe0e6e3, lime=0xb3f53d;

export function motor(band,slot,foot=true){
  band(-18,14,12,ink,20); band(-6,21,6,graphite);
  band(0,22,9,ivory,21); band(9,19.5,4,ink);
  band(13,18,2,lime); band(15,18,15,graphite,17.5,48,.65);
  for(let j=0;j<16;j++)slot(j*Math.PI/8);
  band(30,18,2.6,alu,17); band(32.6,17.1,3,ink,11);
  band(35,9,7,ink); band(42,12,2.4,alu,11);
  band(44.4,11,5,ivory,7);band(49.4,4,1.5,ink,4,6);
  if(foot){band(-39,6.5,22,graphite,10);band(-43,7,5,ink,7)}
}

export function lens(band){
  for(const [z,r,h,c] of [[18,13,5,ink],[23,11,4,alu],[26,9.5,3,ink],[28,7,2,0x23556c],[29.7,4,1,0x0a202e]])
    band(z,r,h,c);
}

// Both editors illuminate the same component materials.
export function lightScene(T,scene,renderer){
  scene.add(new T.HemisphereLight(0xf4ffff,0x7c9494,1.48));
  for(const [x,y,z,colour,intensity] of [[-400,-280,600,0xfff7ec,2.6],[220,640,220,0xdcefff,3.6],[620,-50,60,0xb8d2ef,1.1],[-260,-50,-150,0xc9e3ff,.7]]){
    const light=new T.DirectionalLight(colour,intensity);
    light.position.set(x,y,z);
    scene.add(light);
  }
  const key=scene.children.find(c=>c.isDirectionalLight);
  if(!renderer.shadowMap)return;
  renderer.shadowMap.enabled=true; renderer.shadowMap.type=T.PCFSoftShadowMap;
  key.castShadow=true; key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-390,right:390,top:390,bottom:-390,near:50,far:1800});
  key.shadow.normalBias=.55; key.shadow.bias=-.0004;
}

// WebGL is optional. Keep the editor, model and exports on the same meshes
// even in a browser with GPU acceleration disabled.
export async function createRenderer(T,canvas,alpha){
  const options={alpha,antialias:true,powerPreference:'low-power'};
  let context;
  try{context=canvas.getContext('webgl2',options)}catch{}
  if(context)return new T.WebGLRenderer({canvas,context,...options});
  const {softwarePreview}=await import('./software-preview.mjs');
  return softwarePreview(T,canvas,alpha);
}
