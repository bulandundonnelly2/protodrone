// Conventional fixed-wing concept geometry. The sketch is the source of truth.
// Millimetres are nominal drawing units, not verified structural dimensions.
import {inspectConcept, pusherConflicts} from './physical-plausibility.mjs';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const finite=(v,d)=>Number.isFinite(+v)&&v!==''?+v:d;
export const fixedDefaults=Object.freeze({span:620,chord:135,taper:55,sweep:12,length:390,tail:210});
export function fixedSettings(input={}){
  return {span:clamp(finite(input.span,620),440,720),chord:clamp(finite(input.chord,135),100,170),
    taper:clamp(finite(input.taper,55),35,85),sweep:clamp(finite(input.sweep,12),0,24),
    length:clamp(finite(input.length,390),360,440),tail:clamp(finite(input.tail,210),150,255)};
}
const words=q=>[q?.feature,q?.quality,q?.description,q?.translation,q?.relevance?.mechanism].filter(Boolean).join(' ').toLowerCase();
export function fixedOperation(q){
  if(!q||q.relevance?.classification==='unsuitable')return '';
  const s=words(q),mode=q.relevance?.mode;
  if(mode&&!['fuselage','wing','stabiliser'].includes(mode))return '';
  // Only translate observable contours, never claim unmodelled biological mechanisms.
  if(mode==='fuselage'||/streamlin|fusiform|tapered (body|nose)|beak|teardrop|body contour/.test(s))return 'body';
  if(mode==='stabiliser'||/tail shape|tail fin|stabili[sz]er|尾翼/.test(s))return 'tail';
  if(mode==='wing'||/wing (shape|profile|outline|span|tip|curvature)|swept wing|wingtip|broad wing|slender wing|long wing|rounded wing|tapered wing/.test(s)){
    if(/long|slender|narrow|albatross/.test(s))return 'slender';
    if(/broad|wide|rounded|rounded tip/.test(s))return 'broad';
    if(/sweep|crescent|delta/.test(s))return 'sweep';
    return 'taper';
  }
  return '';
}
export const fixedOperationName={body:'Fuselage',tail:'Tail',slender:'Wings',broad:'Wings',sweep:'Wings',taper:'Wings'};
function polyArea(q){let s=0;for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length];s+=a.x*b.y-b.x*a.y}return Math.abs(s)/2}
function box(q){return {left:Math.min(...q.map(p=>p.x)),right:Math.max(...q.map(p=>p.x)),front:Math.min(...q.map(p=>p.y)),back:Math.max(...q.map(p=>p.y))}}
function mean(a,b){return (a+b)/2}
const role=(paths,name)=>paths.find(p=>p.fixedWingRole===name);
export function fixedWingPreview(input,traits,key,id){
  const config=fixedSettings(input),ids=new Map();
  function build(amount){
    const t=clamp(finite(amount,0),0,100)/100;
    const refs={body:[],wing:[],tail:[]},supported=traits.map(q=>({q,operation:fixedOperation(q),key:key(q)})).filter(r=>r.operation);
    let span=config.span,chord=config.chord,taper=config.taper,sweep=config.sweep,bodyWidth=56,tail=config.tail,tailChord=52;
    for(const r of supported){
      if(r.operation==='body'){refs.body.push(r.key);bodyWidth-=10*t/supported.length}
      else if(r.operation==='tail'){refs.tail.push(r.key);tail+=25*t/supported.length;tailChord+=8*t/supported.length}
      else{
        refs.wing.push(r.key);
        if(r.operation==='slender'){span+=65*t/supported.length;taper-=9*t/supported.length}
        if(r.operation==='broad'){chord+=20*t/supported.length;taper+=8*t/supported.length}
        if(r.operation==='sweep')sweep+=10*t/supported.length;
        if(r.operation==='taper')taper-=12*t/supported.length;
      }
    }
    span=clamp(span,440,780);sweep=clamp(sweep,0,32);taper=clamp(taper,30,90);
    const x=450,y0=350-config.length/2,y1=350+config.length/2,wingY=y0+config.length*.24;
    const half=span/2,root=bodyWidth*.34,tip=chord*taper/100,tipY=wingY+(half-root)*Math.tan(sweep*Math.PI/180);
    const rearY=y1-96,mid=bodyWidth/2,arr=[];
    function add(name,points,surfaceRole,type,links=[]){
      if(!ids.has(name))ids.set(name,id());
      const n=ids.get(name);
      const p={id:n,kind:'line',pts:points.map(([x,y])=>({x,y})),weight:1.2,smooth:false,partType:type,partGroup:n,partScale:1,partAngle:0,
        surfaceGroup:'fixed-'+n,surfaceRole,surfaceJoin:'chain',surfaceOrder:0,surfaceCount:1,architectureSymbol:true,
        fixedWingRole:name,generatedConfiguration:'swept',inspirationKeys:t?[...new Set(links)]:[]};
      arr.push(p);
    }
    const body=[[x,y0],[x-mid*.53,y0+18],[x-mid,y0+74],[x-mid,y0+config.length*.48],[x-mid*.70,y1-64],[x-12,y1-8],[x,y1],
      [x+12,y1-8],[x+mid*.70,y1-64],[x+mid,y0+config.length*.48],[x+mid,y0+74],[x+mid*.53,y0+18],[x,y0]];
    add('fuselage',body,'body','body',refs.body);
    for(const side of [-1,1]){
      const p=(u,v)=>[x+side*u,v],tag=side<0?'left':'right';
      add('wing-'+tag,[p(root,wingY),p(half*.64,mean(wingY,tipY)-4),p(half,tipY),
        p(half,tipY+tip*.87),p(half*.64,mean(wingY+chord,tipY+tip)+4),p(root,wingY+chord),p(root,wingY)],'shell','fin',refs.wing);
      add('tail-'+tag,[p(9,rearY),p(tail/2,rearY+20),p(tail/2,rearY+20+tailChord*.64),p(9,rearY+tailChord),p(9,rearY)],'shell','fin',refs.tail);
    }
    add('vertical-tail',[[x-4,rearY-7],[x+4,rearY-7],[x+4,y1-20],[x-4,y1-20],[x-4,rearY-7]],'shell','fin',refs.tail);
    const name='propulsion';if(!ids.has(name))ids.set(name,id());const n=ids.get(name);
    arr.push({id:n,kind:'ellipse',pts:[{x:x-14,y:y1-22},{x:x+14,y:y1+42}],weight:1.2,smooth:false,partType:'pusher',partGroup:n,partScale:1,partAngle:0,visualRole:'pod',architectureSymbol:true,
      fixedWingRole:name,generatedConfiguration:'swept',inspirationKeys:[]});
    return arr;
  }
  const baseline=build(0);
  return {baseline,at:build};
}
function selfIntersects(q){
 const sign=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
 const n=q.length-1;
 for(let i=0;i<n;i++)for(let j=i+2;j<n;j++){
  if(i===0&&j===n-1)continue;
  if(sign(q[i],q[i+1],q[j])*sign(q[i],q[i+1],q[j+1])<0&&sign(q[j],q[j+1],q[i])*sign(q[j],q[j+1],q[i+1])<0)return true;
 }
 return false;
}
function overlap(a,b){return Math.min(a.right,b.right)-Math.max(a.left,b.left)>0&&Math.min(a.back,b.back)-Math.max(a.front,b.front)>0}
export function inspectFixedWing(paths,input={}){
  const names=['fuselage','wing-left','wing-right','tail-left','tail-right','vertical-tail','propulsion'],failures=[];
  const fail=(reason,items=[])=>failures.push({reason,ids:items.filter(Boolean).map(p=>p.id)});
  for(const name of names){const found=paths.filter(p=>p.fixedWingRole===name);if(found.length!==1)fail('Restore exactly one '+name.replace('-',' ')+'.',found)}
  const body=role(paths,'fuselage'),left=role(paths,'wing-left'),right=role(paths,'wing-right'),tl=role(paths,'tail-left'),tr=role(paths,'tail-right'),fin=role(paths,'vertical-tail'),prop=role(paths,'propulsion');
  for(const p of paths.filter(p=>p.fixedWingRole&&p.fixedWingRole!=='propulsion')){
    if(p.pts.length<4||Math.hypot(p.pts[0].x-p.pts.at(-1).x,p.pts[0].y-p.pts.at(-1).y)>.5||polyArea(p.pts)<10||selfIntersects(p.pts))fail('Close the component outline without crossing its edges.',[p]);
  }
  let metrics=null;
  if(body&&left&&right&&tl&&tr&&fin&&prop){
    const b=box(body.pts),l=box(left.pts),r=box(right.pts),u=box(tl.pts),v=box(tr.pts),f=box(fin.pts);
    for(const p of [left,right,tl,tr,fin])if(!overlap(b,box(p.pts)))fail('Reconnect the component to the fuselage.',[body,p]);
    const mid=mean(b.left,b.right);
    if(l.left>=mid||r.right<=mid||l.right>mid+2||r.left<mid-2||u.left>=mid||v.right<=mid||u.right>mid+2||v.left<mid-2)
      fail('Keep the left and right wing and tail panels on their intended sides.',[left,right,tl,tr]);
    if(Math.abs((mid-l.left)-(r.right-mid))>Math.max(8,(r.right-l.left)*.06))fail('Balance the main wing span about the fuselage centreline.',[left,right]);
    const pod=box(prop.pts);
    if(Math.abs(mean(pod.left,pod.right)-mid)>10||mean(pod.front,pod.back)<b.back-30)fail('Keep the single rear propulsion unit centred at the fuselage tail.',[prop,body]);
    const span=r.right-l.left,wingArea=polyArea(left.pts)+polyArea(right.pts),tailArea=polyArea(tl.pts)+polyArea(tr.pts);
    const diff=Math.abs(polyArea(left.pts)-polyArea(right.pts))/Math.max(1,wingArea/2);
    if(diff>.12||Math.abs(mean(l.front,l.back)-mean(r.front,r.back))>12)fail('Restore comparable left and right wing planforms for this symmetric architecture.',[left,right]);
    if(Math.abs(polyArea(tl.pts)-polyArea(tr.pts))/Math.max(1,tailArea/2)>.15)fail('Restore comparable horizontal tail panels.',[tl,tr]);
    if(Math.min(u.front,v.front,f.front)<=Math.max(l.back,r.back))fail('Separate the main wing and conventional aft tail in plan.',[left,right,tl,tr,fin]);
    const wingCentre=mean(mean(l.front,l.back),mean(r.front,r.back)),tailCentre=mean(mean(u.front,u.back),mean(v.front,v.back));
    const mass=input.fixedMass,cg=input.fixedCG;
    if(Number.isFinite(mass)&&mass<=0)fail('Enter a positive total mass or leave it unknown.');
    if(Number.isFinite(cg)&&(cg<0||cg>b.back-b.front))fail('The entered CG position lies outside the longitudinal fuselage envelope.',[body]);
    metrics={span,wingArea,aspectRatio:span*span/Math.max(1,wingArea),tailArea,tailArm:tailCentre-wingCentre,asymmetry:diff*100,
      loading:Number.isFinite(mass)&&mass>0&&wingArea>0?mass/(wingArea/10000):null,cg:Number.isFinite(cg)?100*cg/Math.max(1,b.back-b.front):null};
  }
  const result=inspectConcept(paths,'swept');
  for(const reason of result.errors)fail(reason,reason.includes('Propeller sweep')?paths.filter(p=>pusherConflicts(paths).includes(p.id)):[]);
  return {ok:!failures.length,errors:[...new Set(failures.map(f=>f.reason))],warnings:['Concept geometry only: lift, drag, aerodynamic centre, CG, trim, stall, loads and propulsion performance remain unverified.'],failures,metrics};
}

// Closed, variable-section volume reconstructed from the editable plan outline.
// For a wing the span axis is X; chord is Y. For the fuselage it is Y.
// The foil profile is illustrative, not a validated airfoil or CFD result.
function slice(poly,axis,t){
 const hits=[];
 for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length],x=a[axis],y=b[axis];
   if(Math.abs(x-y)<1e-7)continue;
   if(t>=Math.min(x,y)&&t<Math.max(x,y))hits.push(a[1-axis]+(b[1-axis]-a[1-axis])*(t-x)/(y-x));
 }
 return hits.length>=2?[Math.min(...hits),Math.max(...hits)]:null;
}
export function fixedWingMesh(T,p,finish='#aeb7be'){
 const name=p.fixedWingRole;if(!name||name==='propulsion')return null;
 const poly=p.pts.map(q=>[q.x-450,350-q.y]),body=name==='fuselage',vertical=name==='vertical-tail',axis=body||vertical?1:0;
 const x=poly.map(q=>q[axis]),low=Math.min(...x),high=Math.max(...x),range=high-low;
 if(range<.1)return null;
 const vertices=[],indices=[],steps=32,sectors=32;
 for(let i=0;i<=steps;i++){
  const a=low+range*clamp(i/steps,.0001,.9999),v=slice(poly,axis,a);
  if(!v)return null;
  const centre=mean(...v),w=Math.max(.05,(v[1]-v[0])/2),frac=i/steps;
  for(let j=0;j<sectors;j++){
   const angle=j*Math.PI*2/sectors,c=Math.cos(angle),s=Math.sin(angle);
   let u=centre+w*c,z;
   if(body){z=s*w*.87;vertices.push(u,a,z)}
   else if(vertical){const rise=Math.sin(Math.PI*frac)**.68*range*.65;z=9+rise*(1+s)/2;vertices.push(u,a,z)}
   else{
    // Rounded leading edge and tapered trailing edge, non-zero thickness.
    const chordFraction=(1-c)/2;
    const thickness=w*(name.startsWith('tail')?.18:.24)*(.95-.65*chordFraction);
    const dihedral=name.startsWith('wing')?Math.max(0,Math.abs(a)-18)*.045:0;
    z=(name.startsWith('tail')?8:1)+dihedral+s*thickness;
    vertices.push(a,u,z);
   }
  }
 }
 for(let i=0;i<steps;i++)for(let j=0;j<sectors;j++){const a=i*sectors+j,b=i*sectors+(j+1)%sectors,c=a+sectors,d=b+sectors;indices.push(a,b,c,b,d,c)}
 for(let j=1;j<sectors-1;j++){indices.push(0,j+1,j);const a=steps*sectors;indices.push(a,a+j,a+j+1)}
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geometry.setIndex(indices);geometry.computeVertexNormals();
 const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color:finish,roughness:.55,metalness:.12,side:T.DoubleSide}));
 mesh.name='fixed_'+name;mesh.userData.sourceIds=[p.id];mesh.castShadow=mesh.receiveShadow=true;return mesh;
}
