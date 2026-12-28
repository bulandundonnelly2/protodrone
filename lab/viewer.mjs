import {createRenderer,lightScene,lime} from './hardware.mjs';
import {visiblePart} from './component-detail.mjs';
import {buildAirframe} from './model.mjs';
import {points} from './geometry.mjs';

// The same input paths give a dimensionally comparable plan even with WebGL disabled.
export function plan(paths, {detail, id='drone', title='Airframe plan', highlight=true}={}) {
  const parts=paths.filter(p=>p.lab.kind!=='opening');
  const shapes=[], all=[];
  for(const p of parts) {
    const {kind,trait,part}=p.lab;
    if(detail && detail!==kind) continue;
    const q=points(p);
    const tinted=highlight&&!!trait;
    const colour=tinted?'#c0fa65':'#bac9c8';
    const d=pts=>'M'+pts.map(([x,y])=>x.toFixed(2)+' '+(-y).toFixed(2)).join('L')+'Z';
    if(p.kind==='ellipse'){
      const x=(q[0][0]+q[1][0])/2, y=(q[0][1]+q[1][1])/2, r=Math.abs(x-q[0][0]);
      const sweep=kind==='sweep';
      shapes.push('<circle cx="'+x+'" cy="'+(-y)+'" r="'+r+'" fill="'+(sweep?'none':'#293438')+'" stroke="'+(sweep?'#738184':colour)+'" '+(sweep?'stroke-dasharray="4 4"':'')+'/>');
      if(!sweep)shapes.push('<circle cx="'+x+'" cy="'+(-y)+'" r="8" fill="#101714" stroke="#d6e5db"/>');
    } else {
      const holes=part?paths.filter(h=>h.lab.kind==='opening'&&h.lab.part===part).map(h=>d(points(h))).join(''):'';
      shapes.push('<path fill-rule="evenodd" stroke="'+colour+'" stroke-width="'+(tinted?1.25:1)+'" fill="'+(tinted?'#638f42':'#25302f')+'" d="'+d(q)+holes+'"/>');
    }
    all.push(...q);
    if(detail)break;
  }
  const xs=all.map(p=>p[0]),ys=all.map(p=>-p[1]);
  const w=Math.max(...xs)-Math.min(...xs),h=Math.max(...ys)-Math.min(...ys);
  const vb=[Math.min(...xs)-w*.05,Math.min(...ys)-h*.05,w*1.1,h*1.1].join(' ');
  return '<svg class="pd-plan" role="img" aria-labelledby="'+id+'" viewBox="'+vb+'"><title id="'+id+'">'+title+'</title><g stroke-linejoin="round">'+shapes.join('')+'</g></svg>';
}

// The legacy Lab builder bakes its lime link accent into some materials.
// Remove that accent on the review copy only, retaining any applied skin.
export function studioMaterial(source){
  const mat=source.material.clone();
  if(source.name.startsWith('bio_')&&mat.emissiveIntensity===.42&&mat.emissive?.getHex()===0x618609){
    if(!mat.map&&mat.color.getHex()===lime)mat.color.set(0xa6b4b6);
    mat.emissiveIntensity=0;
  }
  return mat;
}

// Lighting is fixed in world space. Render on demand only.
export async function preview(canvas,onLost){
  const T=await import('../assets/vendor/three.module.min.js');
  const renderer=await createRenderer(T,canvas,true);
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,.1,4000);
  camera.up.set(0,0,1);
  const model=new T.Group();
  scene.add(model);
  lightScene(T,scene,renderer);
  const defaults={yaw:.49,pitch:.455,zoom:1};
  let annotate,anchors=new Map();
  let {yaw,pitch,zoom}=defaults, drag, frame, coords=[], isolated=false;
  function draw(){
    frame=0;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h||!coords.length)return;
    const scale=Math.min(Math.max(window.devicePixelRatio||1,1.6),2,Math.sqrt(2400000/(w*h)));
    if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale))
      renderer.setSize(Math.round(w*scale),Math.round(h*scale),false);
    const cp=Math.cos(pitch);
    camera.position.set(1200*cp*Math.sin(yaw),-1200*cp*Math.cos(yaw),1200*Math.sin(pitch));
    camera.lookAt(0,0,0);
    camera.updateMatrixWorld();
    const box=new T.Box3().setFromPoints(coords.map(v=>v.clone().applyMatrix4(camera.matrixWorldInverse)));
    const size=box.getSize(new T.Vector3()), mid=box.getCenter(new T.Vector3());
    const unit=Math.max(size.x/(w*(isolated?.78:.90)),size.y/(h*(isolated?.79:.94)))/zoom;
    camera.left=mid.x-unit*w/2; camera.right=mid.x+unit*w/2;
    camera.top=mid.y+unit*h/2; camera.bottom=mid.y-unit*h/2;
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);
    if(annotate){
      const projected=new Map();
      for(const [id,v] of anchors){
        const q=v.clone().project(camera);
        projected.set(id,[(q.x+1)*w/2,(1-q.y)*h/2]);
      }
      annotate(projected,w,h);
    }
  }
  function render(){ if(!frame)frame=requestAnimationFrame(draw) }
  function release(){
    // Studio meshes below borrow geometry from the review copy, never from
    // the Studio editor. The review disposes its own geometry on exit.
    const mats=new Set();
    for(const m of model.children){if(!m.userData.borrowed)m.geometry.dispose();mats.add(m.material)}
    mats.forEach(m=>m.dispose());model.clear();
    anchors.clear();annotate=null;coords=[];
  }
  function set(paths,detail,highlight=true){
    changeView(false,false);
    isolated=detail;release();
    buildAirframe(T,model,paths,{highlight});
    // Rotate an isolated part in the plane for a legible close-up.
    if (detail && ['arm','blade'].includes(paths[0].lab.kind)) {
      const [a,b]=points(paths[0]), angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
      const rotation=new T.Matrix4().makeRotationZ(.31-angle);
      for(const m of model.children)m.applyMatrix4(rotation);
    }
    fit();
  }
  let forward=false,underneath=false;
  function changeView(next,gear=false){
    if(forward===next&&underneath===gear)return;
    underneath=gear;
    forward=next;reset();
  }
  function setStudio(group,selected,detail,tint,assembled,{shifts,warning=false,overlay,region,gear=false}={}){
    changeView(group.children.some(m=>m.name==='sculpted_body'&&m.userData.componentBody),gear);
    isolated=detail;release();
    annotate=overlay;
    group.updateMatrixWorld(true);
    for(const source of group.children){
      const hit=source.userData.sourceIds?.some(id=>selected.has(id))&&(!gear||source.name==='component_skid');
      if(!source.isMesh||!visiblePart(source,assembled)||(detail&&!hit))continue;
      const mat=studioMaterial(source);
      if(hit&&tint&&source.userData.fitting&&!gear){
        mat.color.lerp(new T.Color(0xb6f450),.28);
        mat.emissive?.set(0x638d12);mat.emissiveIntensity=.24;
      }else if(hit&&tint){
        mat.color.set(0xb6f450);mat.map=null;
        mat.emissive?.set(0x638d12);mat.emissiveIntensity=.45;
      }
      if(hit&&warning){
        mat.color.set(0xffae50);mat.map=null;
        mat.emissive?.set(0x8c3b12);mat.emissiveIntensity=.42;
      }
      let geometry=source.geometry,borrowed=true;
      if(hit&&tint&&!warning&&!source.userData.fitting&&region&&source.userData.sourceIds?.some(id=>region.ids.has(id))){
        geometry=source.geometry.clone();borrowed=false;
        const pos=geometry.attributes.position,previous=geometry.attributes.color,ys=[];
        for(let i=0;i<pos.count;i++)ys.push(new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(source.matrixWorld).y);
        const lo=Math.min(...ys),hi=Math.max(...ys),span=Math.max(1,hi-lo),rgb=[],lime=new T.Color(0xb6f450);
        for(let i=0;i<pos.count;i++){const f=(ys[i]-lo)/span,w=region.end==='nose'?Math.max(0,Math.min(1,(.38-f)/.14)):Math.max(0,Math.min(1,(f-.62)/.14));const c=previous?new T.Color().fromBufferAttribute(previous,i):source.material.color.clone();c.lerp(lime,w);rgb.push(c.r,c.g,c.b);}
        geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));mat.color.set(0xffffff);mat.vertexColors=true;mat.emissiveIntensity=0;
      }else if(hit&&tint&&mat.vertexColors){mat.vertexColors=false;}
      const mesh=new T.Mesh(geometry,mat);
      mesh.userData.borrowed=borrowed;
      source.matrixWorld.decompose(mesh.position,mesh.quaternion,mesh.scale);
      const delta=shifts&&source.userData.sourceIds?.map(id=>shifts.get(id)).find(Boolean);
      if(delta)mesh.position.add(new T.Vector3(...delta));
      if(annotate){
        const key=source.userData.sourceIds?.[0];
        if(key!=null&&!anchors.has(key)){
          anchors.set(key,new T.Box3().setFromObject(mesh).getCenter(new T.Vector3()));
        }
      }
      mesh.castShadow=true;mesh.receiveShadow=true;
      model.add(mesh);
    }
    fit();
  }
  function fit(){
    for(const m of model.children){
      m.updateMatrix();
      const a=m.geometry.attributes.position;
      for(let i=0;i<a.count;i+=Math.max(1,Math.floor(a.count/70)))
        coords.push(new T.Vector3().fromBufferAttribute(a,i).applyMatrix4(m.matrix));
    }
    render();
  }
  function reset(){({yaw,pitch,zoom}=underneath?{yaw:1.08,pitch:-.26,zoom:1}:forward?{yaw:2.55,pitch:.61,zoom:1}:defaults);render()}
  function orbit(x,y){
    yaw+=x;pitch=Math.max(-1.53,Math.min(1.56,pitch+y));render();
  }
  function magnify(k){zoom=Math.max(.7,Math.min(2.6,zoom*k));render()}
  canvas.onpointerdown=e=>{
    if(e.button!==0)return;
    drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
    orbit((drag.x-e.clientX)*.009,(e.clientY-drag.y)*.009);
    drag={x:e.clientX,y:e.clientY};
  };
  canvas.onlostpointercapture=()=>{drag=null};
  canvas.ondblclick=reset;
  canvas.onkeydown=e=>{
    const action={ArrowLeft:[.17,0],ArrowRight:[-.17,0],ArrowUp:[0,.15],ArrowDown:[0,-.15]}[e.key];
    if(action){orbit(...action);e.preventDefault()}
    if(e.key==='Home')reset();
  };
  canvas.addEventListener('webglcontextlost',onLost);
  new ResizeObserver(render).observe(canvas);
  return {set,setStudio,release,reset,magnify,render};
}
