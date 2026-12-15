// Component-level visual concept exploration, not flight engineering.
import {inspectConcept} from './physical-plausibility.mjs';
const cap=(x,lo,hi)=>Math.max(lo,Math.min(hi,x)),bounded=x=>Number.isFinite(x)?cap(x,-1,1):0,duplicate=x=>JSON.parse(JSON.stringify(x));
export function componentTarget(trait,requested){
 const mode=trait?.relevance?.mode;
 if(mode)return ({fuselage:'body',wing:'wing',stabiliser:'tail'})[mode]||'research';
 return ['body','wing','tail'].includes(requested)?requested:'research';
}
export function componentOutlineIds(paths,target){
 if(target==='body')return new Set(paths.filter(p=>p.surfaceRole==='body'&&p.kind==='bezier').map(p=>p.id));
 if(!['wing','tail'].includes(target))return new Set();
 const groups=new Map();
 for(const p of paths)if(p.surfaceRole==='shell'&&p.surfaceGroup){if(!groups.has(p.surfaceGroup))groups.set(p.surfaceGroup,[]);groups.get(p.surfaceGroup).push(p);}
 const all=[...groups.values()].map(g=>{const xs=g.flatMap(p=>p.pts.map(q=>q.x));return {g,w:Math.max(...xs)-Math.min(...xs)}}),largest=Math.max(0,...all.map(v=>v.w));
 const selected=all.filter(v=>target==='wing'?v.w>=largest*.75:v.w<largest*.75);
 if(target==='tail'&&all.length<4)return new Set();
 return new Set(selected.flatMap(v=>v.g.filter(p=>p.kind==='bezier').map(p=>p.id)));
}
export function createIntegratedPreview(baseline,{trait,requested,profile={},links=[],form}){
 const target=componentTarget(trait,requested),ids=componentOutlineIds(baseline,target);
 const label={body:'Fuselage contour',wing:'Existing wing outline',tail:'Existing tail outline',research:'Research opportunity'}[target];
 function at(strength){
  const t=cap(Number(strength)||0,0,100)/100,paths=duplicate(baseline),changed=[];
  for(const p of paths){
   if(!ids.has(p.id)||!t||p.pts.length!==4)continue;
   const original=p.pts;
   // Preserve all shared endpoints, existing hardware, and unrelated paths.
   p.pts=original.map((q,i)=>{
    if(i===0||i===3)return q;
    const side=q.x<450?-1:1,front=q.y<350,width=bounded(front?profile.frontWidth:profile.rearWidth);
    const x=target==='body'?q.x+side*t*(width*12+bounded(profile.fullness)*8):q.x;
    const y=target==='body'?q.y+t*((front?-1:1)*bounded(profile.elongation)*15+(front?bounded(profile.nosePoint)*8:0)):q.y+t*(bounded(profile.edgeSweep)*14+bounded(profile.fullness)*8);
    return {x:cap(x,12,888),y:cap(y,12,688)};
   });
   if(p.pts.some((q,i)=>Math.hypot(q.x-original[i].x,q.y-original[i].y)>1)){
    changed.push(p.id);p.inspirationKeys=[...new Set(links.filter(Boolean))];p.provenanceVersion=2;p.bioOffset=p.pts.map((q,i)=>[q.x-original[i].x,q.y-original[i].y]);
   }else p.pts=original;
  }
  const checked=inspectConcept(paths,form),meaningful=changed.length>0;
  return {...checked,paths,mode:meaningful?'creative':'study',difference:{changed,added:[],meaningful},label,target,studyReason:meaningful?'':target==='research'?'The selected mechanism is not represented by an existing component model.':!ids.size?'No appropriate existing component outline is available.':'No meaningful local visual change was returned.'};
 }
 return {baseline,at,target,label};
}
