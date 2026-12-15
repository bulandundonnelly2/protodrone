// Component-level visual concept exploration, not flight engineering.
import {inspectConcept} from './physical-plausibility.mjs';
const cap=(x,lo,hi)=>Math.max(lo,Math.min(hi,x)),bounded=x=>Number.isFinite(x)?cap(x,-1,1):0,duplicate=x=>JSON.parse(JSON.stringify(x));
export function componentTarget(trait,requested){
 const mode=trait?.relevance?.mode;
 if(mode==='stabiliser'){
 const evidence=[trait.feature,trait.relevance?.mechanism,trait.description].join(' ').toLowerCase();
 // An inertial or actively articulated mechanism is not a passive aerodynamic fin.
 if(/inerti|counterweight|reaction mass|muscular|articulat|active tail|angular momentum/.test(evidence))return 'research';
 return /dorsal[^.;\n]{0,80}(?:fin|foil|stabili[sz])|vertical[^.;\n]{0,60}(?:fin|stabili[sz])|pectoral fin|passive[^.;\n]{0,80}aerodynamic[^.;\n]{0,40}surface/.test(evidence)?'fin':'research';
 }
 if(mode)return ({fuselage:'body',wing:'wing'})[mode]||'research';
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
export function createIntegratedPreview(baseline,{trait,requested,profile={},links=[],form,allocateId}){
 const target=componentTarget(trait,requested),ids=componentOutlineIds(baseline,target);
 const label={body:'Fuselage contour',wing:'Existing wing outline',tail:'Existing tail outline',fin:'Dorsal stabiliser experiment',research:'Research opportunity'}[target];
 const finId=target==='fin'&&form==='swept'?(allocateId?allocateId():Math.max(0,...baseline.map(p=>Number.isSafeInteger(p.id)?p.id:0))+1):null;
 function at(strength){
  const t=cap(Number(strength)||0,0,100)/100,paths=duplicate(baseline),changed=[];
  for(const p of paths){
   if(!ids.has(p.id)||!t||p.pts.length!==4)continue;
   const original=p.pts;
   const evidence=[trait?.feature,trait?.description,trait?.relevance?.mechanism].join(' ').toLowerCase();
   const slender=/slender|elongat|narrow|sprint/.test(evidence),fusiform=/fusiform|spindle|maximum girth/.test(evidence);
   const bodyWidth=slender?-.65:fusiform?.45:0,bodyLength=slender?.85:fusiform?.35:0;
   // Preserve all shared endpoints, existing hardware, and unrelated paths.
   p.pts=original.map((q,i)=>{
    if(i===0||i===3)return q;
    const side=q.x<450?-1:1,front=q.y<350,width=bounded(front?profile.frontWidth:profile.rearWidth);
    const x=target==='body'?q.x+side*t*(width*14+bounded(profile.fullness)*10+bodyWidth*22):q.x;
    const y=target==='body'?q.y+t*((front?-1:1)*(bounded(profile.elongation)*20+bodyLength*22)+(front?bounded(profile.nosePoint)*8:0)):q.y+t*(bounded(profile.edgeSweep)*14+bounded(profile.fullness)*8);
    return {x:cap(x,12,888),y:cap(y,12,688)};
   });
   if(p.pts.some((q,i)=>Math.hypot(q.x-original[i].x,q.y-original[i].y)>1)){
    changed.push(p.id);p.inspirationKeys=[...new Set([...(p.inspirationKeys||[]),...links.filter(Boolean)])];p.provenanceVersion=2;p.bioOffset=p.pts.map((q,i)=>[q.x-original[i].x+(p.bioOffset?.[i]?.[0]||0),q.y-original[i].y+(p.bioOffset?.[i]?.[1]||0)]);
   }else p.pts=original;
  }
  const added=[];
  if(target==='fin'&&form==='swept'&&t){
   const start=370,span=65+bounded(profile.elongation)*15,height=18+t*(38+bounded(profile.fullness)*10);
   const fin={id:finId,kind:'line',pts:[{x:450,y:start},{x:450,y:start+span*.5},{x:450,y:start+span}],weight:2.4,smooth:false,spatial:{orientation:'vertical',height,thickness:3+t*2,profile:'arched',feature:'Dorsal stabiliser'},bioLayer:true,inspirationKeys:[...new Set(links.filter(Boolean))],provenanceVersion:2};
   if(inspectConcept([...paths,fin],form).ok){paths.push(fin);added.push(fin.id);}
  }
  const checked=inspectConcept(paths,form),meaningful=changed.length>0||added.length>0;
  return {...checked,paths,mode:meaningful?'creative':'study',difference:{changed,added,meaningful},label,target,parameter:target==='fin'?{label:'Fin height',unit:' mm (concept scale)'}:null,value:target==='fin'&&added.length?Math.round(paths.at(-1).spatial.height):null,studyReason:meaningful?'':target==='research'?'The selected mechanism is not represented by an existing component model.':!ids.size?'No appropriate existing component outline is available.':'No meaningful local visual change was returned.'};
 }
 return {baseline,at,target,label};
}
