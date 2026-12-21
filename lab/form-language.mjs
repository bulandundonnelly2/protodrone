import {inside,intersects} from './outlines.mjs';

// Shape hypotheses only. Finish is a visual shader, never an RF/material rating.
export const forms={
 flow:['Flow','A single keel and tapered sleeves soften section transitions. Compare drag at equal speed.'],
 vein:['Branch','Forked ridges spread from a central spine. Compare local flex and added mass.'],
 plate:['Carapace','Overlapping transverse ridges divide the surface. Check impact response and stress concentrations.'],
 node:['Nodes','Raised bands and paired rails echo hollow stems. Test local buckling.'],
 flute:['Flutes','Swept grooves break up the shoulders. Test surface drag and noise.']
};
export const finishes={neutral:[0xd7e1df,0x566570,0xabc5c5],tide:[0x469fa3,0x1c434d,0x9cf0d4],ember:[0xb35430,0x412e2c,0xffbc66],iris:[0x65548e,0x322c4f,0xd3b7fa]};
const byFeature={nose:'flow',arch:'flow',veins:'vein',graded:'vein',hinge:'vein',impact:'vein',cell:'plate',guard:'plate',shell:'plate',tube:'node',ladder:'node',wave:'flute',edge:'flute',wedges:'flute'};
export function applyForm(paths,style,zone='all'){
 const ids=[];
 for(const p of paths){
  const k=p.lab?.kind;
  const area=k==='hull'?'body':['arm','bridge'].includes(k)?'arms':k==='deck'?'deck':null;
  if(!area||zone!=='all'&&area!==zone)continue;
  if(style?.amount)p.lab.form={...style};else delete p.lab.form;
  ids.push(p.id);
 }
 return ids;
}
export function referenceForm(paths,plan,t){
 const name=byFeature[plan?.kind];
 if(!name||!t)return;
 const style={name,amount:Math.max(1,Math.round(80*t)),finish:'neutral'};
 if(plan.hull)applyForm(paths,style,'body');
 if(plan.arms)applyForm(paths,style,'arms');
 if(plan.lid)applyForm(paths,style,'deck');
}
const bell=(x,w)=>Math.exp(-(x*x)/(w*w));
export function relief(style,u,v){
 const x=Math.abs(v);
 const envelope=Math.sin(Math.PI*u)*Math.max(0,1-x**6);
 const profile={
  flow:()=>bell(x,.32+.45*u),
  vein:()=>Math.max(bell(x,.13),.92*bell(x-.84*Math.abs(Math.sin(u*Math.PI*2)),.16)),
  plate:()=>Math.pow(.5+.5*Math.cos(8*Math.PI*u-3*x*x),1.7),
  node:()=>Math.max(.6*bell(x-.55,.15),bell(Math.sin(3*Math.PI*u),.34)),
  flute:()=>.5+.5*Math.cos(4*Math.PI*v+3*Math.sin(4*u))
 };
 return style.amount/100*envelope*(.12+.88*profile[style.name]());
}
// Exact first moments of a linear thickness field over a plan triangle.
// Coordinates in mm. The existing component supplies the underside.
export function addedStock(vertices,triangles,rise){
 let volume=0,mx=0,my=0;
 for(let i=0;i<triangles.length;i+=3){
  const a=triangles[i],b=triangles[i+1],c=triangles[i+2];
  const moment=k=>{
   const x=vertices[3*a+k],y=vertices[3*b+k],z=vertices[3*c+k];
   return ((x+y+z)*(rise[a]+rise[b]+rise[c])+x*rise[a]+y*rise[b]+z*rise[c])/12;
  };
  const area=Math.abs((vertices[3*b]-vertices[3*a])*(vertices[3*c+1]-vertices[3*a+1])-(vertices[3*b+1]-vertices[3*a+1])*(vertices[3*c]-vertices[3*a]))/2;
  volume+=area*(rise[a]+rise[b]+rise[c])/3;mx+=area*moment(0);my+=area*moment(1);
 }
 return {volume,mx,my};
}
export function formStock(group,ids){
 let volume=0,mx=0,my=0;
 group.traverse(m=>{
  if(ids&&!m.userData.sourceIds?.some(i=>ids.includes(i)))return;
  const s=m.userData.formStock;
  if(s){volume+=s.volume;mx+=s.mx;my+=s.my}
 });
 return {volume,x:volume?mx/volume:0,y:volume?my/volume:0};
}
// Raised cladding follows the actual paired spar stations. Reject strips
// crossing openings and keep the ends clear of the motor and body seats.
export function cladding(T,put,p,q,cuts,z){
 const k=p.lab.kind,style=p.lab.form;
 if(!style)return;
 const bridge=k==='bridge',lid=k==='deck',n=bridge?8:12;
 if(lid?cuts.length||q.length!==8:q.length!==(bridge?18:28))return;
 const lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
 const across=(i,t)=>lerp(q[i],q[q.length-1-i],t);
 function point(u,v){
  if(lid)return lerp(lerp(q[7],q[6],u),lerp(q[2],q[3],u),v);
  const j=(bridge?.22:.13)*n+u*n*(bridge?.69:.6),i=Math.floor(j);
  return lerp(across(i,v),across(i+1,v),j-i);
 }
 const ranges=lid?[[.025,.09],[.91,.975]]:cuts.length?[[.04,.14],[.86,.96]]:[[.09,.91]];
 for(const [lo,hi] of ranges){
  const rows=36,cols=cuts.length?4:16,verts=[],tris=[],rise=[],edge=[];
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
   const u=i/rows,v=j/cols,a=point(u,lo+(hi-lo)*v);
   if(j===0)edge.push(a);
   const h=(lid?7:bridge?10:6)*relief(style,u,2*v-1);
   verts.push(...a,z+.8+h);rise.push(h+.8);
   const b=i*(cols+1)+j;
   if(i&&j)tris.push(b-cols-2,b-1,b,b-cols-2,b,b-cols-1);
  }
  for(let i=rows;i>=0;i--)edge.push(point(i/rows,hi));
  if(!edge.every(a=>inside(a,q))||intersects(q,edge)||cuts.some(c=>intersects(c,edge)||inside(c[0],edge)||inside(edge[0],c)))continue;
  const stats=addedStock(verts,tris,rise),count=rise.length,top=tris.length;
  for(let j=0;j<count;j++)verts.push(verts[j*3],verts[j*3+1],z-.12);
  for(let j=0;j<top;j+=3)tris.push(count+tris[j+2],count+tris[j+1],count+tris[j]);
  const side=(a,b)=>tris.push(a,b,b+count,a,b+count,a+count);
  for(let i=0;i<rows;i++){let a=i*(cols+1);side(a+cols+1,a);side(a+cols,a+2*cols+1)}
  for(let j=0;j<cols;j++){const a=rows*(cols+1)+j;side(j,j+1);side(a+1,a)}
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(tris);g.computeVertexNormals();
  const panel=put(g,finishes[style.finish][2]);panel.name='bio_cladding';panel.userData.formStock=stats;
 }
}
