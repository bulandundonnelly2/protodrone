import {quadPreview} from './quad-design.mjs';
import {capturePart,fitPart,familyOf} from './saved-parts.mjs';

import {choices} from './editor-options.mjs';
export {choices};
// Size controls use absolute section dimensions. Plan edits stay relative.
const sectionKinds={body:'hull',deck:'deck',arms:'arm',prop:'blade',mount:'shaft'};
export const controls={
 body:[['width','Width',75,135,100,'%'],['length','Length',85,125,100,'%'],['crown','Nose depth · 3D',-50,70,0,'%'],['sectionSize','Shoulder fullness',55,145,100,'%']],
 deck:[['width','Width',75,120,100,'%'],['length','Length',75,120,100,'%'],['y','Forward',-20,20,0,' mm'],['sectionSize','Lid thickness',3,9,4,' mm']],
 arms:[['width','Spar breadth',75,140,100,'%'],['bow','Bow',-24,24,0,' mm'],['sectionSize','Spar depth',11,23,15,' mm']],
 prop:[['width','Blade chord',80,120,100,'%'],['sectionSize','Blade thickness',80,135,100,'%']],
 mount:[['amount','Flange spread',10,100,60,'%'],['sectionSize','Flange thickness',4,14,7,' mm']],
 gear:[['amount','Support profile',10,100,55,'%'],['extension','Extra leg length',0,35,0,' mm']]
};
function resize(paths,kind,values){
 const {width=100,length=100,y=0,bow=0,amount}=values;
 const motors=paths.find(p=>p.skeleton).skeleton.motors;
 const ids=[];
 for(const p of paths){
  if(kind==='gear'?!p.skeleton:familyOf(p)!==kind)continue;
  if(p.skeleton&&kind==='body')p.lab.crown=values.crown/100;
  if(p.lab.kind==='bridge')continue;
  ids.push(p.id);
  if(p.lab.kind===sectionKinds[kind]){
   const initial=controls[kind].find(([key])=>key==='sectionSize')[4];
   if(values.sectionSize===initial)delete p.lab.sectionSize;
   else p.lab.sectionSize=values.sectionSize;
  }
  if(kind==='gear'&&p.partDesign){
   if(values.extension)p.partDesign.extension=values.extension;
   else delete p.partDesign.extension;
  }
  if(kind==='mount'||kind==='gear'){
   if(!p.partDesign)throw Error('Choose a new profile for this component first.');
   p.partDesign.amount=amount/100;continue;
  }
  const cx=p.pts.reduce((a,v)=>a+v.x-450,0)/p.pts.length;
  const cy=p.pts.reduce((a,v)=>a+350-v.y,0)/p.pts.length;
  const m=motors.find(m=>m.x*cx>=0&&m.y*cy>=0);
  if(kind==='prop'||kind==='arms'){
   let [x,y]=m.root,dx=m.x-x,dy=m.y-y;
   if(kind==='prop'){
    x=m.x;y=m.y;
    const tip=p.pts.reduce((a,b)=>Math.hypot(b.x-450-x,350-b.y-y)>Math.hypot(a.x-450-x,350-a.y-y)?b:a);
    dx=tip.x-450-x;dy=350-tip.y-y;
   }
   const l=Math.hypot(dx,dy),nx=-dy/l,ny=dx/l;
   for(const q of p.pts){
    const a=q.x-450-x,b=350-q.y-y,t=Math.min(1,Math.max(0,(a*dx+b*dy)/(l*l)));
    const delta=(a*nx+b*ny)*(width/100-1)+bow*Math.sign(m.x*m.y)*4*t*(1-t);
    q.x+=nx*delta;q.y-=ny*delta;
   }
  }else for(const q of p.pts){
   q.x=450+(q.x-450)*width/100;q.y=350+(q.y-350)*length/100-y;
  }
 }
 if(!ids.length)throw Error('This component is missing.');
 return {paths,ids};
}
export function editComponent(base,kind,op,values,{id,validate,objective=''}){
 if(!Object.hasOwn(choices,kind))throw Error('Choose a component.');
 const spec=base.find(p=>p.skeleton)?.skeleton;
 if(!spec)throw Error('Start with a generated X or H quadcopter.');
 if(op==='resize'){
  for(const [key,,min,max] of controls[kind])if(!Number.isFinite(values[key])||values[key]<min||values[key]>max)throw Error('Value outside the editable range.');
  const result=resize(structuredClone(base),kind,values);
  validate(result.paths);return result;
 }
 if(!Object.hasOwn(choices[kind],op))throw Error('Unsupported component change.');
 const name=choices[kind][op];
 let source;
 if(kind==='mount'){
  source=structuredClone(base);
  for(const p of source)if(familyOf(p)==='mount')p.partDesign={family:op,mount:true,amount:.85};
 }else{
  const traits=op==='plain'?[]:[{feature:name,relevance:{operation:['round','spindle'].includes(op)?'nose':op}}];
  let local=0;
  const model=quadPreview({traits,objective,key:()=>op,id:()=>++local,settings:{...spec,landing:'auto',architecture:base.some(p=>p.lab?.kind==='bridge')?'H':'X',ambition:1}});
  source=model.at(100).paths;
  if(traits.length&&!source.some(p=>p.inspirationKeys?.includes(op)))throw Error('No compatible geometry for this setup.');
 }
 return fitPart(base,capturePart(source,kind,name),id,validate);
}
