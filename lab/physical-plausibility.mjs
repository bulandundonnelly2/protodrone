// Plan-view concept safeguards. No flight-performance or airworthiness claims.
// Same editable curve is sampled by the sketch, plan checks and solid mesh.
// Angular families interpolate toward an actual piecewise-linear outline.
export function sampleMorphologyCurve(p){
 const v=p.pts.map(q=>[q.x,q.y]),s=p.morphology?.kind==='faceted'?Math.max(0,Math.min(1,p.morphology.strength||0)):0;
 const cubic=t=>{const u=1-t;return [0,1].map(k=>u*u*u*v[0][k]+3*u*u*t*v[1][k]+3*u*t*t*v[2][k]+t*t*t*v[3][k])};
 const corners=[v[0],... [1/4,3/4].map((t,i)=>cubic(t).map((x,k)=>x*.72+v[i+1][k]*.28)),v[3]],knots=[0,.25,.75,1];
 return Array.from({length:33},(_,i)=>{const t=i/32,q=cubic(t);if(!s)return q;const j=t<=.25?0:t<=.75?1:2,f=(t-knots[j])/(knots[j+1]-knots[j]);return q.map((x,k)=>x*(1-s)+s*(corners[j][k]*(1-f)+corners[j+1][k]*f))});
}
export function sampleConceptPath(p){
 const q=p.pts||[],v=q.map(p=>[p.x,p.y]);
 if(v.length<2)return [];
 if(p.kind==='ellipse'){const [a,b]=v;return Array.from({length:65},(_,i)=>{const t=i*Math.PI/32;return [(a[0]+b[0])/2+(b[0]-a[0])/2*Math.cos(t),(a[1]+b[1])/2+(b[1]-a[1])/2*Math.sin(t)]})}
 if(p.kind==='bezier'&&v.length===4)return sampleMorphologyCurve(p);
 const out=[v[0]];for(let i=1;i<v.length;i++){const a=v[i-1],b=v[i],n=Math.max(1,Math.min(100,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/5)));for(let j=1;j<=n;j++)out.push(a.map((x,k)=>x+(b[k]-x)*j/n))}return out;
}

function contains(p,poly){
 let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){
 const [x,y]=poly[i],[u,v]=poly[j];
 if((y>p[1])!==(v>p[1])&&p[0]<(u-x)*(p[1]-y)/(v-y)+x)inside=!inside;
 }return inside;
}

function segmentGap(p,a,b){const x=b[0]-a[0],y=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1)));return Math.hypot(p[0]-a[0]-x*t,p[1]-a[1]-y*t)}

export function conceptSurfaces(paths){
 const groups=new Map();for(const p of paths){if(!p.surfaceGroup||!['body','shell','frame'].includes(p.surfaceRole)||p.bioLayer)continue;if(!groups.has(p.surfaceGroup))groups.set(p.surfaceGroup,[]);groups.get(p.surfaceGroup).push(p)}
 const out=[];for(const group of groups.values()){group.sort((a,b)=>a.surfaceOrder-b.surfaceOrder);if(group[0].surfaceCount!==group.length)continue;
 const lines=group.map(sampleConceptPath);if(lines.some(q=>q.length<2))continue;
 if(group[0].surfaceJoin==='strip'&&lines.length!==2)continue;
 const poly=lines.flatMap((q,i)=>i&&group[0].surfaceJoin==='strip'?[...q].reverse():q);
 if(poly.length>=3)out.push({role:group[0].surfaceRole,poly,group});
 }return out;
}

// Sketch coordinates, y increasing aft. The editable pod controls the same
// radius and axial offset as the motor and blades in component-detail.
export function pusherDimensions(r,l){
 return {radius:Math.min(3.25*r,1.52*l),offset:.44*l+40*.84*r/22};
}
export function pusherSweep(p){
 const [a,b]=p.pts,r=Math.abs(a.x-b.x)/2,l=Math.abs(a.y-b.y)/2;
 const {radius,offset}=pusherDimensions(r,l);
 const angle=(p.partAngle||0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
 const x=(a.x+b.x)/2-offset*s,y=(a.y+b.y)/2+offset*c;
 return {x,y,radius,ends:[-1,1].map(k=>[x+k*c*radius,y+k*s*radius])};
}
// Only called during generation. Manual edits and saved files are never moved.
export function seatTailPod(paths,form){
 if(form!=='swept')return paths;
 const pod=paths.find(p=>p.tailMount===true&&p.partType==='pusher');
 if(!pod)return paths;
 const tail=paths.filter(p=>p.surfaceRole==='body').flatMap(sampleConceptPath).reduce((a,b)=>!a||b[1]>a[1]?b:a,null);
 if(!tail)return paths;
 const [a,b]=pod.pts,dx=tail[0]-(a.x+b.x)/2,dy=tail[1]+8-(a.y+b.y)/2;
 if(!dx&&!dy)return paths;
 return paths.map(p=>p!==pod?p:{...p,pts:p.pts.map(q=>({x:q.x+dx,y:q.y+dy})),
  bioOffset:p.pts.map((_,i)=>[dx+(p.bioOffset?.[i]?.[0]||0),dy+(p.bioOffset?.[i]?.[1]||0)])});
}
function spanGap(a,b,c,d){
 const cross=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
 if(cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0)return 0;
 return Math.min(segmentGap(a,c,d),segmentGap(b,c,d),segmentGap(c,a,b),segmentGap(d,a,b));
}
export function pusherConflicts(paths){
 const pods=paths.filter(p=>p.partType==='pusher'&&p.kind==='ellipse');
 if(!pods.length)return [];
 const surfaces=conceptSurfaces(paths),bad=new Set();
 const sweeps=pods.map(pusherSweep);
 for(const [i,{ends:[a,b],radius}] of sweeps.entries()){
  // Conservative projected blade thickness including pitch and sampling margin.
  const margin=3+.1*radius;
  for(const {poly,group} of surfaces){
   if(contains(a,poly)||contains(b,poly)||poly.some((v,j)=>spanGap(a,b,v,poly[(j+1)%poly.length])<=margin)){
    bad.add(pods[i].id);group.forEach(p=>bad.add(p.id));
   }
  }
  for(let j=0;j<i;j++)if(spanGap(a,b,...sweeps[j].ends)<=margin+3+.1*sweeps[j].radius){
   bad.add(pods[i].id);bad.add(pods[j].id);
  }
 }
 return [...bad];
}

function propulsionDiscs(paths){
 const groups=new Map();for(const p of paths){if(p.kind!=='ellipse'||p.visualRole!=='ring'||!['rotor','fan'].includes(p.partType))continue;
 const [a,b]=p.pts,x=(a.x+b.x)/2,y=(a.y+b.y)/2,r=Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))/2,key=p.partGroup??p.id;
 const previous=groups.get(key);if(!previous||r>previous.r)groups.set(key,{x,y,r,key});
 }return [...groups.values()];
}

function supportedMotif(p,surfaces,discs){
 // An image-plane sketch cannot establish clearance for raised additions.
 // Reject those rather than fabricating a 3D feature or certifying it.
 if(p.spatial||p.formIntent||p.surfaceGroup||p.architectureSymbol||p.partGroup!=null)return false;
 const q=sampleConceptPath(p);if(q.length<2||q.some(v=>!v.every(Number.isFinite)))return false;
 if(q.some(([x,y])=>discs.some(d=>Math.hypot(x-d.x,y-d.y)<=d.r+3)))return false;
 return surfaces.some(({poly})=>q.every(v=>contains(v,poly)||poly.some((a,i)=>segmentGap(v,a,poly[(i+1)%poly.length])<=.8)));
}

export function supportedSpatial(p,surfaces,discs){
 const spec=p.spatial||{},q=sampleConceptPath(p),w=Number(spec.thickness),h=Number(spec.height);
 if(!q.length)return false;
 if(spec.profile==='wedge'&&Math.max(Math.abs(q[0][0]-q.at(-1)[0]),Math.abs(q[0][1]-q.at(-1)[1]))<12)return false;
 if(spec.orientation!=='vertical'||!Number.isFinite(w)||w<1.5||w>12||!Number.isFinite(h)||h<3||h>75||q.length<3)return false;
 if(q.some(v=>!v.every(Number.isFinite)||discs.some(d=>Math.hypot(v[0]-d.x,v[1]-d.y)<d.r+w+8)))return false;
 return surfaces.some(({role,poly})=>(role==='body'||spec.profile==='wedge'&&role==='frame')&&q.every(v=>contains(v,poly)&&poly.every((a,i)=>segmentGap(v,a,poly[(i+1)%poly.length])>=w+2)));
}
function attachments(paths){
 const surfaces=conceptSurfaces(paths);
 const nodes=surfaces.map(s=>({role:s.role,poly:s.poly,key:s.group[0].surfaceGroup}));
 for(const p of paths){if((p.visualRole==='hub'||p.visualRole==='pod')&&p.kind==='ellipse')nodes.push({role:p.visualRole,poly:sampleConceptPath(p),key:p.id});}
 const box=poly=>({l:Math.min(...poly.map(q=>q[0])),r:Math.max(...poly.map(q=>q[0])),t:Math.min(...poly.map(q=>q[1])),b:Math.max(...poly.map(q=>q[1]))});
 for(const n of nodes)n.box=box(n.poly);
 const near=(a,b)=>a.poly.some(v=>contains(v,b.poly)||b.poly.some((q,i)=>segmentGap(v,q,b.poly[(i+1)%b.poly.length])<=2));
 const contact=(a,b)=>{const x=a.box,y=b.box;return !(x.r+2<y.l||y.r+2<x.l||x.b+2<y.t||y.b+2<x.t)&&(near(a,b)||near(b,a))};
 const root=nodes.find(n=>n.role==='body');if(!root)return [];
 const reached=new Set([root]);for(const a of reached)for(const b of nodes)if(!reached.has(b)&&contact(a,b))reached.add(b);
 return nodes.filter(n=>!reached.has(n)).map(n=>({role:n.role,key:n.key}));
}

// Conservative visual convention for this lift-plus-cruise template:
 // its lift envelopes must not overlap wing, tail or fuselage in plan view.
 // This is not a universal VTOL rule or a 3D clearance calculation.
export function hybridSurfaceConflicts(paths){
 const solids=conceptSurfaces(paths).filter(s=>['body','shell'].includes(s.role));
 return propulsionDiscs(paths).flatMap(d=>solids.filter(s=>contains([d.x,d.y],s.poly)||s.poly.some((a,i)=>segmentGap([d.x,d.y],a,s.poly[(i+1)%s.poly.length])<d.r+2)).map(s=>({rotor:d.key,surface:s.group[0].surfaceGroup})));
}
export function inspectConcept(paths,form){
 const errors=[],warnings=[];
 const surfaces=conceptSurfaces(paths),discs=propulsionDiscs(paths);
 if(!surfaces.some(s=>s.role==='body'))errors.push('A complete body outline is missing.');
 for(const s of surfaces.filter(s=>s.role==='body')){
 const q=s.group.map(sampleConceptPath);
 if(q.some((l,i)=>Math.hypot(l.at(-1)[0]-q[(i+1)%q.length][0][0],l.at(-1)[1]-q[(i+1)%q.length][0][1])>1.5))errors.push('The body outline has an open joint.');
 }
 const expected={multirotor:4,enclosed:4,single:2,hybrid:4,swept:0,flapping:0}[form];
 if(expected!==undefined&&discs.length!==expected)errors.push('Propulsion layout does not match the selected configuration.');
 for(let i=0;i<discs.length;i++)for(const b of discs.slice(i+1)){const a=discs[i];if(Math.hypot(a.x-b.x,a.y-b.y)<a.r+b.r)errors.push('Propulsion envelopes overlap in plan view.');}
 if(paths.some(p=>p.partType==='body')&&discs.some(d=>!paths.some(p=>p.partGroup===d.key&&p.visualRole==='hub'&&p.kind==='ellipse')))errors.push('A propulsion hub symbol is missing.');
 if(['swept','hybrid','flapping'].includes(form)&&surfaces.filter(s=>s.role==='shell').length<2)errors.push('Paired wing outlines are missing.');
 if(['swept','hybrid'].includes(form)&&!paths.some(p=>p.partType==='pusher'||p.visualRole==='pod'))errors.push('A forward propulsion concept is missing.');
 const pusherCollision=pusherConflicts(paths).length>0;
 if(pusherCollision)errors.push('Propeller sweep intersects the airframe or another propeller. Move the pusher clear of the tail.');
 if(attachments(paths).length)errors.push('A structural part or propulsion hub is disconnected in plan view.');
 if(paths.some(p=>p.spatial&&!supportedSpatial(p,surfaces,discs)))errors.push('A raised component lacks a clear body attachment or crosses propulsion clearance.');
 if(paths.some(p=>p.bioLayer&&!p.spatial&&!p.surfaceGroup&&!supportedMotif(p,surfaces,discs)))errors.push('A generated feature lacks a supported footprint or crosses a propulsion envelope.');
 if(form==='single')warnings.push('Anti-torque and control require engineering review.');
 if(form==='hybrid'){if(hybridSurfaceConflicts(paths).length)errors.push('Hybrid lift-rotor envelopes overlap a wing, tail or fuselage in plan view. Review the layout.');warnings.push('Plan-view separation is checked; vertical clearance and transition control are not established.');}
 if(form==='flapping')warnings.push('Experimental wing actuation and flight control are not established.');
 warnings.push('Mass, lift, stability, loads and 3D clearances are unverified.');
 return {pusherCollision,errors:[...new Set(errors)],warnings,ok:errors.length===0};
}

export function constrainConcept(architecture,motifs,form){
 const surfaces=conceptSurfaces(architecture),discs=propulsionDiscs(architecture);
 const accepted=motifs.filter(p=>supportedMotif(p,surfaces,discs)).map(p=>({...p,bioLayer:true,visualRole:'detail'}));
 const paths=[...architecture,...accepted],result=inspectConcept(paths,form);
 return {...result,paths,removed:motifs.length-accepted.length};
}
