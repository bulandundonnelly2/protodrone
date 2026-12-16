// Component-level visual concept exploration, not flight engineering.
import {inspectConcept,constrainConcept,sampleConceptPath} from './physical-plausibility.mjs';
const cap=(x,lo,hi)=>Math.max(lo,Math.min(hi,x)),bounded=x=>Number.isFinite(x)?cap(x,-1,1):0,duplicate=x=>JSON.parse(JSON.stringify(x));
// Reusable visible surface-relief studies. These are editable concept features,
 // not validated reinforcement, hollow tubes or internal load-bearing structures.
const reliefLabels={bands:'Segmented arm relief',radialRibs:'Radial shell relief',branchRibs:'Branching surface relief'};
export function reliefOperation(trait,form){
 const p=trait?.designPlan,r=trait?.relevance;
 if(!p||r?.classification==='unsuitable'||!r||r.mode!=='internal')return '';
 const e=[trait.feature,r.mechanism].join(' ').toLowerCase();
 if(/active|articulat|muscular|inertial|actuat/.test(e))return '';
 if(p.target==='frame'&&p.operation==='bands'&&form==='multirotor'&&/segment|node|nodal|collar|ring|internode/.test(e))return 'bands';
 if(p.target==='wing'&&p.operation==='branchRibs'&&['swept','flapping'].includes(form)&&/branch|vein|venation|network/.test(e))return 'branchRibs';
 if(p.target==='shell'&&p.operation==='radialRibs'&&['enclosed','swept'].includes(form)&&/radial|flut|corrugat|ribbed|ribbing|radiating/.test(e))return 'radialRibs';
 return '';
}
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
function along(q,t){
 const lengths=q.slice(1).map((b,i)=>Math.hypot(b[0]-q[i][0],b[1]-q[i][1])),total=lengths.reduce((a,b)=>a+b,0);
 let d=t*total;for(let i=0;i<lengths.length;i++){if(d<=lengths[i]&&lengths[i]>0)return mix(q[i],q[i+1],d/lengths[i]);d-=lengths[i];}return q.at(-1);
}
function section(poly,x){
 const cuts=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];if((a[0]>x)!==(b[0]>x))cuts.push(a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]));}
 cuts.sort((a,b)=>a-b);let best=null;for(let i=0;i+1<cuts.length;i+=2)if(!best||cuts[i+1]-cuts[i]>best[1]-best[0])best=[cuts[i],cuts[i+1]];
 return best;
}
function reliefPreview(baseline,{trait,links,form,allocateId},operation){
 const ids=new Map(),groups=new Map();let next=Math.max(0,...baseline.map(p=>Number.isSafeInteger(p.id)?p.id:0));
 for(const p of baseline){if(p.surfaceGroup&&p.surfaceRole===(operation==='bands'?'frame':'shell')){const g=groups.get(p.surfaceGroup)||[];g.push(p);groups.set(p.surfaceGroup,g);}}
 function at(strength){
  const t=cap(Number(strength)||0,0,100)/100,base=duplicate(baseline),added=[];
  const candidates=[];
  for(const [key,group] of groups){
   group.sort((a,b)=>a.surfaceOrder-b.surfaceOrder);
   const q=group.map(sampleConceptPath),out=[];
   if(operation==='bands'&&q.length===2&&group[0].surfaceJoin==='strip'){
    // Draw short inset cross-bands on the arm footprint, not an unsupported full collar.
    for(const f of [.20,.34,.48,.62]){
     const a=along(q[0],f),b=along(q[1],f),c=mix(a,b,.5),p=mix(c,a,.62),z=mix(c,b,.62);
     out.push([mix(c,p,.55+.45*t),mix(c,z,.55+.45*t)]);
    }
   }else if(operation!=='bands'&&q.length>=2){
    const poly=q.flat(),xs=poly.map(v=>v[0]),lo=Math.min(...xs),hi=Math.max(...xs),side=(lo+hi)/2<450?-1:1;
    const x=f=>side<0?hi-(hi-lo)*f:lo+(hi-lo)*f;
    const point=(f,v)=>{const u=x(f),s=section(poly,u);return s&&s[1]-s[0]>24?[u,s[0]+(s[1]-s[0])*v]:null;};
    const line=(...a)=>{if(a.every(Boolean))out.push(a);};
    if(operation==='radialRibs'){
     // A fan of distinct local paths; enclosed hosts may reject paths near rotors.
     for(const v of [.22,.36,.50,.64,.78])line(point(.24,.5+(v-.5)*.22),point(.42,.5+(v-.5)*.58),point(.60+.10*t,v));
     // Alternative short radial fan on the inboard part of an enclosure.
     if(form==='enclosed')for(const v of [.18,.34,.50,.66,.82])line(point(.14,.5+(v-.5)*.15),point(.22,.5+(v-.5)*.6),point(.32,v));
    }else{
     line(point(.16,.50),point(.38,.50),point(.60,.50),point(.78,.50));
     for(const f of [.24,.43,.59])for(const v of [.25,.75])line(point(f,.50),point(f+.13,.5+(v-.5)*.55),point(f+.19,v));
    }
   }
   for(const [i,points] of out.entries()){
    if(!t||points.length<2||Math.hypot(points[0][0]-points.at(-1)[0],points[0][1]-points.at(-1)[1])<13)continue;
    const k=key+'|'+i;if(!ids.has(k))ids.set(k,allocateId?allocateId():++next);
    candidates.push({id:ids.get(k),kind:'line',pts:points.map(([x,y])=>({x,y})),weight:1.8,smooth:false,bioLayer:true,visualRole:'detail',reliefKind:operation,inspirationKeys:[...new Set(links.filter(Boolean))],provenanceVersion:2});
   }
  }
  const result=constrainConcept(base,candidates,form),accepted=result.paths.filter(p=>!base.some(b=>b.id===p.id));
  // One isolated stroke is not a convincing pattern. Require multiple accepted
  // paths on both halves rather than reporting a partial, asymmetric feature.
  const left=accepted.filter(p=>p.pts.every(q=>q.x<450)).length,right=accepted.filter(p=>p.pts.every(q=>q.x>450)).length;
  const meaningful=t>0&&result.ok&&left>=2&&right>=2&&left===right;
  const paths=meaningful?result.paths:base;
  if(meaningful)added.push(...accepted.map(p=>p.id));
  const checked=inspectConcept(paths,form);
  return {...checked,paths,mode:meaningful?'creative':'study',difference:{changed:[],added,meaningful},label:reliefLabels[operation],target:operation,studyReason:meaningful?'':'No complete supported relief pattern was available for this configuration.'};
 }
 return {baseline,at,target:operation,label:reliefLabels[operation]};
}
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
 const operation=reliefOperation(trait,form);
 if(operation&&!baseline.some(p=>p.lab))return reliefPreview(baseline,{trait,links,form,allocateId},operation);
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
