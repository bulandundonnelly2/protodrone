import {createRenderer,lightScene} from './hardware.mjs';

// Rasterise the union of triangles, so overlapping parts count only once.
function silhouette(T,meshes,bounds,axis){
 const w=bounds.max[axis]-bounds.min[axis],h=bounds.max.z-bounds.min.z;
 if(!(w>0&&h>0))return 0;
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
 const ctx=canvas.getContext('2d'),v=new T.Vector3();
 for(const mesh of meshes){
  const {attributes:{position:p},index}=mesh.geometry;
  ctx.beginPath();
  for(let i=0;i<(index?.count??p.count);i+=3){
   const tri=[];
   for(let j=i;j<i+3;j++){
    v.fromBufferAttribute(p,index?index.getX(j):j).applyMatrix4(mesh.matrixWorld);
    tri.push([(v[axis]-bounds.min[axis])*512/w,(v.z-bounds.min.z)*256/h]);
   }
   const [a,b,c]=tri;
   if((b[0]-a[0])*(c[1]-a[1])<(b[1]-a[1])*(c[0]-a[0]))tri.reverse();
   ctx.moveTo(...tri[0]);ctx.lineTo(...tri[1]);ctx.lineTo(...tri[2]);ctx.closePath();
   if(i%3000===2997){ctx.fill();ctx.beginPath()}
  }
  ctx.fill();
 }
 const pixels=ctx.getImageData(0,0,512,256).data;
 let sum=0;for(let i=3;i<pixels.length;i+=4)sum+=pixels[i];
 return sum*w*h/(255*512*256*1e6);
}

export async function makeView({T,group,visible,fixed,wing,quad},canvas){
 const off=document.createElement('canvas'),renderer=await createRenderer(T,off,true);
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.1,50000);
 camera.up.set(0,0,1);lightScene(T,scene,renderer);
 const model=group.clone(),meshes=[],physical=[];
 model.visible=true;
 model.traverse(m=>{if(m.isMesh){m.visible=visible(m);if(m.visible)meshes.push(m);if(!m.userData.symbol)physical.push(m)}});
 scene.add(model);model.updateMatrixWorld(true);
 const box=new T.Box3();
 for(const mesh of meshes)box.expandByObject(mesh);
 const size=box.getSize(new T.Vector3()),centre=box.getCenter(new T.Vector3());
 if(!meshes.length||!(size.x>0&&size.z>0&&size.y>0)){renderer.dispose?.();throw Error("A solid model with measurable dimensions is required.")}
 // Measurements do not change when the designer toggles component visibility.
 const physicalBox=new T.Box3();
 for(const mesh of physical)physicalBox.expandByObject(mesh);
 const physicalSize=physicalBox.getSize(new T.Vector3());
 if(!physical.length||!(physicalSize.x>0&&physicalSize.y>0&&physicalSize.z>0)){renderer.dispose?.();throw Error('Physical mesh dimensions unavailable.')}
 const g={fixed,span:(wing?.span||physicalSize.x)/1000,front:silhouette(T,physical,physicalBox,'x'),side:silhouette(T,physical,physicalBox,'y')};
 const motors=quad?.motors;
 if(!fixed&&motors?.length===4){
  let spacing=Infinity;
  for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)spacing=Math.min(spacing,Math.hypot(motors[i].x-motors[j].x,motors[i].y-motors[j].y));
  g.minRotorSpacing=spacing/1000;
  g.armLever=Math.max(...motors.map(m=>Math.hypot(m.x,m.y)))/1000;
 }
 const original=meshes.map(m=>[m.material,m.geometry]),heat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
 let yaw=.65,pitch=.56,mode=-1,cache='',frame,playing=false,time=0,last=0,run,sequence;
 function render(){
  const {width:w,height:h}=canvas;
  renderer.setSize(w,h,false);camera.aspect=w/h;
  const r=size.length()*.52/Math.sin(.314)*Math.max(1,h/w);
  camera.position.set(Math.cos(yaw)*Math.cos(pitch),-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch)).multiplyScalar(r).add(centre);
  camera.lookAt(centre);camera.updateProjectionMatrix();
  renderer.render(scene,camera);
  // Keep a stable copy even when WebGL discards its drawing buffer.
  still.width=w;still.height=h;still.getContext('2d').drawImage(off,0,0);
 }
 const still=document.createElement('canvas');
 function tint(n){
  const kind=n===1||n===2?n:0;
  if(cache===kind)return;
  cache=kind;
  meshes.forEach((m,i)=>{
   const [material,geo]=original[i];
   if(m.geometry!==geo)m.geometry.dispose();
   m.geometry=geo;m.material=material;
   if(!kind)return;
   const p=geo.attributes.position,norm=geo.attributes.normal,colors=new Float32Array(p.count*3);
   const v=new T.Vector3(),c=new T.Color();
   for(let j=0;j<p.count;j++){
    v.fromBufferAttribute(p,j).applyMatrix4(m.matrixWorld).sub(centre);
    const f=kind===2?Math.max(0,1-Math.abs(v.x)*2/size.x):
      norm?Math.max(0,-v.fromBufferAttribute(norm,j).transformDirection(m.matrixWorld).y)**2:0;
    c.setHSL(.62-.605*f,.88,.48+.1*f).toArray(colors,j*3);
   }
   m.geometry=geo.clone();m.geometry.setAttribute('color',new T.BufferAttribute(colors,3));m.material=heat;
  });
  render();
 }
 const c=canvas.getContext('2d');
 function paint(){
  if(!run){
   c.clearRect(0,0,canvas.width,canvas.height);c.drawImage(still,0,0);return;
  }
  const w=canvas.width,h=canvas.height,t=time%6,R=run.results,value=R[mode][1];
  c.clearRect(0,0,w,h);c.save();c.scale(w,h);
  const speed=mode===3?run.inputs.gust:run.inputs.speed;
  function trails(start,end){
   if(!speed)return;
   const wind=mode===3?new T.Vector3(1,0,0):new T.Vector3(0,1,0);
   wind.transformDirection(camera.matrixWorldInverse);
   c.save();c.translate(.5,.5);c.scale(1/w,1/h);
   c.rotate(Math.atan2(-wind.y,wind.x));c.scale(w,h);c.translate(-.5,-.5);
   const ramp=sequence&&mode===0?Math.min(1,time*.7):1;
   c.globalAlpha=ramp;
   for(let i=start;i<end;i++){
    const y=.14+.72*((i*17)%41)/41;
    const x=((i*.618+time*speed*.026*(.45+.55*ramp))%1.15)-.08;
    c.beginPath();
    for(let j=0;j<12;j++){
     const u=x+j*.012;
     c.lineTo(u,y+(y>.5?1:-1)*.115*Math.exp(-40*(u-.5)**2-28*(y-.5)**2));
    }
    const jet=c.createLinearGradient(x,0,x+.132,0);
    jet.addColorStop(0,'#57ccc500');jet.addColorStop(.8,i<30?'#65dedabb':'#befaf388');jet.addColorStop(1,'#dcfff8');
    c.strokeStyle=jet;c.lineWidth=(i%3+1)*.95/h;c.stroke();
   }
   c.restore();
  }
  if(mode===0&&speed){
   // Long streamlines behind the moving tracers show the tunnel envelope.
   c.save();c.lineWidth=1/h;c.strokeStyle='#55d8d340';
   const axis=new T.Vector3(0,1,0).transformDirection(camera.matrixWorldInverse);
   c.translate(.5,.5);c.scale(1/w,1/h);c.rotate(Math.atan2(-axis.y,axis.x));c.scale(w,h);
   if(sequence)c.globalAlpha=Math.min(1,time*.7);
   for(let k=-12;k<=12;k++){
    c.beginPath();
    for(let j=-60;j<=60;j++){
     const x=j/90,y=k*.033;
     c.lineTo(x,y+Math.sign(y)*.115*Math.exp(-40*x*x-28*y*y));
    }
    c.stroke();
   }
   c.restore();
  }
  if(mode<2||mode===3)trails(0,30);
  c.restore();c.save();c.translate(w/2,h/2);
  // Gust vectors illustrate direction only; no predicted roll or attitude.
  c.drawImage(still,-w/2,-h/2);
  c.restore();c.save();c.scale(w,h);
  if(mode===0||mode===3)trails(30,41);
  if(mode===2||mode===5){
   const f=mode===5?t/6:.6+.3*Math.sin(time*3);
   c.lineWidth=3/h;c.strokeStyle='#ffbc72';
   for(const x of mode===5?[.5]:[.29,.71]){
    const y=.61+.18*f;c.beginPath();c.moveTo(x,.55);c.lineTo(x,y);c.lineTo(x-.009,y-.023);c.moveTo(x,y);c.lineTo(x+.009,y-.023);c.stroke();
   }
  }
  c.restore();
  if(mode>=4&&value!=null){
   const f=mode===4?1-t/6:t/6;
   c.fillStyle='#294540';c.fillRect(.16*w,.83*h,.68*w,7);
   c.fillStyle='#bcf586';c.fillRect(.16*w,.83*h,.68*w*f,7);
   c.font='bold '+Math.max(16,h*.034)+'px monospace';
   if(!sequence)c.fillText(mode===4?(value*t/6).toFixed(1)+' est. min / '+Math.round(f*100)+'% usable left':Math.round(value*f)+' g est. payload',w*.16,h*.81);
  }
 }
 function tick(now){
  if(playing&&now-last>32){
   const dt=Math.min(.15,(now-last)/1000);last=now;
   if(sequence){
    const s=sequence;
    s.elapsed+=dt;
    const next=s.ends.findIndex(end=>s.elapsed<end);
    if(next<0){
     sequence=null;playing=false;s.done();return;
    }
    const start=s.ends[next-1]||0;
    time=6*(s.elapsed-start)/(s.ends[next]-start);
    if(mode!==next){mode=next;tint(mode)}
    s.progress(mode,s.elapsed/s.ends.at(-1));
   }else time+=dt;
   paint();
  }
  if(playing)frame=requestAnimationFrame(tick);
 }
 function resize(){canvas.width=Math.max(300,Math.round(canvas.clientWidth*1.5));canvas.height=Math.max(200,Math.round(canvas.clientHeight*1.5));render();paint()}
 const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
 let drag;
 canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{if(!drag)return;yaw+=(e.clientX-drag[0])*.01;pitch=Math.max(-1.5,Math.min(1.5,pitch+(e.clientY-drag[1])*.01));drag=[e.clientX,e.clientY];render();paint()};
 canvas.onpointerup=canvas.onpointercancel=()=>drag=null;
 function play(active){
  cancelAnimationFrame(frame);playing=active;last=performance.now();
  if(active)frame=requestAnimationFrame(tick);
 }
 return {g,
 idle(){play(false);run=sequence=null;mode=-1;tint(0);paint()},
 start(data,progress,done){
  run=data;mode=0;time=0;tint(0);
  sequence={elapsed:0,ends:[3.6,5.5,7.3,9.5,11.5,13.5],progress,done};
  progress(0,0);paint();play(true);
 },
 show(data,n,animate=true){sequence=null;run=data;mode=n;time=0;tint(n);paint();play(animate)},
 toggle(){play(!playing);return playing},
 destroy(){observer.disconnect();cancelAnimationFrame(frame);meshes.forEach((m,i)=>{if(m.geometry!==original[i][1])m.geometry.dispose()});heat.dispose();renderer.dispose?.()}};
}

