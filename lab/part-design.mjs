import {gearNames} from './landing.mjs';
import {conceptSurfaces} from './physical-plausibility.mjs';

// dimensionless blade sweep, chord adjustment, mount lobes, fin rake, skid spread
const profiles={
 arched:[.075,.22,5,.31,1],slender:[-.06,-.23,3,.54,.72],
 rounded:[.11,.29,4,.15,1.2],faceted:[-.045,.32,6,.24,1.1],
 broad:[.03,.42,5,.12,1.3],swept:[.14,-.14,3,.61,.92],
 segmented:[.08,.06,8,.39,.86]
};
export const validDesign=d=>!!d&&(d.extension===undefined||(d.gear&&Number.isFinite(d.extension)&&d.extension>=0&&d.extension<=35))&&(d.splay===undefined||(Number.isFinite(d.splay)&&d.splay>=0&&d.splay<=1))&&(!d.landing||Object.hasOwn(gearNames,d.landing))&&Object.hasOwn(profiles,d.family)&&(!d.mountFamily||Object.hasOwn(profiles,d.mountFamily))&&Number.isFinite(d.amount)&&d.amount>=0&&d.amount<=1;
export function bladePoint(u,v,w,d){
 if(!d?.prop||!validDesign(d))return [u,v,w];
 const [bend,width]=profiles[d.family],s=d.amount;
 const f=d.family==='faceted'?1-Math.abs(2*u-1):Math.sin(Math.PI*u);
 return [u,v*(1+s*width*f),w+bend*f*s];
}
const center=p=>[(p.pts[0].x+p.pts[1].x)/2,(p.pts[0].y+p.pts[1].y)/2];
function deform(p,hub,ring,d){
 const [x,y]=center(hub),r=Math.abs(ring.pts[1].x-ring.pts[0].x)/2;
 if(!r)return p.pts;
 const tip=p.pts.reduce((a,b)=>Math.hypot(a.x-x,a.y-y)>Math.hypot(b.x-x,b.y-y)?a:b);
 const a=Math.atan2(tip.y-y,tip.x-x),c=Math.cos(a),s=Math.sin(a);
 return p.pts.map(q=>{
  const u=((q.x-x)*c+(q.y-y)*s)/r,v=((q.y-y)*c-(q.x-x)*s)/r;
  if(Math.abs(u)<.14||Math.abs(u)>=.97)return q;
  const [,w,b]=bladePoint(Math.abs(u),v,0,d);
  const delta=r*(w-v+Math.sign(u)*b);
  const X=q.x-x-s*delta,Y=q.y-y+c*delta;
  const k=Math.min(1,.99*r/Math.hypot(X,Y));
  return {x:x+k*X,y:y+k*Y};
 });
}
export function designParts(result,style,amount,options,form,inspect){
 if(!style||!Object.hasOwn(profiles,style.family)||!amount||!result.ok)return result;
 const applied=new Set(),changed=new Set(result.difference.changed),paths=result.paths.map(p=>{
  const drive=['fan','rotor','pusher'].includes(p.partType)||['shaft','blade'].includes(p.lab?.kind);
  const prop=drive&&p.lab?.kind!=='shaft'&&options.prop;
  const mount=drive&&p.lab?.kind!=='blade'&&options.mount;
  const gear=p.surfaceRole==='body'&&options.gear;
  const fin=form==='swept'&&p.surfaceRole==='shell'&&options.fin;
  if(!prop&&!mount&&!gear&&!fin)return p;
  const choose=value=>Object.hasOwn(profiles,value)?value:style.family;
  const d={family:choose(gear||fin||prop||mount),mountFamily:choose(mount),amount,prop:!!prop,mount:!!mount,gear:!!gear,fin:!!fin};
  let pts=p.pts;
  if(prop&&(p.lab?.kind==='blade'||p.surfaceRole==='blade')){
   const siblings=result.paths.filter(q=>p.lab?q.lab?.assembly===p.lab.assembly:q.partGroup===p.partGroup);
   const hub=siblings.find(q=>q.visualRole==='hub'),ring=siblings.find(q=>q.visualRole==='ring');
   if(hub&&ring)pts=deform(p,hub,ring,d);
  }
  if(prop)applied.add('propellers');
  if(mount)applied.add('motor mounts');
  if(gear)applied.add('landing supports');
  if(fin)applied.add('wingtip stabilisers');
  changed.add(p.id);
  return {...p,pts,partDesign:d,inspirationKeys:[...new Set([...(p.inspirationKeys||[]),style.key])],provenanceVersion:2};
 });
 if(!applied.size||!inspect(paths,form).ok)return result;
 return {...result,paths,mode:'creative',label:[result.difference.meaningful?result.label:'',...applied].filter(Boolean).join(', '),
  difference:{...result.difference,changed:[...changed],meaningful:true}};
}

// Sketch and model share seats calculated from the current edited outlines.
export function fittings(paths){
 const out=[];
 if(!paths.some(p=>validDesign(p.partDesign)))return out;
 const surfaces=conceptSurfaces(paths);
 for(const p of paths){
  const d=p.partDesign;if(!validDesign(d)||!d.amount)continue;
  const [,,,rake,spread]=profiles[d.family],s=d.amount;
  if(d.mount&&(p.visualRole==='hub'||p.partType==='pusher')&&p.kind==='ellipse'){
   const lobes=profiles[d.mountFamily||d.family][2];
   const [x,y]=center(p),pod=p.partType==='pusher',r=Math.abs(p.pts[1].x-p.pts[0].x)/2;
   const q=Array.from({length:lobes*2},(_,i)=>{
    const a=i*Math.PI/lobes,R=r*((pod?1:1.05)+(i%2?.03:.6)*s);
    return [x+R*Math.cos(a),y+R*Math.sin(a)];
   });
   out.push({kind:'mount',q,ids:[p.id],s,thickness:p.lab?.sectionSize??7});
  }
  if(!d.gear&&!d.fin)continue;
  const surface=surfaces.find(v=>v.group[0]===p);
  if(!surface&&p.lab?.kind!=='hull')continue;
  const poly=surface?.poly||p.pts.map(q=>[q.x,q.y]),ids=surface?surface.group.map(v=>v.id):[p.id];
  const xs=poly.map(q=>q[0]),lo=Math.min(...xs),hi=Math.max(...xs),mid=(lo+hi)/2;
  for(const sign of d.gear?[-1,1]:[mid<450?-1:1]){
   const x=mid+sign*(hi-lo)*(d.gear?.19:.31);
   const ys=[];
   poly.forEach(([a,b],i)=>{const [c,e]=poly[(i+1)%poly.length];if((a>x)!==(c>x))ys.push(b+(e-b)*(x-a)/(c-a))});
   ys.sort((a,b)=>a-b);if(ys.length<2)continue;
   const len=ys[1]-ys[0],y=ys[0]+.22*len;
   if(len<10)continue;
   if(d.gear){
    const landing=d.landing||'skids';
    if(landing!=='skids'){
     const reach={feet:10,extension:31,hinge:68,floats:58,pads:0}[landing];
     const splay=(d.splay||0)*({feet:21,extension:27,hinge:12,pads:16}[landing]||0);
     const X=x+sign*(reach*(.55+.45*s)*(landing==='hinge'?1:spread)+splay);
     const bottom={feet:-42-5*s,extension:-65-28*s,hinge:-65-36*s,floats:-89-16*s,pads:-41-3*s}[landing]-(d.extension??0);
     const radius={feet:7,extension:8,hinge:9,floats:25,pads:14}[landing]*(.75+.25*s);
     const fore=y+.04*len,aft=y+.52*len;
     const halfLength=landing==='floats'?(aft-fore)/2+30:radius;
     const q=[[x,fore],[X,fore],[X,aft],[x,aft]];
     let knees;
     if(landing==='hinge'){
      // The seats stay on the casing, the knee sits wider than the foot.
      const bend=14+26*s;
      knees=[-1,1].map((end,i)=>[X+sign*bend,(i?aft:fore)+end*(12+27*s),-30-12*s]);
      q[1][1]-=10*s;q[2][1]+=10*s;
     }
     out.push({kind:'skid',landing,ids,s,rake,bottom,radius,halfLength,q,knees});
     continue;
    }
    const X=x+sign*(hi-lo)*.35*spread*s;
    const flexure=p.flexure||0,bottom=skidFloor(s)-(d.extension??0);
    const q=[[x,y],[X,y-.16*len],[X,y+.72*len],[x,y+.56*len]];
    // Shared sketch and solid control points in canvas coordinates plus elevation.
    const profiles=flexure?[[0,1],[3,2]].map(([i,j])=>{
     const [ax,ay]=q[i],by=q[j][1]*.81+q[3-j][1]*.19;
     const bend=(i===0?-1:1)*16*flexure;
     const point=(t,delta)=>[ax+(X-ax)*t,ay+(by-ay)*t+delta,bottom*t];
     return [point(0,0),point(.32,bend),point(.7,-bend),point(1,0)];
    }):null;
    out.push({kind:'skid',ids,s,bottom,flexure,q,rake,profiles});
   }else{
    out.push({kind:'stabiliser',ids,s,q:[[x,y],[x+sign*len*.22*s,y+len*rake],[x+sign*len*.22*s,y+len*(rake+.24)],[x,y+.61*len]],rake});
   }
  }
 }
 return out;
}
export const skidFloor=amount=>-48-15*amount;
