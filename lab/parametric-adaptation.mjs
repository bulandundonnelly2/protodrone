// Reuse the original demonstration geometry for the multirotor family.
// A visual concept and controlled comparison, not a validated flight design.
import {aircraft,parameters} from './geometry.mjs';
import {defaults} from './engineering.mjs';
import {groupLabParts} from './component-paths.mjs';
import {analyse,sampleOutline} from './design-checks.mjs';
import {inspectConcept} from './physical-plausibility.mjs';
import {canApply} from './functional-adaptation.mjs';
const clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
export function adaptationFamily(q){
 const name=String(q?.source||'').toLowerCase(),r=q?.relevance||{},feature=[q?.feature,r.mechanism,r.application].join(' ').toLowerCase();
 if(/dragonfly/.test(name)&&r.mode==='internal'&&/vein|lattice|rib|cell/.test(feature))return 'dragonfly';
 if(/owl/.test(name)&&r.mode==='acoustic'&&/edge|serrat|feather/.test(feature))return 'owl';
 if(/kingfisher/.test(name)&&r.mode==='fuselage')return 'kingfisher';
 if(/honeycomb|bee comb/.test(name)&&r.mode==='internal'&&/perforated|open cellular|cellular cover/.test(feature))return 'honeycomb';
 if(/shark/.test(name)&&r.mode==='fuselage'&&/taper|fusiform|streamlin|spindle/.test(feature))return 'shark';
 return '';
}
// Generation availability is separate from biological compatibility.
export function hasReleasedModel(trait,form){
 return form==='multirotor'&&!!adaptationFamily(trait)&&trait?.relevance?.classification!=='unsuitable';
}
export function generationMode(trait,form){
 if(form!=='multirotor'||!canApply(trait,form))return 'unavailable';
 return hasReleasedModel(trait,form)?'geometry':'study';
}
export function recoveryOpportunity(list,subject){
 return list.findIndex(q=>generationMode({...q,source:subject},'multirotor')==='geometry');
}
// A single actionable generation route. Recommendations for unreleased
// aircraft are research information, never a dead-end modelling selection.
export function generationPlan(trait,form,list,subject){
 const mode=generationMode(trait,form);
 if(mode!=='unavailable')return {action:'generate',mode,form,label:mode==='study'?'Generate baseline study':'Generate editable sketch'};
 const local=generationMode(trait,'multirotor');
 if(local!=='unavailable')return {action:'switch',mode:local,form:'multirotor',label:local==='study'?'Generate Multi-rotor baseline study':'Generate Multi-rotor model'};
 const index=recoveryOpportunity(list,subject);
 if(index>=0)return {action:'alternative',mode:'geometry',form:'multirotor',index,label:'Model '+(list[index].feature||list[index].quality)+' · Multi-rotor'};
 if(!trait)return {action:'none',label:'Choose an opportunity'};
 return {action:'none',label:'Research only · no compatible model'};
}
const familyLabels={dragonfly:'Lattice arms',owl:'Leading-edge study',kingfisher:'Tapered fairing',honeycomb:'Cellular cover',shark:'Fuselage contour'};
export function parameterLabel(q){return familyLabels[adaptationFamily(q)]||'Component variation'}
function valueFor(family,t){
 if(!t)return 0;
 const p=parameters[family];if(!p)return t;
 return clamp(Math.round((p.min+(p.max-p.min)*t)/p.step)*p.step,p.min,p.max);
}
function pathKey(p,counts){
 const k=[p.lab.kind,p.lab.part||'',p.lab.assembly||''].join('|'),i=counts.get(k)||0;
 counts.set(k,i+1);return k+'|'+i;
}
export function inspectGenerated(paths,form){
 if(form!=='multirotor'||!paths.some(p=>p.lab&&p.generatedConfiguration==='multirotor'))return inspectConcept(paths,form);
 const errors=[],lab=paths.filter(p=>p.lab);
 const kinds=k=>lab.filter(p=>p.lab.kind===k).length;
 if(kinds('hull')!==1||kinds('arm')!==4||kinds('shaft')!==4||kinds('sweep')!==4||kinds('blade')!==8||kinds('deck')!==1)errors.push('The parametric aircraft is missing a baseline component.');
 const r=analyse({paths:lab,samples:lab.map(sampleOutline)},{masses:{}});
 const labels={gap:'Lift envelopes overlap.',links:'A component outline is disconnected.',cuts:'An opening is outside or intersects its parent.'};
 for(const w of r.warnings)if(labels[w.key])errors.push(labels[w.key]);
 if(paths.length!==lab.length)errors.push('Additional non-template curves need a separate engineering review.');
 return {ok:!errors.length,errors:[...new Set(errors)],warnings:['Concept geometry only; loads, mass, aerodynamic performance and flight stability are unverified.']};
}
export function createParametricPreview(trait,id){
 const family=adaptationFamily(trait),key=trait.key,ids=new Map();
 // Stable path identities across slider positions and matched baseline.
 function generate(values){
  const seen=new Map();
  const a=aircraft(defaults,values).map(p=>{
   const k=pathKey(p,seen);if(!ids.has(k))ids.set(k,id());
   return {...p,id:ids.get(k),generatedConfiguration:'multirotor'};
  });
  return groupLabParts(a);
 }
 const baseline=generate(family==='owl'?{owl:1e-10}:{});
 // Dense sampling at zero preserves a pointwise baseline for the owl comparison.
 if(family==='owl')for(const p of baseline)if(p.lab.trait==='owl')p.lab.trait=null;
 function at(strength){
  const t=clamp(Number(strength)/100||0,0,1),value=valueFor(family,t);
  let a=generate(family==='owl'?{owl:value||1e-10}:family&&family!=='shark'&&value?{[family]:value}:{});
  if(family==='owl'&&!value)for(const p of a)if(p.lab.trait==='owl')p.lab.trait=null;
  // For a shark, reshape the existing hull's end stations only; the central
  // arm attachments, equipment and propulsion geometry stay unchanged.
  if(family==='shark'&&t)for(const p of a)if(p.lab.kind==='hull'){
   // Borrow the existing Lab fairing outline as a visual study; preserve
   // the central stations and all separate components. No flight claims.
   const fairing=aircraft(defaults,{kingfisher:parameters.kingfisher.value}).find(q=>q.lab.kind==='hull');
   p.pts=p.pts.map((v,i)=>{const j=i===p.pts.length-1?0:Math.min(i,p.pts.length-2-i);
    if(j>=7){const q=fairing.pts[i];return {x:v.x+(q.x-v.x)*t,y:v.y+(q.y-v.y)*t};}
    const amount=j===0?.45:j===1?.30:j===2?.10:0;
    return {...v,x:450+(v.x-450)*(1-amount*t)};
   });
  }
  const original=new Map(baseline.map(p=>[p.id,p]));
  let changed=0;
  a=a.map(p=>{
   const old=original.get(p.id),delta=old&&old.pts.length===p.pts.length?p.pts.map((v,i)=>[v.x-old.pts[i].x,v.y-old.pts[i].y]):null;
   const differs=!!(delta?.some(([x,y])=>Math.hypot(x,y)>1e-5)||!old);
   const parentChanged=!!(t&&p.lab.trait===family);
   if(differs||parentChanged){changed++;return {...p,inspirationKeys:[key].filter(Boolean),provenanceVersion:2,...(delta&&differs?{bioOffset:delta}:{})}}
   return p;
  });
  if(!changed){
   const mode=trait.relevance?.mode,target=mode==='acoustic'?'blade':mode==='internal'?'deck':['attachment','stabiliser'].includes(mode)?null:'hull';
   a=a.map(p=>p.lab.kind===target?{...p,adaptationTargetKeys:[key].filter(Boolean)}:p);
  }
  const checked=inspectGenerated(a,'multirotor');
  return {...checked,paths:a,mode:changed?'geometry':'study',factor:changed?1:0,targetIds:a.filter(p=>p.inspirationKeys?.length||p.adaptationTargetKeys?.length).map(p=>p.id),label:familyLabels[family]||'Component investigation',value,parameter:parameters[family]||null};
 }
 return {baseline,at,family};
}
