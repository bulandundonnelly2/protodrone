import {references} from './references.mjs';
import {points} from './geometry.mjs';

// Used by the lab and the editor. Derive geometry directly from each editable outline.
// Each mesh keeps the IDs of the curves it came from for picking, the Lens and OBJ export.
const ink=0x161e24, graphite=0x3a4449, alu=0x9aa7aa, ivory=0xe0e6e3, lime=0xb3f53d;
const centre = q => q.reduce(([x,y],[u,v])=>[x+u/q.length,y+v/q.length],[0,0]);
const shift = (q,k) => {
  const [x,y]=centre(q);
  return q.map(([u,v])=>[x+(u-x)*k,y+(v-y)*k]);
};
function inside([x,y],q) {
  let hit=false;
  for (let j=q.length-1,i=0;i<q.length;j=i++){
    const [a,b]=q[i], [c,d]=q[j];
    if ((b>y)!==(d>y) && x<(c-a)*(y-b)/(d-b)+a) hit=!hit;
  }
  return hit;
}
function intersects(a,b){
  const side=([x,y],[u,v],[s,t])=>(u-x)*(t-y)-(s-x)*(v-y);
  return a.some((u,i)=>b.some((p,j)=>{
    const v=a[(i+1)%a.length], q=b[(j+1)%b.length];
    return side(u,v,p)*side(u,v,q)<0 && side(p,q,u)*side(p,q,v)<0;
  }));
}
function openPoints(p) {
  const q=points(p);
  if(q.length>2 && Math.hypot(q[0][0]-q.at(-1)[0],q[0][1]-q.at(-1)[1])<.001)q.pop();
  return q;
}
export function buildAirframe(T, group, paths) {
  let sources = [], label;
  const materials = new Map();
  function put(geo,c,x=0,y=0,z=0,metal=.32,rough=.37) {
    const key=[c,metal,rough].join('/');
    if (!materials.has(key)) materials.set(key,new T.MeshStandardMaterial({
      color:c, metalness:metal, roughness:rough, side:T.DoubleSide,
      ...(c===lime?{emissive:0x618609,emissiveIntensity:.42}:{})
    }));
    const m=new T.Mesh(geo,materials.get(key));
    m.position.set(x,y,z); m.name='bio_'+label;
    m.userData.sourceIds=sources;
    m.castShadow=true; m.receiveShadow=true;
    group.add(m);
    return m;
  }
  const cyl=(x,y,z,r,h,c,r2=r,n=32,metal=.44)=>{
    const g=new T.CylinderGeometry(r2,r,h,n);
    g.rotateX(Math.PI/2);
    return put(g,c,x,y,z,metal);
  };
  function slab(q,z,h,c,b=.55,holes=[]){
    const verts=pts=>pts.map(([x,y])=>new T.Vector2(x,y));
    const shape=new T.Shape(verts(q));
    for(const cut of holes) shape.holes.push(new T.Path(verts(cut)));
    const g=new T.ExtrudeGeometry(shape,{depth:h-2*b,bevelEnabled:b>0,bevelThickness:b,bevelSize:b,bevelSegments:2,steps:1});
    return put(g,c,0,0,z+b);
  }
  const openings=paths.filter(p=>p.lab?.kind==='opening');
  const used=new Set();
  for(const p of paths){
    if(!p.lab)continue;
    label=p.lab.kind;
    sources=[p.id];
    const q=openPoints(p),[x,y]=centre(q);
    const active=!!p.lab.trait;
    if(label==='shaft' && q.length===2){
      const s=Math.max(.1,Math.min(3,Math.abs(q[0][0]-x)/19));
      const band=(z,r,h,c,r2=r,n,metal)=>cyl(x,y,z,r*s,h,c,r2*s,n,metal);
      band(-18,14,12,ink,20); band(-6,21,6,graphite);
      band(0,22,9,ivory,21); band(9,19.5,4,ink);
      band(13,18,2,lime); band(15,18,15,graphite,17.5,48,.65);
      for(let j=0;j<16;j++){
        const t=j*Math.PI/8;
        cyl(x+17*s*Math.cos(t),y+17*s*Math.sin(t),17,1.3*s,10,ink,1.3*s,6);
      }
      band(30,18,2.6,alu,17); band(32.6,17.1,3,ink,11);
      band(35,9,7,ink); band(42,12,2.4,alu,11);
      band(44.4,11,5,ivory,7);band(49.4,4,1.5,ink,4,6);
      // Four short landing feet under the motor mounts.
      band(-39,6.5,22,graphite,10); band(-43,7,5,ink,7);
    }
    if(label==='arm'||label==='deck'){
      const cuts=[];
      for(const h of openings){
        if(h.lab.part!==p.lab.part || h.dnaBatches?.[0]!==p.dnaBatches?.[0]) continue;
        const poly=openPoints(h);
        if(poly.length<3 || !poly.every(pt=>inside(pt,q)) || intersects(poly,q) ||
          cuts.some(old=>poly.some(pt=>inside(pt,old)) || old.some(pt=>inside(pt,poly)) || intersects(poly,old))) continue;
        cuts.push(poly); used.add(h.id); sources.push(h.id);
      }
      if(q.length<3)continue;
      if(label==='arm'){
        slab(q,-6,12,active ? lime : alu,.6,cuts);
        slab(q,-9,3,ink,.18,cuts);
      }else{
        slab(shift(q,1.06),26,4,ink);
        slab(q,30,4,active ? lime : graphite,.15,cuts);
        if(!active){
          for(let j=0;j<6;j++) for(const sign of [-1,1]){
            const y0=y+10+j*6;
            slab([[5,0],[27,4],[27,6],[5,2]].map(([u,v])=>[x+sign*u,y0+v]),34,.8,ink,.1);
          }
          slab([[-3,-38],[3,-38],[3,-19],[-3,-19]].map(([u,v])=>[x+u,y+v]),34,.85,lime,.1);
        }
      }
    }
    if(label==='blade' && q.length>2){
      const m=p.lab.edgeCount, stations=references[p.lab.diameter]?.stations;
      if(!stations||![18,205].includes(m)||q.length!==m+20){
        slab(q,38,3.6,active?lime:alu,.18);
        continue;
      }
      // Match each leading-edge point to the sparse trailing edge and the reference
      // pitch station. The rounded cross-section is illustrative, not measured.
      const vertices=[],indices=[],sides=12;
      const fine=(m-1)/(stations.length-1);
      for(let i=0;i<=m;i++){
        const station=Math.max(0,i-1)/fine,j=Math.floor(station),f=station-j;
        const a=q[i],b=q[q.length-1-(i?j+1:0)],c=q[q.length-3-j];
        const u=b[0]+(c[0]-b[0])*f, v=b[1]+(c[1]-b[1])*f;
        const beta=(stations[j][2]*(1-f)+(stations[j+1]||stations[j])[2]*f)*Math.PI/180;
        const width=Math.hypot(u-a[0],v-a[1]),rise=Math.tan(beta)*width;
        const nominal=i?p.lab.diameter*12.7*(stations[j][1]*(1-f)+(stations[j+1]||stations[j])[1]*f)*Math.cos(beta):width;
        for(let k=0;k<sides;k++){
          const t=2*k*Math.PI/sides,alpha=.5-.5*Math.cos(t);
          vertices.push(a[0]+alpha*(u-a[0]),a[1]+alpha*(v-a[1]),
            40+(1-alpha)*rise-.5*nominal*Math.tan(beta)+.055*nominal*Math.sin(t));
          if(i){
            const s=(i-1)*sides+k,d=(i-1)*sides+(k+1)%sides;
            indices.push(s,d,s+sides,d,d+sides,s+sides);
          }
        }
      }
      for(let j=1;j<sides-1;j++){
        const k=m*sides;
        indices.push(0,j+1,j,k,k+j,k+j+1);
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices);
      g.computeVertexNormals();put(g,active?lime:0x98a7ac);
    }
    if(label==='hull' && q.length===20){
      // Loft rounded casing sections through the ten editable station pairs.
      function shell(z0,z1,k,color){
        const vertices=[],indices=[], N=14;
        for(let i=0;i<10;i++){
          const [ax,ay]=q[i],[bx,by]=q[19-i];
          for(let j=0;j<=N;j++){
            const f=j/N, dz=(z1-z0)*(.87+.13*Math.cos((f-.5)*Math.PI));
            const edge=(f-.5)*k, cap=1-Math.pow(Math.abs(2*f-1),7)*.14;
            const high=dz*cap*(i===0?.66:i>6 ? 1-(i-6)*.235:1);
            vertices.push((ax+bx)/2+(ax-bx)*edge,(ay+by)/2+(ay-by)*edge,z0+high);
          }
        }
        const bottom=vertices.length/3;
        for(let i=0;i<bottom;i++) vertices.push(vertices[i*3],vertices[i*3+1],z0);
        const face=(a,b,c,d)=>indices.push(a,b,c,a,c,d);
        for(let i=0;i<bottom-1;i++){
          const next=i+N+1;
          if(i% (N+1)<N){
            if(next<bottom){
              face(i,i+1,next+1,next);
              face(i+bottom,next+bottom,next+bottom+1,i+bottom+1);
            }
            if(i<N)face(i,i+bottom,i+bottom+1,i+1);
            if(next>=bottom)face(i+1,i+1+bottom,i+bottom,i);
          }
          if(next<bottom){
            if(i%(N+1)===0)face(i,next,next+bottom,i+bottom);
            if(i%(N+1)===N)face(i,i+bottom,next+bottom,next);
          }
        }
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices);
        g.computeVertexNormals();put(g,color);
      }
      shell(-5,-28,.96,ink);
      slab(q,-6,4,graphite,1);
      shell(-2,30,1,active ? lime : ivory);
      for(let side of [1,-1]) {
        const [a,b]=q[side===1?5:14];
        cyl(a-side*6,b+2,22,2.1,1.6,ink,2.1,8);
        const [u,v]=q[side===1?2:17];
        cyl(u-side*5,v,22,2.1,1.5,ink,2.1,8);
      }
    }
    if(label==='optic'&&q.length>2){
      slab(q,-30,28,graphite,2);
      for(const [dy,r,h,c] of [[-18,13,5,ink],[-23,11,4,alu],[-26,9.5,3,ink],[-28,7,2,0x234b5b],[-29,4,1,ink]]){
        const lens=cyl(x,y+dy,-13,r,h,c,r,36,.38);
        lens.rotation.x=Math.PI/2;
      }
    }
  }
  return openings.filter(p=>!used.has(p.id));
}
