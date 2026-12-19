// Component-level visual concept exploration, not flight engineering.
import {seatTailPod,inspectConcept,constrainConcept,sampleConceptPath} from './physical-plausibility.mjs';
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
 const mode=trait?.relevance?.mode,plan=trait?.designPlan;
 if(plan?.operation==='research'||plan?.target==='research')return 'research';
 if(plan&&plan.operation!=='contour'&&mode!=='stabiliser')return 'research';
 if(mode==='stabiliser'){
 const evidence=[trait.feature,trait.relevance?.mechanism,trait.description].join(' ').toLowerCase();
 // An inertial or actively articulated mechanism is not a passive aerodynamic fin.
 if(/inerti|counterweight|reaction mass|muscular|articulat|active tail|angular momentum/.test(evidence))return 'research';
 return /dorsal[^.;\n]{0,80}(?:fin|foil|stabili[sz])|vertical[^.;\n]{0,60}(?:fin|stabili[sz])|pectoral fin|passive[^.;\n]{0,80}aerodynamic[^.;\n]{0,40}surface/.test(evidence)?'fin':'research';
 }
 if(mode)return ({fuselage:'body',wing:'wing'})[mode]||'research';
 return ['body','wing','tail','shell'].includes(requested)?requested:'research';
}
export function componentOutlineIds(paths,target){
 if(target==='body')return new Set(paths.filter(p=>p.surfaceRole==='body'&&p.kind==='bezier').map(p=>p.id));
 if(!['wing','tail','shell'].includes(target))return new Set();
 const groups=new Map();
 for(const p of paths)if(p.surfaceRole==='shell'&&p.surfaceGroup){if(!groups.has(p.surfaceGroup))groups.set(p.surfaceGroup,[]);groups.get(p.surfaceGroup).push(p);}
 const all=[...groups.values()].map(g=>{const xs=g.flatMap(p=>p.pts.map(q=>q.x));return {g,w:Math.max(...xs)-Math.min(...xs)}}),largest=Math.max(0,...all.map(v=>v.w));
 const selected=all.filter(v=>target==='shell'||(target==='wing'?v.w>=largest*.75:v.w<largest*.75));
 if(target==='tail'&&all.length<4)return new Set();
 return new Set(selected.flatMap(v=>v.g.filter(p=>p.kind==='bezier').map(p=>p.id)));
}

/* Reference-led silhouette expression. These are visual shape preferences,
 * not engineering parameters. Never move propulsion, mounting points or
 * unrelated parts. Return only actual changed outlines; back off if the
 * existing concept checks reject a candidate. */
// Macro-scale evidence drives shape families, independent of surface finish.
// Never infer a new architecture from a microscopic texture or projecting spine.
export function referenceMorphology(trait){
 const e=[trait?.quality,trait?.feature,trait?.description].filter(Boolean).join(' ').toLowerCase();
 if(/macro[- ]?scale|planar faces?|faceted|creased|folded|origami|angular geometry/.test(e)&&/facet|fold|crease|planar|angular|origami/.test(e)&&!/micro[- ]?scale|scales on|surface texture|surface finish/.test(e))return 'faceted';
 if(/(hemispher|globular|bulbous|domed|spherical|rounded volume|rounded body|dome[- ]shaped)/.test(e)&&!/nodule|papilla|granular|texture|micro|eye|suction cup/.test(e))return 'rounded';
 if(/fusiform|spindle[- ]shaped|streamlined body|streamlined profile|slender body|elongated body|tapered body|tear[- ]?drop/.test(e)&&!/spine|needle|probe|beak|antenna|tail only/.test(e))return 'slender';
 if(/broad (wing|fin)|paddle[- ]shaped|disc[- ]shaped|rounded wing|elliptical wing|wide (wing|fin)/.test(e))return 'broad';
 if(/swept[- ]back|swept wing|crescent[- ]shaped wing|triangular wing|delta wing|tapered wing/.test(e))return 'swept';
 return '';
}
export function morphologyProfile(kind,target,profile={}){
 const defaults={
  faceted:target==='body'?{elongation:.28,frontWidth:.65,rearWidth:-.65,fullness:-.25,nosePoint:.9}:{elongation:-.32,fullness:.4,edgeSweep:.88},
  rounded:{elongation:-.5,frontWidth:.95,rearWidth:.85,fullness:1,nosePoint:-.9,edgeSweep:-.3},
  slender:{elongation:.84,frontWidth:-.6,rearWidth:-.9,fullness:-.85,nosePoint:.85,edgeSweep:.35},
  broad:{elongation:.6,fullness:1,edgeSweep:-.65},
  swept:{elongation:.68,fullness:-.8,edgeSweep:.95}
 }[kind]||{};
 return Object.fromEntries([...new Set([...Object.keys(profile),...Object.keys(defaults)])].map(k=>[k,k in defaults?cap(defaults[k]*.8+bounded(profile[k])*.2,-1,1):bounded(profile[k])]));
}
export function referenceContourPreview(base,{target,profile={},links=[],form,inspect=inspectConcept,strength=100,morphology=''}){
 if(morphology)profile=morphologyProfile(morphology,target,profile);
 const amount=cap(Number(strength)||0,0,100)/100,b=k=>bounded(profile[k]);
 const body=target==='body',lab=base.some(p=>p.lab),ids=body&&lab?new Set(base.filter(p=>p.lab?.kind==='hull').map(p=>p.id)):componentOutlineIds(base,target);
 const label=(morphology?morphology[0].toUpperCase()+morphology.slice(1)+' 3D ':'Reference-led ')+(body?'body':target==='shell'?'enclosure':target==='tail'?'tail':'wing')+' geometry';
 const none=()=>({...inspect(base,form),paths:base,mode:'study',label,target,difference:{changed:[],added:[],meaningful:false},studyReason:'No distinct compatible contour could be modelled.'});
 if(!amount||!ids.size||!morphology&&Math.max(...['elongation','frontWidth','rearWidth','fullness','nosePoint','edgeSweep'].map(k=>Math.abs(b(k))))<.12)return none();
 for(const factor of [1,.8,.6,.4,.2]){
  const t=amount*factor,changed=[];
  let paths=base.map(p=>{
   if(!ids.has(p.id))return p;
   let pts;
   if(body&&lab){
    if(p.pts.length!==21)return p;
    pts=p.pts.map((q,i)=>{
     const j=i===20?0:Math.min(i,19-i),front=j>=6;
     // Maintain central arm roots and deck seating. The outer stations
     // control the rounded/pointed front and compact or elongated tail.
     const end=j<3?(3-j)/3:j>6?(j-6)/3:0;
     const shoulder=j===2||j===7?.45:j===1||j===8?.7:1;
     if(!end)return q;
     const w=cap(.55*b(front?'frontWidth':'rearWidth')+.36*b('fullness')-(front?.32*b('nosePoint'):0),-.60,1.15);
     const length=front?b('elongation')*29+b('nosePoint')*17:b('elongation')*43;
     return {x:450+(q.x-450)*(1+t*end*w*shoulder),y:q.y+(front?1:-1)*t*end*length};
    });
   }else if(p.kind==='bezier'&&p.pts.length===4){
    pts=p.pts.map((q,i)=>{
     if(body){
      // Preserve shared joins and keep the equipment/arm root area intact.
      // Shared endpoint transformations are identical on adjoining curves.
      const front=q.y<=350,dy=q.y-350,edge=cap((Math.abs(dy)-65)/100,0,1);
      const width=cap(.72*b(front?'frontWidth':'rearWidth')+.50*b('fullness')-(front?.30*b('nosePoint'):0),-.55,1.15);
      const mountSafe=width<0?cap((Math.abs(dy)-113)/60,0,1):Math.max(.32,edge);
      const x=q.x+(q.x-450)*width*t*mountSafe;
      const lengthWeight=cap((Math.abs(dy)-110)/60,0,1);
      const y=q.y+Math.sign(dy)*lengthWeight*t*(b('elongation')*73+(front?b('nosePoint')*27:0));
      return {x:cap(x,15,885),y:cap(y,15,685)};
     }
     // Leave inboard shell junctions and duct openings untouched. For
     // enclosed fans keep tip/joint endpoints, vary only outer handles.
     if(target==='shell'&&(i===0||i===3))return q;
     const dx=q.x-450,outer=cap((Math.abs(dx)-60)/240,0,1),side=Math.sign(dx);
     const x=target==='shell'?q.x:q.x+t*side*outer*(b('elongation')*55+b('fullness')*24);
     const y=q.y+t*outer*(b('edgeSweep')*75+(i===1?-1:i===2?1:0)*b('fullness')*45);
     return {x:cap(x,15,885),y:cap(y,15,685)};
    });
   }else return p;
   const delta=pts.map((q,i)=>[q.x-p.pts[i].x,q.y-p.pts[i].y]),peak=Math.max(...delta.map(([x,y])=>Math.hypot(x,y)));
   if(peak<amount*2&&!morphology)return p;
   changed.push(p.id);
   return {...p,pts,...(morphology?{morphology:{kind:morphology,strength:t,keys:[...new Set(links.filter(Boolean))]}}:{}),inspirationKeys:[...new Set([...(p.inspirationKeys||[]),...links.filter(Boolean)])],provenanceVersion:2,bioOffset:delta.map(([x,y],i)=>[x+(p.bioOffset?.[i]?.[0]||0),y+(p.bioOffset?.[i]?.[1]||0)])};
  });
  if(!changed.length)continue;
  paths=seatTailPod(paths,form);
  const checked=inspect(paths,form);
  // Enclosure outlines must not move inward across the existing duct footprint.
  // Compare sampled ring containment against the matched baseline, without
  // claiming actual vertical clearance.
  function ductCoverage(list){
   const groups=new Map();for(const p of list)if(p.surfaceRole==='shell'&&p.surfaceGroup){const g=groups.get(p.surfaceGroup)||[];g.push(p);groups.set(p.surfaceGroup,g);}
   const polys=[...groups.values()].map(g=>g.sort((a,b)=>a.surfaceOrder-b.surfaceOrder).flatMap(sampleConceptPath));
   const inside=([x,y],poly)=>{let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [a,b]=poly[i],[u,v]=poly[j];if((b>y)!==(v>y)&&x<(u-a)*(y-b)/(v-b)+a)hit=!hit;}return hit;};
   return list.filter(p=>p.kind==='ellipse'&&p.visualRole==='ring').map(p=>sampleConceptPath(p).filter(q=>polys.some(poly=>inside(q,poly))).length);
  }
  if(form==='enclosed'&&target==='shell'){
   const before=ductCoverage(base),after=ductCoverage(paths);if(before.some((n,i)=>after[i]<n-1))continue;
  }
  if(checked.ok)return {...checked,paths,mode:'creative',target,label,difference:{changed,added:[],meaningful:true},factor,studyReason:factor<1?'Silhouette expression reduced to retain component connections.':''};
 }
 return none();
}

export function createIntegratedPreview(baseline,{trait,requested,profile={},links=[],form,allocateId}){
 const operation=reliefOperation(trait,form);
 if(operation&&!baseline.some(p=>p.lab))return reliefPreview(baseline,{trait,links,form,allocateId},operation);
 const target=componentTarget(trait,requested),ids=componentOutlineIds(baseline,target);
 const label={body:'Fuselage contour',wing:'Existing wing outline',tail:'Existing tail outline',shell:'Existing enclosure outline',fin:'Dorsal stabiliser experiment',research:'Research opportunity'}[target];
 const finId=target==='fin'&&form==='swept'?(allocateId?allocateId():Math.max(0,...baseline.map(p=>Number.isSafeInteger(p.id)?p.id:0))+1):null;
 function at(strength){
  if(['body','wing','tail','shell'].includes(target)&&!baseline.some(p=>p.lab))return referenceContourPreview(baseline,{target,profile,links,form,strength});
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
