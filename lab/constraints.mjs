import {gravity} from './engineering.mjs';
import {conceptSurfaces,sampleConceptPath,pusherSweep} from './physical-plausibility.mjs';
import {inside} from './outlines.mjs';
import {fittings,skidFloor} from './part-design.mjs';

// Equal vertical thrust limits. The achievable CG is a projection of the
// bounded thrust simplex. Its edges are parallel to differences of rotor
// positions (transfer thrust between a pair, holding the others fixed).
// Check its support in both normals to every such edge.
export function hoverBalance(centres,{mass,thrust,x,y}={}){
 if(centres.length!==4)return {state:'unverified'};
 if([mass,thrust].some(v=>Number.isFinite(v)&&v<=0))return {state:'fail',reason:'Enter positive mass and thrust values, or leave unknown values blank.'};
 const weight=mass*gravity/1000;
 const capacity=Number.isFinite(thrust)&&thrust>0&&Number.isFinite(mass)&&mass>0?4*thrust/weight:null;
 if(capacity!==null&&capacity<1-1e-9)return {state:'fail',capacity,reason:'Combined thrust is below weight. Reduce mass or choose a higher rated propulsion system.'};
 if(!Number.isFinite(x)||!Number.isFinite(y))return {state:'unverified',capacity};
 const limit=capacity===null?1:Math.min(1,capacity/4);
 let gap=Infinity;
 for(const [ax,ay] of centres)for(const [bx,by] of centres){
  const dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy);
  if(!len)continue;
  const projections=centres.map(([u,v])=>((u-x)*dy-(v-y)*dx)/len).sort((a,b)=>b-a);
  let left=1,bound=0;
  for(const v of projections){const share=Math.min(left,limit);bound+=v*share;left-=share}
  gap=Math.min(gap,bound);
 }
 if(gap< -1e-7)return {state:'fail',capacity,reason:'The motors cannot balance the specified centre of gravity. Move the load or change the motor layout.'};
 if(capacity===null||!Number.isFinite(gap))return {state:'unverified',capacity};
 return {state:gap<=1e-7?'warning':'pass',capacity,gap};
}
function circle(p){
 const [a,b]=p.pts;
 return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,r:Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))/2};
}
function separation({x,y,r},poly){
 if(inside([x,y],poly))return -r;
 let gap=Infinity;
 for(let i=0;i<poly.length;i++){
  const [a,b]=poly[i],[c,d]=poly[(i+1)%poly.length],dx=c-a,dy=d-b;
  const t=Math.min(1,Math.max(0,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1)));
  gap=Math.min(gap,Math.hypot(x-a-t*dx,y-b-t*dy)-r);
 }
 return gap;
}
export function constraints(paths,form,input={}){
 const clearances=[],failures=[],fail=(reason,ids)=>failures.push({reason,ids});
 const drives=new Map(),skids=fittings(paths).filter(f=>f.kind==='skid');
 let rotorGap=Infinity,bodyGap=Infinity,groundGap=Infinity;
 const quad=form==='multirotor'||form==='enclosed';
 if(quad)for(const p of paths){
  if(!['labDrive','fan','rotor'].includes(p.partType)&&!['shaft','sweep','blade'].includes(p.lab?.kind))continue;
  const key=p.partGroup??p.lab?.assembly;
  if(!drives.has(key))drives.set(key,[]);
  drives.get(key).push(p);
 }
 const discs=[];
 for(const members of drives.values()){
  const ids=members.map(p=>p.id);
  const rings=members.filter(p=>p.kind==='ellipse'&&(p.visualRole==='ring'||p.lab?.kind==='sweep'));
  const hubs=members.filter(p=>p.kind==='ellipse'&&p.visualRole==='hub');
  const blades=members.filter(p=>p.lab?.kind==='blade'||p.surfaceRole==='blade');
  const fan=members[0].partType==='fan';
  if(hubs.length!==1||rings.length!==(fan?2:1)||(!fan&&blades.length!==2)){
   fail('Restore the missing motor, blade or rotor outline.',ids);continue;
  }
  const hub=circle(hubs[0]),outer=Math.max(...rings.map(p=>circle(p).r));
  if(rings.some(p=>{
   const {x,y,r}=circle(p),[a,b]=p.pts;
   return Math.hypot(x-hub.x,y-hub.y)>.01||Math.abs(Math.abs(a.x-b.x)-Math.abs(a.y-b.y))>.01||r<=hub.r||hub.r<=0;
  }))fail('Centre each motor in its circular rotor outline and check hub size.',ids);
  let r=outer;
  for(const p of blades){
   const line=sampleConceptPath(p),dist=([x,y])=>Math.hypot(x-hub.x,y-hub.y);
   for(const point of line)r=Math.max(r,dist(point));
   if(p.lab&&line.every(point=>dist(point)>hub.r))fail('Reconnect the blade root to the motor hub.',[p.id,hubs[0].id]);
  }
  // Reference station tips carry finite chord beyond nominal radius.
  // Allow 0.5% for that tip, but always use the full measured reach for collisions.
  if(r>outer*1.005)fail('Blade extends beyond its rotor outline. Shorten the blade or resize the rotor.',ids);
  discs.push({...hub,r,ids});
 }
 if(quad&&discs.length!==4)fail('Restore all four complete rotor assemblies.',[]);
 const bodies=quad?[...conceptSurfaces(paths).filter(s=>s.role==='body').map(s=>({poly:s.poly,ids:s.group.map(p=>p.id)})),
 ...paths.filter(p=>p.lab?.kind==='hull').map(p=>({poly:sampleConceptPath(p),ids:[p.id]}))]:[];
 for(const [i,a] of discs.entries()){
  for(const b of discs.slice(i+1)){
   const gap=Math.hypot(a.x-b.x,a.y-b.y)-a.r-b.r;
   clearances.push({gap,factor:2,ids:[...a.ids,...b.ids]});
   rotorGap=Math.min(rotorGap,gap);
   if(gap<=0)fail('Rotor sweeps touch or overlap. Increase spacing.',[...a.ids,...b.ids]);
  }
  for(const body of bodies){
   const gap=separation(a,body.poly);
   clearances.push({gap,factor:1,ids:[...a.ids,...body.ids]});
   bodyGap=Math.min(bodyGap,gap);
   if(gap<=0)fail('Rotor envelope crosses the fuselage in plan. Narrow the body or move the motor.',[...a.ids,...body.ids]);
  }
 }
 for(const p of paths.filter(p=>p.partType==='pusher'&&p.kind==='ellipse')){
  const r=Math.abs(p.pts[0].x-p.pts[1].x)/2,l=Math.abs(p.pts[0].y-p.pts[1].y)/2;
  if(r<2||l<4)fail('Enlarge the pusher pod so the motor can be fitted.',[p.id]);
  if(skids.length===2){
   const gap=.67*r-pusherSweep(p).radius-Math.max(...skids.map(f=>skidFloor(f.s)));
   groundGap=Math.min(groundGap,gap);
   if(gap<=0)fail('Rear propeller reaches the skid plane. Reduce propeller size or increase ground clearance.',[p.id,...skids.flatMap(f=>f.ids)]);
  }
 }
 const balance=hoverBalance(discs.map(d=>[d.x-450,350-d.y]),input);
 if(balance.state==='fail')fail(balance.reason,discs.flatMap(d=>d.ids));
 const measured=n=>Number.isFinite(n)?n:null;
 return {failures,clearances,rotorGap:measured(rotorGap),bodyGap:measured(bodyGap),groundGap:measured(groundGap),balance};
}
