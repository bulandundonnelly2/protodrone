// Resolve shape cues only after a taper has been selected for the fuselage.
// These are bounded design hypotheses, not measured drag coefficients.
export function fairing(trait,profile){
 const text=[trait.feature,trait.description,trait.why,trait.relevance?.mechanism].filter(Boolean).join(' ').toLowerCase();
 const round=/rounded (?:nose|snout|tip|end|apex)|blunt|bulbous|domed|convex rostrum|melon/.test(text);
 const sharp=/needle|spear|dagger|lance|pointed (?:bill|beak)|razor|razor.like|straight (?:bill|beak)/.test(text);
 const spindle=/fusiform|spindle|caudal|taper(?:s|ing)? (?:at|towards?) both|rear taper/.test(text);
 const cue=text+' '+String(trait.source||'').toLowerCase();
 const type=round?'round':sharp?'fine':spindle?'spindle':
  /rostrum|dolphin|porpoise/.test(cue)?'round':/shark|tuna|torpedo/.test(cue)?'spindle':
  /kingfisher|bill|beak|slender|pointed|wedge/.test(cue)?'fine':null;
 if(!type)return;
 const {curvature=0,breadth=0}=profile;
 const [reach,tail,shoulder,depth,bow,width,label]={
  round:[78,4,9,.57,32,-1.5,'Blend a deep, convex shoulder into a short rounded snout'],
  spindle:[98,94,4,.24,-8,-2,'Carry the widest section forward and draw the aft casing into a long taper'],
  fine:[157,24,-5,-.39,-35,-3.4,'Extend a fine, low wedge from a narrow central casing']
 }[type];
 return {type,reach:reach+11*curvature-7*breadth,tail,shoulder:shoulder+2*breadth,
  depth:depth+.09*breadth,bow:bow+7*curvature,width:width+.6*breadth,label};
}

// Station pairs run from tail to nose. Retain the 21-point editable curve.
export function section(p,form,t,gain){
 const {type,tail,shoulder,depth}=form;
 const aft=type==='spindle'?[1,.69,.27,0,0,0,0]:[1,.65,.26,0,0,0,0];
 const taper=type==='spindle'?[-8,-13,-8,0,1,1,0]:[0,0,0,0,0,0,0];
 const front=type==='round'?[45,30,17]:type==='fine'?[30,14,4]:[42,26,9];
 p.pts=p.pts.map(({x,y},i)=>{
  const j=i===20?0:Math.min(i,19-i),side=Math.sign(x-450);
  if(j>6)return {x:x+side*(front[j-7]-[37,20,7][j-7])*t,y};
  const delta=shoulder*[.35,.78,.94,1,1,.88,.68][j]+taper[j];
  return {x:x+side*gain*delta,y:y-gain*tail*aft[j]};
 });
 p.lab.crown=depth*t;
}

// Signed disk/polygon intersection in mm². Split each edge at the circle,
// adding triangles inside the disk and circular sectors outside.
function overlap(poly,{x,y,radius:r}){
 let sum=0;
 for(let i=0;i<poly.length;i++){
  const p=poly[i],q=poly[(i+1)%poly.length],a=p[0]-x,b=p[1]-y,dx=q[0]-p[0],dy=q[1]-p[1];
  const A=dx*dx+dy*dy,B=a*dx+b*dy,C=a*a+b*b-r*r,D=B*B-A*C;
  if(!A)continue;
  const knots=[0,1];
  if(D>0)for(const t of [(-B-Math.sqrt(D))/A,(-B+Math.sqrt(D))/A])if(t>0&&t<1)knots.push(t);
  knots.sort((u,v)=>u-v);
  for(let j=1;j<knots.length;j++){
   const t=knots[j-1],u=knots[j],m=(t+u)/2;
   const ax=a+t*dx,ay=b+t*dy,bx=a+u*dx,by=b+u*dy,cross=ax*by-ay*bx;
   sum+=A*m*m+2*B*m+C<=0?cross:r*r*Math.atan2(cross,ax*bx+ay*by);
  }
 }
 return Math.abs(sum)/2;
}

export function fairingScreen(body,current,straight,motors,area){
 if(body.length!==20||current.length!==4||straight.length!==4)return;
 function measure(polys){
  const stock=polys.reduce((v,p)=>v+area(p)*15,0);
  const projected=polys.reduce((v,p)=>v+motors.reduce((a,m)=>a+overlap(p,m),0),0);
  return {stock,projected};
 }
 const before=measure(straight),after=measure(current);
 if(!(before.stock>0&&before.projected>0))return;
 // Secant angle of the two sides in plan, relative to the centreline.
 const width=i=>Math.hypot(body[i][0]-body[19-i][0],body[i][1]-body[19-i][1]);
 const centre=i=>body[i].map((x,k)=>(x+body[19-i][k])/2);
 const span=(i,j)=>Math.hypot(...centre(i).map((x,k)=>x-centre(j)[k]));
 const angle=(i,j)=>Math.atan2((width(i)-width(j))/2,span(i,j))*180/Math.PI;
 return {stockDelta:100*(after.stock/before.stock-1),projectionDelta:100*(after.projected/before.projected-1),
  front:angle(6,9),rear:angle(3,0),nose:span(6,9),tail:span(3,0)};
}
