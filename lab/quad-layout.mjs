// Coordinates in mm, plan origin at centre, +Y up on plan. No implicit motor data.
export const defaultsX={diameter:9,width:364,spacing:300,batteryWidth:42,batteryLength:78,batteryHeight:16,minimumWeb:1.5,clearance:8,guard:false};
// Read only the actual equipment fields, not their order in the UI. A native
// select can temporarily have no selected option after a project restore.
export function readQuadEquipment(get){
 const diameterField=get('qDiameter'),selected=Number(diameterField.value);
 const diameter=[9,10].includes(selected)?selected:defaultsX.diameter;
 if(selected!==diameter)diameterField.value=String(diameter);
 const equipment={diameter};
 for(const [key,id] of Object.entries({width:'qWidth',spacing:'qSpacing',clearance:'qClearance',minimumWeb:'qWeb',batteryWidth:'qBW',batteryLength:'qBL',batteryHeight:'qBH'})){
  const field=get(id);
  if(String(field.value??'').trim()==='')field.value=String(defaultsX[key]);
  equipment[key]=Number(field.value);
 }
 return {...equipment,guard:!!get('qGuard').checked};
}
export function skeleton(raw={}){
 const s={...defaultsX,...raw};
 // Project files or imported equipment records may encode valid choices as strings.
 if(s.diameter==='9'||s.diameter==='10')s.diameter=Number(s.diameter);
 const R=s.diameter*12.7;
 if(![9,10].includes(s.diameter))throw Error('Choose a supported propeller diameter.');
 for(const [k,min,max] of [['width',240,550],['spacing',220,390],['clearance',1,30],['batteryLength',20,140],['batteryWidth',15,100],['batteryHeight',5,50],['minimumWeb',.5,8]]){
  if(!Number.isFinite(s[k])||s[k]<min||s[k]>max)throw Error(k+' must be between '+min+' and '+max+' mm.');
 }
 const h=s.architecture==='H';
 if(s.architecture!=null&&!['X','H'].includes(s.architecture))throw Error('Choose X or H.');
 const gap=s.clearance+(s.guard?12:0),corrections=[];
 // Reserve the centre for the widest casing station plus a manufacturing allowance.
 const width=Math.ceil(Math.max(s.width,2*(R+gap+55))),spacing=Math.ceil(Math.max(s.spacing,2*R+2*gap+1));
 if(width>s.width)corrections.push('Motor width increased to '+width+' mm for fuselage clearance.');
 if(spacing>s.spacing)corrections.push('Fore/aft pitch increased to '+spacing+' mm for rotor clearance.');
 const motors=[];
 for(const sy of [-1,1])for(const sx of [-1,1]){
  const x=sx*width/2,y=sy*spacing/2,root=h?[x,0]:[sx*35,sy*36];
  motors.push({x,y,root,radius:R,axis:[0,0,1],spin:(h?-1:1)*sx*sy});
 }
 return {...s,width,spacing,motors,corrections,bays:[
  {name:'Battery',width:s.batteryWidth,length:s.batteryLength,height:s.batteryHeight,z:-21},
  {name:'Electronics',width:40,length:46,height:10,z:6}
 ]};
}
// Skin boundaries and every internal void share the same curvilinear coordinates.
export function armSection(motor,mode,t,bend,extraWidth=0,profile={}){
 const [x,y]=motor.root,dx=motor.x-x,dy=motor.y-y,L=Math.hypot(dx,dy),side=Math.sign((dx||motor.x)*dy);
 // Flare stations either side of each solid diaphragm between the three cavities.
 const breadth=profile.breadth||0;
 const grade=u=>mode==='graded'?t*((profile.loadCase==='Agility'?6:profile.loadCase==='Structural strength'?8:14)*(1-u)**3-7*Math.sin(Math.PI*u)**2):0;
 // Enlarged proximal section and a waist before the fixed motor seat.
 const limb=u=>(profile.femur||0)*Math.sin(Math.PI*u)*(10*Math.sin(2*Math.PI*u)-3);
 // Redistribute breadth inside the span without moving either seat.
 const stream=u=>!profile.stream?0:profile.gain*Math.sin(Math.PI*u)*(
   profile.stream==='spindle'?6*Math.sin(2*Math.PI*u):
   profile.stream==='round'?4.5*Math.sin(2*Math.PI*u):1.8*Math.cos(Math.PI*u));
 // Bias material toward the root. Leave motor seats unmodified.
 const bias=u=>!profile.loadCase?0:t*(profile.loadCase==='Structural strength'?7*(1-u)**3:
   profile.loadCase==='Agility'?4*Math.sin(2*Math.PI*u)*Math.sin(Math.PI*u):0);
 const lattice=profile.loadCase==='Agility'?5:profile.loadCase==='Energy efficiency'?7:14;
 const half=u=>18-4*u+bias(u)+stream(u)+limb(u)+grade(u)+t*breadth*4*Math.sin(Math.PI*u)+(mode==='tube'&&[4,5,8,9].includes(Math.round(u*12))?7*t:0)+extraWidth*Math.sin(Math.PI*u)+t*(mode==='veins'?lattice:mode==='tube'?3:mode==='cell'?(({diagrid:5,orthogonal:6,porous:9,cross:8,round:6})[profile.topology]??10):profile.stream?0:5)*Math.sin(Math.PI*u);
 function point(u,v){
  const curve=profile.stream==='spindle'?Math.sin(2*Math.PI*u)*13*profile.gain:0;
  const lateral=side*(Math.sin(Math.PI*u)*bend+curve)+v*half(u);
  return [x+dx*u-dy/L*lateral,y+dy*u+dx/L*lateral];
 }
 const stations=Array.from({length:13},(_,i)=>i/12);
 const edge=(sign)=>stations.map(u=>point(u,sign));
 const outline=[...edge(-1),point(1+8/L,-.55),point(1+8/L,.55),...edge(1).reverse()];
 const holes=[];
 if(mode==='veins'&&t>0){
  // Alternating triangular voids leave two perimeter spars joined by diagonal webs.
  const count=Math.round(4+4*(profile.repetition??.5)),pitch=.588/count;
  for(let i=0;i<count;i++){
   const a=.115+i*pitch,b=a+pitch*1.6,k=(i%2?1:-1)*(.36+.35*t);
   holes.push([point(a,k),point(b,k),point((a+b)/2,-k*.71)]);
  }
 }
 if(mode==='ladder'&&t>0){
  // Paired rails joined by transverse ribs. The outer seats remain solid.
  const count=Math.round(3+4*(profile.repetition??.5)),pitch=.665/count;
  for(let i=0;i<count;i++){
   const a=.13+i*pitch,b=a+.69*pitch,k=.26+.39*t;
   holes.push([point(a,-k),point(b,-k),point(b,k),point(a,k)]);
  }
 }
 if(mode==='cell'&&t>0){
  const diagonal=profile.topology==='diagrid',rectilinear=profile.topology==='orthogonal',porous=profile.topology==='porous',round=profile.topology==='round',cross=profile.topology==='cross';
  const count=cross?2:Math.round(3+(diagonal?2:rectilinear?3:4)*(profile.repetition??.5)),pitch=.67/count;
  for(let i=0;i<count;i++){
   const u=.108+(i+.5)*pitch;
   if(cross){
    // Four triangular openings leave a solid X in each bay, with continuous outer rails.
    const a=u-pitch*.44,b=u+pitch*.44,k=.38+.25*t;
    const corners=[[a,-k],[b,-k],[b,k],[a,k]],centre=[u,0];
    for(let j=0;j<4;j++){
      const tri=[corners[j],corners[(j+1)%4],centre],cx=tri.reduce((n,p)=>n+p[0]/3,0),cy=tri.reduce((n,p)=>n+p[1]/3,0),f=.56+.12*t;
      holes.push(tri.map(([x,y])=>point(cx+(x-cx)*f,cy+(y-cy)*f)));
    }
   }else if(round){
    const r=Math.min(pitch*L*.32,half(u)*(.30+.27*t));
    holes.push(Array.from({length:16},(_,j)=>{const a=j*Math.PI/8;return point(u+r/L*Math.cos(a),r/half(u)*Math.sin(a));}));
   }else if(diagonal){
    // Rhombic openings leave diagonal ribs joining the continuous outer rails.
    const du=pitch*(.24+.10*t),v=.34+.22*t;
    holes.push([point(u-du,0),point(u,-v),point(u+du,0),point(u,v)]);
   }else if(rectilinear){const du=pitch*(.22+.10*t),v=.28+.26*t;holes.push([point(u-du,-v),point(u+du,-v),point(u+du,v),point(u-du,v)]);}
   else if(porous){const f=.70+.24*(.5+.5*Math.sin(i*2.3)),du=pitch*.34*f,v=(.32+.28*t)*f;holes.push(Array.from({length:10},(_,j)=>point(u+du*Math.cos(j*Math.PI/5),v*Math.sin(j*Math.PI/5))));}
   else holes.push(Array.from({length:6},(_,j)=>point(u+pitch*.40*Math.cos(j*Math.PI/3),(.36+.35*t)*Math.sin(j*Math.PI/3))));
  }
 }
 return {outline,holes};
}

// Use the same cavities in the mesh and arm stock estimate.
export function sparVoids(q,w){
 const voids=[];
for(const [start,end] of [[1,4],[5,8],[9,11]]){
  const left=[],right=[];
  for(let j=start;j<=end;j++){
    const a=q[j],b=q[27-j],t=w/Math.max(2*w,Math.hypot(b[0]-a[0],b[1]-a[1]));
    left.push(a.map((v,k)=>v+(b[k]-v)*t));right.push(b.map((v,k)=>v+(a[k]-v)*t));
  }
  voids.push(left.concat(right.reverse()));
}
 return voids;
}
