// The same component functions handle hand placement and generated layouts.
// An optional layer is built from parts present in the sketch. The source
// solids remain intact for the original wireframe, dimensions and DXF.
import {ink,graphite,alu,ivory,lime,motor,lens} from './hardware.mjs';

import {fittings,bladePoint,skidFloor} from './part-design.mjs';
import {pusherDimensions} from './physical-plausibility.mjs';
const dark=0x0b1116,carbon=0x253039,slate=0x536571,pi=Math.PI;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const centre=q=>{
  const x=q.map(p=>p[0]),y=q.map(p=>p[1]);
  const w=Math.max(...x)-Math.min(...x),h=Math.max(...y)-Math.min(...y);
  return {x:Math.min(...x)+w/2,y:Math.min(...y)+h/2,w,h};
};
export const visiblePart=(mesh,detail)=>detail?!mesh.userData.symbol:!mesh.userData.fitting;
export const hasParts=group=>!!group?.children.some(m=>m.userData.fitting);
export const isHybridLift=p=>p?.generatedConfiguration==='hybrid'&&p.partType==='rotor';
export const isHybridBoom=p=>p?.generatedConfiguration==='hybrid'&&p.partType==='beam';
export const hybridBoomVisualTop=19;
export const isLiftEnvelope=p=>isHybridLift(p)&&p.visualRole==='ring';

function tools(T,out,ids,name,frame=new T.Matrix4()){
  function put(geo,color,metal=.4,roughness=.38){
    const m=new T.Mesh(geo,new T.MeshStandardMaterial({
      color,metalness:metal,roughness,side:T.DoubleSide,
      ...(color===lime?{emissive:0x83bc11,emissiveIntensity:.33}:{})
    }));
    m.applyMatrix4(frame);m.name='component_'+name;
    m.userData={sourceIds:ids,fitting:true};
    m.castShadow=m.receiveShadow=true;
    out.push(m);return m;
  }
  function band(z,r,h,color,r2=r,n=36,metal=.47,x=0,y=0){
    const g=new T.CylinderGeometry(r2,r,h,n);
    g.rotateX(pi/2);g.translate(x,y,z+h/2);return put(g,color,metal);
  }
  function rim(z,r,t,color){
    return put(new T.TorusGeometry(r,t,8,64).translate(0,0,z),color);
  }
  function plate(q,z,h,color,bevel=.3){
    const v=q.map(([x,y])=>new T.Vector2(x,y));
    const g=new T.ExtrudeGeometry(new T.Shape(v),{depth:h,bevelEnabled:bevel>0,
      bevelThickness:bevel,bevelSize:bevel,bevelSegments:2});
    g.translate(0,0,z);
    return put(g,color);
  }
  function box(x,y,z,w,h,d,color,a=0){
    return put(new T.BoxGeometry(w,h,d).rotateZ(a).translate(x,y,z),color);
  }
  return {put,band,rim,plate,box};
}

function localFrame(T,b,angle,z,scale=1){
  return new T.Matrix4().makeRotationZ(angle).scale(new T.Vector3(scale,scale,scale)).setPosition(b.x,b.y,z);
}
function oriented(T,q,angle){
  const b=centre(q),c=Math.cos(angle),s=Math.sin(angle);
  const local=q.map(([x,y])=>[(x-b.x)*c+(y-b.y)*s,(y-b.y)*c-(x-b.x)*s]);
  const r=centre(local);
  return {x:b.x+r.x*c-r.y*s,y:b.y+r.x*s+r.y*c,w:r.w,h:r.h,q:local.map(([x,y])=>[x-r.x,y-r.y])};
}

// Propeller sections are generated from the editable hub and its clearance.
// The small contrasting tip belongs to the same pitched section as its blade.
function fanBlades(T,tool,r,count,z,phase=0,design){
  for(let j=0;j<count;j++){
    const angle=phase+j*2*pi/count;
    const c=Math.cos(angle),s=Math.sin(angle);
    const size=count>4?1.16:1;
    const profile=[[.12,.055,0],[.24,.085,-.03],[.49,.14,-.067],[.69,.123,-.054],
                   [.88,.084,-.01],[.92,.071,.005],[.985,.032,.039],[1,.002,.05]];
    for(const [start,end,color] of [[0,4,slate],[4,5,lime],[5,7,ink]]){
      const pos=[],faces=[],n=10;
      for(let i=start;i<=end;i++){
        const [u,v,w]=bladePoint(...profile[i],design);
        for(let k=0;k<n;k++){
          const th=k*2*pi/n,x=r*u,y=r*(w+size*v*Math.cos(th));
          const h=r*size*v*((.74-.62*u)*Math.cos(th)+.18*Math.sin(th));
          pos.push(c*x-s*y,c*y+s*x,z+h);
          if(i===start)continue;
          const a=(i-start-1)*n+k,b=(i-start-1)*n+(k+1)%n;
          faces.push(a,b,a+n,b,b+n,a+n);
        }
      }
      for(let k=1;k<n-1;k++){
        const l=n*(end-start);
        faces.push(0,k+1,k,l,l+k,l+k+1);
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(faces);g.computeVertexNormals();
      tool.put(g,color,.36,.32);
    }
  }
}

function shaft(tool,k,z,foot){
  const band=(u,r,h,color,r2=r,n,m)=>tool.band(z+u*k,r*k,h*k,color,r2*k,n,m);
  motor(band,t=>tool.band(z+17*k,1.3*k,10*k,ink,1.3*k,6,.4,17*k*Math.cos(t),17*k*Math.sin(t)),foot);
}

function propulsor(T,out,ids,b,angle,count,mount,design){
  // The pod's two axes control its diameter and length. The local z axis
  // runs aft, so rotating the parent in Sketch also rotates the propeller.
  const r=b.w/2,l=b.h/2;
  if(r<2||l<4)return false;
  const f=localFrame(T,b,angle,r*.67).multiply(new T.Matrix4().makeRotationX(pi/2));
  const t=tools(T,out,ids,'pusher',f);
  const ring=(a,u,d,v,c)=>t.band(a*l,u*r,(d-a)*l,c,v*r,48);
  ring(-1,.74,-.91,.98,alu);ring(-.91,.98,-.74,1.04,graphite);
  ring(-.74,1.04,-.68,1.045,lime);ring(-.68,1.04,.16,.98,ivory);
  ring(.16,.98,.23,.98,ink);ring(.23,.98,.44,.85,alu);
  t.band(-l-.1,.72*r,.7,ink);t.band(-l-.15,.4*r,.7,graphite,.4*r);
  t.rim(-l,.78*r,r*.085,slate);
  const k=.84*r/22,z=.44*l;
  shaft(t,k,z,false);
  const {radius,offset}=pusherDimensions(r,l);
  fanBlades(T,t,radius,count,offset,.17,design);
  // Only connect to a nearby actual support. A distant hand-placed part
  // must remain where it was put, with no invented bridge across the design.
  if(mount){
    const [x,y]=mount,dx=b.x-x,dy=b.y-y,len=Math.hypot(dx,dy);
    if(len>r*.45&&len<5*r){
      const frame=localFrame(T,{x,y},Math.atan2(dy,dx),0);
      const arm=tools(T,out,ids,'mount',frame);
      const q=[[-r,-r],[len,-r*.6],[len,r*.8],[-r,r*1.6]];
      arm.plate(q,-r*.2,r*.52,graphite,.55);
      arm.plate(q,r*.32,r*.23,alu,.35);
    }
  }
  return true;
}

function guarded(T,out,ids,ring,inner,hub,angle,count,blade,foot,design){
  const r=Math.min(ring.w,ring.h)/2,R=inner?Math.min(inner.w,inner.h)/2:.93*r;
  if(R<5||R>=r||Math.hypot(hub.x-ring.x,hub.y-ring.y)>.35*R)return false;
  const s=r/48;
  const t=tools(T,out,ids,'guard',localFrame(T,ring,0,0));
  const hoop=(r1,r2,z1,z2,c)=>{
    const poly=[[r1,z1],[r2-1,z1],[r2,z1+1],[r2,z2-1],[r2-1,z2],[r1,z2],[r1,z1]];
    const g=new T.LatheGeometry(poly.map(([x,y])=>new T.Vector2(x,y*s)),64);
    g.rotateX(pi/2);t.put(g,c);
  };
  hoop(R,r+1,-7,7,carbon);
  hoop(R,r+1,7,10,inner?alu:graphite);
  t.rim(9.5*s,R+1*s,.82*s,lime);
  const motorTool=tools(T,out,ids,'motor',localFrame(T,hub,0,0));
  const k=clamp(hub.w/29,.28*s,.59*s);
  for(let j=0;j<3;j++){
    const theta=angle+.5+j*2*pi/3;
    const dx=ring.x-hub.x+R*Math.cos(theta),dy=ring.y-hub.y+R*Math.sin(theta);
    motorTool.box(dx*.5,dy*.5,-3*s,Math.hypot(dx,dy)+s,4*s,5*s,graphite,Math.atan2(dy,dx));
  }
  const z=foot?0:-6*s;
  shaft(motorTool,k,z,foot);
  const bladeR=Math.min(R-2*s-Math.hypot(hub.x-ring.x,hub.y-ring.y),blade?.radius||R*.93);
  if(bladeR>k*16)fanBlades(T,motorTool,bladeR,count,z+40*k,blade?.angle??angle,design);
  return true;
}

function openHybridLift(T,out,ids,ring,hub,angle,blade,design){
 const r=Math.min(ring.w,ring.h)/2;
 if(r<5||Math.hypot(hub.x-ring.x,hub.y-ring.y)>r*.2)return false;
 const k=clamp(hub.w/29,.28*r/48,.59*r/48);
 const t=tools(T,out,ids,'open_lift',localFrame(T,hub,0,hybridBoomVisualTop));
 t.band(-1,Math.max(hub.w*.6,7),2,graphite);
 shaft(t,k,18*k,false);
 fanBlades(T,t,Math.min(r*.87,blade?.radius||r*.87),2,58*k,blade?.angle??angle,design);
 return true;
}
function hatch(T,out,ids,b,angle,z){
  const w=b.w,h=b.h;
  if(w<8||h<8)return false;
  const t=tools(T,out,ids,'hatch',localFrame(T,b,angle,z)),scale=q=>b.q.map(([x,y])=>[x*q,y*q]);
  t.plate(scale(1.025),-7,8,ink,.6);
  t.plate(scale(.97),.9,3,graphite,.9);
  t.plate(scale(.90),3.9,.8,carbon,.35);
  for(const side of [-1,1]){
    for(let row=0;row<5;row++){
      const y=h*(-.13+row*.08);
      t.box(w*.18*side,y,4.99,w*.215,h*.043,.58,dark,side*.13);
      t.box(w*.18*side,y-.018*h,5.3,w*.208,h*.011,.2,slate,side*.13);
    }
    for(const end of [-1,1]){
      const x=side*w*.265,y=h*.32*end;
      t.band(4.8,1.35,.7,alu,1.2,10,.44,x,y);
      t.band(5.48,.65,.14,ink,.64,6,.48,x,y);
    }
  }
  t.box(0,h*.31,5,w*.167,2,.9,lime);
  return true;
}

function optic(T,out,ids,b,angle,z){
  const k=Math.min(b.w/25,b.h/14);
  if(k<.2)return false;
  const t=tools(T,out,ids,'optic',localFrame(T,b,angle,z,k));
  t.band(-10,14,11,ink,13);t.band(1,12.7,2,alu,11);t.band(3,10,2,carbon,9);
  t.band(5,7.4,1,0x183946,7);t.rim(5,8,.6,slate);t.box(0,-11,2,6,1.6,1.3,lime);
  // The gimbal faces along the component's own forward axis.
  const f=localFrame(T,b,angle,-8*k,k).multiply(new T.Matrix4().makeRotationX(-pi/2));
  const g=tools(T,out,ids,'lens',f);
  g.band(0,16,17,carbon,16);g.band(16,16,3,graphite,14);
  lens(g.band);g.rim(30,6.9,.5,0x63bcd8);
  g.band(30.6,1.2,.3,0x93e1e7,1,12,.2,-2.5,-1.4);
  return true;
}

// Bucket triangles in plan so surface-aligned details follow the current
// sculpt accurately without raycasting the whole aircraft at every point.
function topSurface(mesh,b){
  const p=mesh.geometry.attributes.position,ix=mesh.geometry.index?.array;
  const bins=new Map(),step=Math.max(b.w,b.h)/24;
  const bin=(x,y)=>Math.floor((x-b.x)/step)+64*Math.floor((y-b.y)/step);
  for(let i=0;i<(ix?.length||p.count);i+=3){
    const [a,d,e]=[0,1,2].map(j=>ix?ix[i+j]:i+j);
    const x=p.getX(a),y=p.getY(a),z=p.getZ(a),u=p.getX(d)-x,v=p.getY(d)-y,m=p.getX(e)-x,n=p.getY(e)-y;
    const det=u*n-v*m;
    if(Math.abs(det)<1e-8||Math.max(z,p.getZ(d),p.getZ(e))<0)continue;
    const t={x,y,z,u,v,m,n,det,s:p.getZ(d)-z,r:p.getZ(e)-z};
    const low=bin(x+Math.min(0,u,m),y+Math.min(0,v,n)),high=bin(x+Math.max(0,u,m),y+Math.max(0,v,n));
    const cols=(high-low)%64;
    for(let j=low;j<=high;j+=64)for(let k=j;k<=j+cols;k++){
      if(!bins.has(k))bins.set(k,[]);
      bins.get(k).push(t);
    }
  }
  return (x,y)=>{
    for(const t of bins.get(bin(x,y))||[]){
      const a=((x-t.x)*t.n-(y-t.y)*t.m)/t.det,b=((y-t.y)*t.u-(x-t.x)*t.v)/t.det;
      if(a>=-1e-6&&b>=-1e-6&&a+b<=1.000001)return t.z+a*t.s+b*t.r;
    }
    return null;
  };
}

function section(q,x){
  let low=Infinity,high=-Infinity;
  for(let j=q.length-1,i=0;i<q.length;j=i++){
    const [a,b]=q[j],[u,v]=q[i];
    if((x<a)===(x<u))continue;
    const y=b+(v-b)*(x-a)/(u-a);
    low=Math.min(low,y);high=Math.max(high,y);
  }
  return high>low?[low,high]:null;
}

// Parametric strips track the panel perimeter rather than a fixed texture.
// Only draw where there is continuous support, skipping gaps and inlets.
function panel(T,out,mesh,q,type,angle,side,hasHoles,getZ){
  const b=oriented(T,q,angle),t=tools(T,out,mesh.userData.sourceIds,'panel');
  if(Math.min(b.w,b.h)<16)return;
  const c=Math.cos(angle),s=Math.sin(angle);
  const world=(x,y)=>[b.x+x*c-y*s,b.y+y*c+x*s];
  function strip(u0,u1,v0,v1,color,rise=.58){
    const positions=[],indices=[],nx=Math.max(3,Math.ceil((u1-u0)*b.w/3)),ny=Math.max(2,Math.ceil((v1-v0)*b.h/3));
    if(nx*ny>6500)return;
    const valid=[];
    for(let i=0;i<=nx;i++){
      const x=(u0+(u1-u0)*i/nx-.5)*b.w*side,range=section(b.q,x);
      for(let j=0;j<=ny;j++){
        const v=v0+(v1-v0)*j/ny;
        const [a,d]=world(x,range?range[0]+(range[1]-range[0])*v:0);
        const z=range&&getZ(a,d),id=valid.length;
        valid.push(z!=null);positions.push(a,d,(z??0)+rise);
        if(i&&j&&valid[id]&&valid[id-1]&&valid[id-ny-1]&&valid[id-ny-2]){
          const l=id-ny-2;
          if(side>0)indices.push(l,id-1,id,l,id,l+1);
          else indices.push(l,id,id-1,l,l+1,id);
        }
      }
    }
    if(!indices.length)return;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();
    const m=t.put(g,color,.32,.48);
    m.material.polygonOffset=true;m.material.polygonOffsetFactor=-1;
  }
  if(type==='body'){
    // Follow the fuselage sides, clear of the working centre of the skin.
    const swap=b.q.map(([x,y])=>[y,x]);
    for(const dir of [-1,1]){
      const coords=[];
      for(let i=0;i<=40;i++){
        const u=i/40,y=(u*.68-.34)*b.h,cut=section(swap,y);
        if(!cut)continue;
        const x=(cut[0]+cut[1])/2+dir*(cut[1]-cut[0])*(.35+.063*Math.cos(2*pi*u));
        const [a,d]=world(x,y),z=getZ(a,d);
        if(z!=null)coords.push(new T.Vector3(a,d,z+.2));
      }
      if(coords.length===41){
        const line=new T.CatmullRomCurve3(coords);
        t.put(new T.TubeGeometry(line,72,.82,6,false),graphite);
        t.put(new T.TubeGeometry(new T.CatmullRomCurve3(coords.slice(22,33)),22,1.12,8,false),lime);
      }
    }
    return;
  }
  if(hasHoles){
    strip(.073,.092,.115,.883,graphite);
    strip(.10,.121,.115,.883,lime);
    strip(.907,.992,.02,.98,carbon);
    strip(.88,.9,.015,.985,lime);
  }else{
    strip(.06,.07,.1,.92,graphite);
    strip(.21,.806,.041,.237,ink,.52);
    strip(.22,.796,.056,.217,slate,.89);
    strip(.218,.8,.242,.254,graphite,.46);
    for(const u of [.28,.66]){
      strip(u,u+.024,.178,.289,dark,1.13);
      strip(u+.006,u+.018,.188,.268,alu,1.46);
    }
    strip(.853,.873,.02,.986,lime,.78);
    strip(.885,.999,.01,.99,carbon,.71);
    strip(.13,.836,.894,.906,graphite,.7);
  }
}

function makeTransform(part){
  return clamp(-(Number(part.partAngle)||0),-360,360)*pi/180;
}

export function buildComponents(T,group,paths,parts){
  const byId=new Map(),sets=new Map(),out=[],symbols=new Set();
  group.updateMatrixWorld(true);
  for(const m of group.children){
    if(m.userData.fitting)continue;
    for(const id of m.userData.sourceIds||[])byId.set(id,m);
  }
  for(const part of parts){
    const p=paths[part.indices[0]];
    if(!p||p.lab||p.formIntent||p.partGroup==null||!part.q.length)continue;
    const entry={part,p,mesh:byId.get(p.id)};
    if(!sets.has(p.partGroup))sets.set(p.partGroup,[]);
    sets.get(p.partGroup).push(entry);
  }
  const hulls=parts.filter(d=>d.solid&&['body','shell','form','panel'].includes(d.role))
    .map(d=>({d,mesh:byId.get(paths[d.indices[0]].id),b:centre(d.q)})).filter(f=>f.mesh);
  const ray=new T.Raycaster(),down=new T.Vector3(0,0,-1);
  function height({x,y}){
    ray.set(new T.Vector3(x,y,300),down);
    return ray.intersectObjects(hulls.map(f=>f.mesh),false)[0]?.point.z||0;
  }
  function mount(b){
    let best=null,gap=Infinity;
    for(const {d} of hulls)for(const [x,y] of d.q){
      const dist=Math.hypot(b.x-x,b.y-y);
      if(dist<gap){best=[x,y];gap=dist}
    }
    return best;
  }
  for(const set of sets.values()){
    const {p,part,mesh}=set[0],angle=makeTransform(p),kind=p.partType;
    const ids=set.flatMap(s=>s.part.indices.map(i=>paths[i].id));
    const b=oriented(T,part.q,angle);
    if(![b.x,b.y,b.w,b.h].every(Number.isFinite)||Math.max(b.w,b.h)>1800)continue;
    let fitted=false;
    if(mesh&&part.tagged&&(part.role==='body'||part.role==='shell')){
      if(part.role==='body')mesh.userData.componentBody=true;
      const anchor=hulls.find(h=>h.d.role==='body');
      const side=anchor&&b.x<anchor.b.x?-1:1;
      const onPanel=topSurface(mesh,centre(part.q));
      panel(T,out,mesh,part.q,part.role,angle,side,!!part.holes?.length,onPanel);
      // Detail strokes belonging to a placed panel become flush seams.
      // Preserve the original raised curves when inspecting the raw sculpt.
      for(const d of set){
        if(d.part.role!=='rib'||!d.mesh||d.p.visualRole!=='detail')continue;
        const points=[];
        for(const [x,y] of d.part.q){
          const z=onPanel(x,y);
          if(z!=null)points.push(new T.Vector3(x,y,z+.22));
        }
        if(points.length<3||points.length!==d.part.q.length)continue;
        const seam=tools(T,out,[d.p.id],'seam');
        seam.put(new T.TubeGeometry(new T.CatmullRomCurve3(points),points.length*2,.76,6,false),graphite);
        symbols.add(d.mesh);
      }
    }
    if(!mesh&&kind!=='rotor')continue;
    if(kind==='pusher'&&part.role==='pod')
      fitted=propulsor(T,out,ids,b,angle,clamp(Math.round(p.bladeCount)||3,2,6),mount(b),p.partDesign);
    if(kind==='hatch'&&part.role==='pod')fitted=hatch(T,out,ids,b,angle,height(b));
    if(kind==='optic'&&part.role==='pod')fitted=optic(T,out,ids,b,angle,height(b));
    if(kind==='fan'||kind==='rotor'){
      const rings=set.filter(v=>v.part.role==='ring').map(s=>centre(s.part.q)).sort((a,b)=>b.w-a.w);
      const hub=set.find(s=>s.part.role==='hub');
      const blade=set.find(s=>s.part.role==='blade');
      const isFan=kind==='fan';
      if(!hub?.mesh||rings.length!==(isFan?2:1))continue;
      // In older open frames the two edges cross. Their signed area can be
      // zero, but the paired endpoints still describe an editable rotor.
      let outline=blade?.part.q;
      if(!isFan&&!outline){
        const edges=paths.filter(v=>v.partGroup===p.partGroup&&v.surfaceRole==='blade'&&!v.formIntent);
        if(edges.length!==2||edges[0].surfaceGroup!==edges[1].surfaceGroup)continue;
        outline=edges.flatMap(v=>[v.pts[0],v.pts.at(-1)]).map(v=>[v.x-450,350-v.y]);
      }
      const h=centre(hub.part.q);
      let span;
      if(outline){
        const tip=outline.reduce((u,v)=>Math.hypot(u[0]-h.x,u[1]-h.y)>Math.hypot(v[0]-h.x,v[1]-h.y)?u:v);
        span={radius:Math.hypot(tip[0]-h.x,tip[1]-h.y),angle:Math.atan2(tip[1]-h.y,tip[0]-h.x)};
      }
      fitted=isHybridLift(p)?openHybridLift(T,out,ids,rings[0],h,angle,span,p.partDesign):guarded(T,out,ids,rings[0],rings[1],h,angle,isFan?clamp(Math.round(p.bladeCount)||5,2,6):2,span,!isFan,p.partDesign);
    }
    if(kind==='beam'&&part.role==='frame'&&part.tagged){
      const t=tools(T,out,ids,'beam');
      const shrink=k=>part.q.map(([u,v])=>[b.x+(u-b.x)*k,b.y+(v-b.y)*k]);
      const hybrid=isHybridBoom(p),top=hybrid?hybridBoomVisualTop:10;
      t.plate(part.q,-3,4,ink,.5);t.plate(part.q,1,top-2,slate,.75);
      t.plate(shrink(.95),top-1,1,carbon,.3);
      const a=part.q[0],d=part.q[Math.floor(part.q.length/2)-1];
      const w=Math.hypot(d[0]-a[0],d[1]-a[1]),r=Math.atan2(d[1]-a[1],d[0]-a[0]);
      if(!hybrid)t.box(b.x,b.y,10.4,w*.69,3.5,1,lime,r);
      fitted=true;
    }
    if(fitted)for(const s of set)if(s.mesh)symbols.add(s.mesh);
  }
  for(const {kind,ids,q,s,rake,profiles,knees,landing,bottom,thickness,radius,halfLength} of fittings(paths)){
    const first=out.length,tool=tools(T,out,ids,kind),xy=q.map(([x,y])=>[x-450,350-y]);
    const v=(i,z)=>new T.Vector3(...xy[i],z);
    if(kind==='mount'){
      tool.plate(xy,1-thickness,thickness,graphite);
      tool.plate(xy,-thickness,1.2,alu);
    }else if(kind==='skid'&&landing){
      const floating=landing==='floats';
      const strut=(a,b,r,c)=>tool.put(new T.TubeGeometry(new T.LineCurve3(a,b),1,r,12,false),c);
      for(const [i,j] of [[0,1],[3,2]]){
        const a=v(i,-21),b=v(j,bottom+(floating?radius:4));
        tool.band(-29,8,7,graphite,9,18,.4,a.x,a.y);
        if(landing==='hinge'){
          const [kx,ky,kz]=knees[i===0?0:1],knee=new T.Vector3(kx-450,350-ky,kz);
          const link=(start,end,r0,r1,color)=>{
            const axis=end.clone().sub(start),mid=start.clone().lerp(end,.5);
            const rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.clone().normalize());
            tool.put(new T.CylinderGeometry(r1,r0,start.distanceTo(end),16).applyQuaternion(rot).translate(mid.x,mid.y,mid.z),color);
          };
          const root=a.clone();root.z=-29;
          const shoulder=root.clone().lerp(knee,.32);
          link(root,shoulder,7,9+4*s,slate);
          link(shoulder,knee,9+4*s,6,slate);
          link(knee,b,4.4,3.1,alu);
          const pin=root.clone().sub(knee).cross(b.clone().sub(knee)).normalize();
          const axle=u=>knee.clone().addScaledVector(pin,u);
          link(axle(-7),axle(7),9,9,graphite);
          link(axle(-8),axle(8),4,4,lime);
        }else if(landing==='extension'){
          const joint=a.clone().lerp(b,.38);
          strut(a,joint,6,slate);strut(joint,b,4,alu);
          strut(a.clone().lerp(b,.32),a.clone().lerp(b,.44),7,graphite);
        }else strut(a,b,landing==='pads'?8:5,slate);
        if(!floating){
          tool.band(bottom,radius,4,ink,radius,28,.15,b.x,b.y);
          tool.band(bottom+4,radius,4,graphite,radius*.65,28,.3,b.x,b.y);
        }
      }
      if(floating){
        const c=v(1,bottom+radius).lerp(v(2,bottom+radius),.5);
        tool.put(new T.SphereGeometry(1,40,24).scale(radius,halfLength,radius).translate(c.x,c.y,c.z),ivory);
      }
    }else if(kind==='skid'){
      const floor=bottom??skidFloor(s);
      const tube=(points,r,c)=>tool.put(new T.TubeGeometry(new T.CatmullRomCurve3(points),18,r,8,false),c);
      for(const [i,j] of [[0,1],[3,2]]){
        const a=v(i,0),b=v(j,floor).lerp(v(3-j,floor),.19);
        const profile=profiles?profiles[i===0?0:1].map(([x,y,z])=>new T.Vector3(x-450,350-y,z)):[a,a.clone().lerp(b,.55).add(new T.Vector3(0,18*rake*s,0)),b];
        tube(profile,3.6,slate);
      }
      const a=v(1,floor),b=v(2,floor);
      tube([v(1,floor+6+20*rake*s),a.clone().lerp(b,.15),a.clone().lerp(b,.8),b],4.4,graphite);
    }else{
      const h=15+52*s,geo=new T.BufferGeometry(),points=[];
      for(const dx of [-2,2])for(const i of [0,1,2,3])points.push(...v(i,i===1||i===2?h:0).add(new T.Vector3(dx,0,0)).toArray());
      geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
      const faces=[0,1,2,0,2,3,4,6,5,4,7,6];
      for(let i=0;i<4;i++){const j=(i+1)%4;faces.push(i,j,j+4,i,j+4,i+4)}
      geo.setIndex(faces);geo.computeVertexNormals();tool.put(geo,alu);
    }
    for(let i=first;i<out.length;i++)out[i].userData.fitting=false;
  }
  for(const m of symbols)m.userData.symbol=true;
  for(const m of out)group.add(m);
  return out;
}
