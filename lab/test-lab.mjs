import {openPoints,inside} from './outlines.mjs';
import {sparVoids} from './quad-layout.mjs';
import {gravity} from './engineering.mjs';
import {trim} from './quad-checks.mjs';

// Same nominal stock convention as quadChecks. Integrate first moments
// rather than assuming symmetric edits. Negative heights remove material.
export function frameStock(paths,density){
 if(!(density>0&&Number.isFinite(density)))throw Error('Enter a positive density.');
 let polar=0,volume=0,mx=0,my=0,rails=0,removed=0;
 function prism(q,h){
  let a=0,b=0,c=0,jz=0;
  for(let i=0;i<q.length;i++){
   const [x,y]=q[i],[u,v]=q[(i+1)%q.length],d=x*v-u*y;
   jz+=d*(x*x+x*u+u*u+y*y+y*v+v*v);
   a+=d;b+=(x+u)*d;c+=(y+v)*d;
  }
  const factor=Math.sign(a)*h;
  if(h<0)removed-=factor*a/2;
  // Integrate r² about the fixed plan origin, counting voids negatively.
  polar+=factor*jz/12;
  volume+=factor*a/2;mx+=factor*b/6;my+=factor*c/6;
 }
 const depth=paths.find(p=>p.lab?.kind==='arm')?.lab.sectionSize??15;
 for(const p of paths){
  const k=p.lab?.kind;
  if(!['arm','bridge','brace','opening'].includes(k)||p.lab.part==='deck')continue;
  const q=openPoints(p);
  const before=volume;
  prism(q,k==='opening'?-depth:k==='brace'?10:k==='arm'?depth:15);
  if(k==='brace')rails+=volume-before;
  if(k==='arm'&&p.lab.section==='tube'){
   if(q.length!==28||!(p.lab.wall>=2&&p.lab.wall<=4))throw Error('Restore hollow arm stations and wall thickness.');
   for(const i of [4,8])prism([q[i],q[i+1],q[26-i],q[27-i]],p.lab.nodeRise??0);
   for(const hole of sparVoids(q,p.lab.wall))prism(hole,2*p.lab.wall-depth);
  }
 }
 if(!(volume>0&&[volume,mx,my].every(Number.isFinite)))throw Error('Frame volume unavailable.');
 const grams=density/1000;
 return {volume,yawInertia:polar*grams/1e6,g:volume*grams,x:mx/volume,y:my/volume,
  rails:rails*grams,removed:removed*grams,gross:(volume+removed-rails)*grams};
}
export function balance(stock,motors,items,thrust){
 if(motors.length!==4||!items.length||!items.every(p=>[p.x,p.y,p.g].every(Number.isFinite)&&p.g>=0))throw Error('Complete the component mass and position fields.');
 const all=[stock,...items],mass=all.reduce((s,p)=>s+p.g,0);
 const moment=k=>all.reduce((s,p)=>s+p.g*p[k],0)/mass;
 const x=moment('x'),y=moment('y'),weight=mass*gravity/1000;
 // trim returns loads grouped by spin. The drawing uses physical station order.
 const sorted=[...motors].sort((a,b)=>b.spin-a.spin);
 const t=thrust>0&&Number.isFinite(thrust)?trim(sorted,{mass,x,y,thrust}):null;
 return {mass,x,y,weight,ratio:t?4*thrust/weight:null,reserve:t?.reserve,
  possible:t?t.reserve>=0&&t.minimum>=0:null,loads:t?motors.map(m=>t.loads[sorted.indexOf(m)]):[]};
}
function clip(q,z,sign){
 const cut=[];
 for(let i=0;i<q.length;i++){
  const a=q[i],b=q[(i+1)%q.length],keep=(a.z-z)*sign>=0;
  if(keep)cut.push(a);
  if(keep!==((b.z-z)*sign>=0)){
   const t=(z-a.z)/(b.z-a.z);
   cut.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z});
  }
 }
 return cut;
}
// Conservative disk spanning both blades' extreme elevations over one
// revolution. Clip each triangle to the slab before checking its projection.
export function hitsDisk(points,d){
 if(points.every(p=>p.z<d.bottom)||points.every(p=>p.z>d.top))return false;
 const poly=clip(clip(points,d.bottom,1),d.top,-1).map(p=>[p.x-d.x,p.y-d.y]);
 if(inside([0,0],poly))return true;
 return poly.some(([x,y],i)=>{
  const [u,v]=poly[(i+1)%poly.length],dx=u-x,dy=v-y;
  const t=Math.max(0,Math.min(1,-(x*dx+y*dy)/(dx*dx+dy*dy||1)));
  return (x+t*dx)**2+(y+t*dy)**2<=d.r**2;
 });
}
export function sweepTest(T,group,paths,margin){
 if(!Number.isFinite(margin)||margin<0)throw Error('Invalid clearance allowance.');
 const source=new Map(paths.map(p=>[p.id,p])),disks=[];
 for(const p of paths.filter(p=>p.lab?.kind==='shaft')){
  const [[a,b],[c,d]]=openPoints(p);
  disks.push({key:p.lab.assembly,x:(a+c)/2,y:(b+d)/2,r:0,top:-Infinity,bottom:Infinity,blades:new Set()});
 }
 group.updateMatrixWorld(true);
 const meshes=[];
 for(const m of group.children){
  if(!m.isMesh||m.userData.symbol)continue;
  const q=m.geometry.getAttribute('position'),pts=[];
  const ids=m.userData.sourceIds||[],p=source.get(ids[0]);
  const disk=m.name==='bio_blade'&&disks.find(d=>d.key===p?.lab?.assembly);
  for(let i=0;i<q.count;i++){
   const v=new T.Vector3().fromBufferAttribute(q,i).applyMatrix4(m.matrixWorld);
   if(!Number.isFinite(v.x+v.y+v.z))throw Error('Invalid mesh coordinates.');
   if(disk){
    disk.blades.add(p.id);
    disk.r=Math.max(disk.r,Math.hypot(v.x-disk.x,v.y-disk.y));
    disk.top=Math.max(disk.top,v.z);disk.bottom=Math.min(disk.bottom,v.z);
   }else pts.push(v);
  }
  if(!disk)meshes.push({pts,ids,p,index:m.geometry.index,name:m.name});
 }
 if(disks.length!==4||disks.some(d=>d.blades.size!==2||!d.r))throw Error('Four matched pairs of solid blades are required.');
 const conflicts=[];
 for(const [i,d] of disks.entries()){
  const padded={...d,r:d.r+margin,bottom:d.bottom-margin,top:d.top+margin};
  for(const other of disks.slice(i+1)){
   if(Math.hypot(d.x-other.x,d.y-other.y)<=padded.r+other.r&&padded.bottom<=other.top&&other.bottom<=padded.top)
    conflicts.push({motor:d.key,other:other.key,ids:[...other.blades]});
  }
  for(const {pts,ids,p,index,name} of meshes){
   if(p?.lab?.kind==='shaft'&&p.lab.assembly===d.key)continue;
   const at=i=>pts[index?index.getX(i):i];
   for(let j=0;j<(index?.count??pts.length);j+=3){
    if(hitsDisk([at(j),at(j+1),at(j+2)],padded)){
     conflicts.push({motor:d.key,other:p?.lab?.kind==='sweep'?'guard':p?.lab?.kind||name||'surface',ids});break;
    }
   }
  }
 }
 return {disks,conflicts};
}
