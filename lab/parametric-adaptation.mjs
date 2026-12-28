// Reuse the original demonstration geometry for the multirotor family.
// A visual concept and controlled comparison, not a validated flight design.
import {aircraft,parameters} from './geometry.mjs';
import {defaults} from './engineering.mjs';
import {groupLabParts} from './component-paths.mjs';
import {analyse,sampleOutline} from './design-checks.mjs';
import {deckSupports,motorDiscs} from './wedge-study.mjs';
import {supportedSpatial,inspectConcept} from './physical-plausibility.mjs';
import {canApply} from './functional-adaptation.mjs';
const clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
export function adaptationFamily(q){
 const name=String(q?.source||'').toLowerCase(),r=q?.relevance||{},feature=[q?.feature,r.mechanism,r.application].join(' ').toLowerCase();
 if(/dragonfly/.test(name)&&r.mode==='internal'&&/vein|lattice|rib|cell/.test(feature))return 'dragonfly';
 if(/owl/.test(name)&&r.mode==='acoustic'&&/edge|serrat|feather/.test(feature))return 'owl';
 if(r.mode==='acoustic'&&/serrat|comb.like leading edge|leading.edge teeth/.test(feature))return 'owl';
 if(r.mode==='fuselage'&&/teardrop|torso|body profile|body contour/.test(String(q?.feature||'').toLowerCase())&&/kingfisher/.test(name))return 'teardrop';
 if(/kingfisher/.test(name)&&r.mode==='fuselage')return 'kingfisher';
 if(/honeycomb|bee comb/.test(name)&&r.mode==='internal'&&/perforated|open cellular|cellular cover/.test(feature))return 'honeycomb';
 if(r.mode==='fuselage'&&((/shark/.test(name)&&/taper|fusiform|streamlin|spindle/.test(feature))||(/fusiform|spindle/.test(feature)&&r.mechanism&&r.validation)))return 'shark';
 const plan=q?.designPlan;
 // An explicitly open, interconnected static skeletal framework is a supported
 // topology analogue in the multirotor frame. Recognise it before asking the
 // planner for a configuration, so auto cannot select an unmodelled solid cage.
 const observed=[q?.feature,r.mechanism].join(' ').toLowerCase();
 if(r.mode==='internal'&&r.classification!=='unsuitable'&&/open|interconnect|porous|reticulat|geodesic|fenestrat|perforat|cellular truss/.test(observed)&&/framework|lattice|skelet|network|truss|vein|cells?/.test(observed)&&!/phyllotaxis|spiral|overlapping scales|hygromorph|humidity|responsive opening|active|articulat|muscular/.test(observed)&&(!plan||plan.operation!=='cellular'))return 'dragonfly';
 // Shared modelling operations, selected by mechanism rather than subject name.
 if(r.classification!=='unsuitable'&&plan){
  if(r.mode==='internal'&&plan.target==='frame'&&plan.operation==='lattice'&&/open|interconnect|branch|truss|vein|network/.test(feature)&&/vein|lattice|rib|cell|branch|truss|network/.test(feature)&&!/phyllotaxis|spiral|overlapping scales|hygromorph|humidity|responsive opening/.test(feature))return 'dragonfly';
  if(r.mode==='internal'&&plan.target==='frame'&&plan.operation==='contour'&&/taper|slender|curv|arched|graded|cross.section|bone|stem|limb|load distribut/.test(feature)&&!/articulat|active|muscular|spring|inerti/.test(feature))return 'frameContour';
  if(r.mode==='internal'&&plan.target==='panel'&&plan.operation==='cellular')return 'honeycomb';
  if(r.mode==='acoustic'&&plan.target==='blade'&&plan.operation==='serrated'&&/serrat|comb.like|edge teeth/.test(feature))return 'owl';
  if(r.mode==='fuselage'&&plan.target==='body'&&plan.operation==='contour')return 'profileContour';
 }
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
 if(!trait)return {action:'none',label:'Choose an opportunity'};
 const mode=generationMode(trait,form),local=generationMode(trait,'multirotor');
 if(mode==='geometry')return {action:'generate',mode,form,label:'Generate editable sketch'};
 if(local==='geometry')return {action:'switch',mode:local,form:'multirotor',label:'Generate Multi-rotor model'};
 const index=recoveryOpportunity(list,subject);
 if(index>=0)return {action:'alternative',mode:'geometry',form:'multirotor',index,label:'Model '+(list[index].feature||list[index].quality)+' · Multi-rotor'};
 if(mode==='study')return {action:'generate',mode,form,label:'Generate baseline study · adaptation not modelled'};
 if(local==='study')return {action:'switch',mode:local,form:'multirotor',label:'Generate baseline study · adaptation not modelled'};
 return {action:'none',label:'Research only · no compatible model'};
}
export const interpretationStrengths={Conservative:35,Balanced:65,Exploratory:100};
// Only actual changed curves or openings count. A highlight, tag or link
// alone is not a successful adaptation. These are visual quality checks,
// not physical measurements or performance validation.
export function geometryDifference(baseline,paths,family){
 const old=new Map(baseline.map(p=>[p.id,p])),fresh=new Map(paths.map(p=>[p.id,p]));
 const allowed={dragonfly:['arm','opening'],owl:['blade'],kingfisher:['hull','optic'],honeycomb:['deck','opening'],shark:['hull'],teardrop:['hull'],profileContour:['hull'],frameContour:['arm']}[family]||[];
 const changed=[],added=[],unexpected=[];let maxShift=0;
 for(const p of paths){
  const before=old.get(p.id),kind=p.lab?.kind;
  if(!before){added.push(p.id);if(!allowed.includes(kind))unexpected.push(p.id);continue}
  const delta=before.pts.length===p.pts.length?Math.max(0,...p.pts.map((q,i)=>Math.hypot(q.x-before.pts[i].x,q.y-before.pts[i].y))):Infinity;
  if(delta>1e-5){changed.push(p.id);maxShift=Math.max(maxShift,delta);if(!allowed.includes(kind))unexpected.push(p.id);}
 }
 for(const p of baseline)if(!fresh.has(p.id)&&!allowed.includes(p.lab?.kind))unexpected.push(p.id);
 return {changed,added,unexpected,maxShift,meaningful:!!family&&!unexpected.length&&(added.length>0||maxShift>=2)};
}
const familyLabels={dragonfly:'Lattice arms',owl:'Leading-edge study',kingfisher:'Tapered fairing',honeycomb:'Cellular cover',shark:'Fuselage contour',teardrop:'Teardrop body curvature',profileContour:'Reference-led body contour',frameContour:'Reference-led arm contour'};
export function parameterLabel(q){return adaptationFamily(q)==='shark'?'Fuselage taper and length':familyLabels[adaptationFamily(q)]||'Component variation'}
function valueFor(family,t){
 if(!t)return 0;
 const p=parameters[family];if(!p)return t;
 return clamp(Math.round((p.min+(p.max-p.min)*t)/p.step)*p.step,p.min,p.max);
}
function pathKey(p,counts){
 const k=[p.lab.kind,p.lab.part||'',p.lab.assembly||''].join('|'),i=counts.get(k)||0;
 counts.set(k,i+1);return k+'|'+i;
}
import {quadChecks} from './quad-checks.mjs';
import {constraints} from './constraints.mjs';
import {inspectFixedWing} from './fixed-wing.mjs';
export function inspectGenerated(paths,form,input){
 if(form==='swept'&&paths.some(p=>p.fixedWingRole)){
  const result=inspectFixedWing(paths,input),checks=constraints(paths,form,input);
  checks.fixedWing=result.metrics;checks.failures.push(...result.failures);
  const errors=[...new Set([...result.errors,...checks.failures.map(f=>f.reason)])];
  return {...result,checks,errors,ok:!errors.length};
 }
 const base=geometryChecks(paths,form),checks=constraints(paths,form,input);
 if(base.partFailures)checks.failures.push(...base.partFailures);
 if(base.cuts)quadChecks(paths,base.cuts,checks,input);
 const errors=[...new Set([...base.errors,...checks.failures.map(f=>f.reason)])];
 return {...base,checks,errors,ok:errors.length===0};
}
function geometryChecks(paths,form){
 if(form!=='multirotor'||!paths.some(p=>p.lab&&p.generatedConfiguration==='multirotor'))return inspectConcept(paths,form);
 const errors=[],lab=paths.filter(p=>p.lab);
 const kinds=k=>lab.filter(p=>p.lab.kind===k).length;
 if(kinds('hull')!==1||kinds('arm')!==4||kinds('shaft')!==4||kinds('sweep')!==4||kinds('blade')!==8||kinds('deck')!==1)errors.push('The parametric aircraft is missing a baseline component.');
 const r=analyse({paths:lab,samples:lab.map(sampleOutline)},{masses:{}});
 const labels={gap:'Lift envelopes overlap.',links:'A component outline is disconnected.',cuts:'An opening is outside or intersects its parent.'};
 for(const w of r.warnings)if(labels[w.key])errors.push(labels[w.key]);
 if(paths.length!==lab.length){
  const hosts=deckSupports(lab),discs=motorDiscs(lab);
  if(paths.some(p=>!p.lab&&(p.spatial?.profile!=='wedge'||!supportedSpatial(p,hosts,discs))))errors.push('Additional non-template curves need a separate engineering review.');
 }
 const partFailures=r.warnings.filter(w=>labels[w.key]).map(w=>({reason:labels[w.key],ids:w.ids}));
 return {partFailures,cuts:r.cuts,ok:!errors.length,errors:[...new Set(errors)],warnings:['Concept geometry only; loads, mass, aerodynamic performance and flight stability are unverified.']};
}
export function createParametricPreview(trait,id,profile={}){
 return parametricStudy(trait,id,profile,adaptationFamily(trait));
}
// Visual-only studies share the same motor stations and editable baseline as
// functional studies. They do not change the mechanism compatibility rules.
export function structuralPreview(style,id){
 const family={venation:'dragonfly',comb:'honeycomb',bill:'kingfisher',whorl:''}[style.cue];
 return parametricStudy({key:style.key,feature:style.label},id,{},family);
}
function parametricStudy(trait,id,profile,family){
 const key=trait.key,ids=new Map();
 const networkCells=['dragonfly','honeycomb'].includes(family)&&/irregular|polygonal|polygon.cell|spherical lattice|reticulat|radiating|radial network|geodesic|porous skeletal|porous framework|fenestrat|perforated lattice|concentric.{0,45}lattice/i.test([trait.feature,trait.relevance?.mechanism].join(' '));
 // Stable path identities across slider positions and matched baseline.
 function generate(values){
  const seen=new Map();
  const a=aircraft(defaults,values).map(p=>{
   const k=pathKey(p,seen);if(!ids.has(k))ids.set(k,id());
   return {...p,id:ids.get(k),generatedConfiguration:'multirotor'};
  });
  return groupLabParts(a);
 }
 function armStations(list){if(family==='frameContour')for(const p of list)if(p.lab.kind==='arm'&&p.pts.length===7){const v=p.pts,m=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});p.pts=[v[0],m(v[0],v[1]),v[1],v[2],v[3],v[4],m(v[4],v[5]),v[5],v[6]];}return list;}
 const baseline=armStations(generate(family==='owl'?{owl:1e-10}:{}));
 // Dense sampling at zero preserves a pointwise baseline for the owl comparison.
 if(family==='owl')for(const p of baseline)if(p.lab.trait==='owl')p.lab.trait=null;
 function at(strength){
  const t=clamp(Number(strength)/100||0,0,1),value=valueFor(family,t);
  let a=generate(family==='owl'?{owl:value||1e-10}:family&&!['shark','teardrop','profileContour','frameContour'].includes(family)&&value?{[family]:value,networkCells}:{});
  if(family==='owl'&&!value)for(const p of a)if(p.lab.trait==='owl')p.lab.trait=null;
  // For a shark, reshape the existing hull's end stations only; the central
  // arm attachments, equipment and propulsion geometry stay unchanged.
  if(family==='shark'&&t)for(const p of a)if(p.lab.kind==='hull'){
   // Symmetric station pairs; keep the central equipment and arm-root stations fixed.
   const stations=[[5,162],[24,135],[43,91],[52,48],[53,9],[52,-33],[48,-52],[40,-94],[24,-145],[6,-188]];
   p.pts=p.pts.map((v,i)=>{const j=i===20?0:Math.min(i,19-i),side=i<10||i===20?1:-1;
    const [x,y]=stations[j],edge=j<3?(3-j)/3:j>6?(j-6)/3:0,front=j>6;const width=clamp(Number(front?profile.frontWidth:profile.rearWidth)||0,-1,1),elongation=clamp(Number(profile.elongation)||0,-1,1),fullness=clamp(Number(profile.fullness)||0,-1,1),nose=clamp(Number(profile.nosePoint)||0,-1,1);const w=Math.max(4,x*(1+edge*(.35*width+.18*fullness-(front?.22*nose:0))));const l=y+Math.sign(y)*edge*elongation*25;return {x:v.x+(450+side*w-v.x)*t,y:v.y+(350-l-v.y)*t};});
  }
  if(family==='teardrop'&&t)for(const p of a)if(p.lab.kind==='hull'){
   // Rear contour only; the nose and central attachment stations stay fixed.
   p.pts=p.pts.map((v,i)=>{const j=i===20?0:Math.min(i,19-i);const scale=[.55,.78,.92][j];if(scale===undefined)return v;return {x:450+(v.x-450)*(1-(1-scale)*t),y:v.y-t*[18,10,3][j]};});
  }
  a=armStations(a);
  // Visual contour study: keep both attachment ends, motor positions and lift envelopes unchanged.
  if(family==='frameContour'&&t)for(const p of a)if(p.lab.kind==='arm'&&p.pts.length===9){
   const b=k=>clamp(Number(profile[k])||0,-1,1),v=p.pts,root={x:(v[0].x+v[7].x)/2,y:(v[0].y+v[7].y)/2},tip={x:(v[3].x+v[4].x)/2,y:(v[3].y+v[4].y)/2};
   const dx=tip.x-root.x,dy=tip.y-root.y,L=Math.hypot(dx,dy)||1,nx=-dy/L,ny=dx/L;
   const bend=b('edgeSweep')*5*t, width=(b('fullness')*.65+b('rearWidth')*.35)*6*t;
   // Insert paired mid-span stations only. Existing six vertices remain intact.
   const mid=(q,side)=>({x:q.x+nx*(bend+side*width),y:q.y+ny*(bend+side*width)});
   const side=Math.sign((v[0].x-root.x)*nx+(v[0].y-root.y)*ny)||1;
   if(Math.abs(bend)+Math.abs(width)>1)p.pts=v.map((q,i)=>i===1?mid(q,side):i===6?mid(q,-side):q);
  }
  if(family==='profileContour'&&t)for(const p of a)if(p.lab.kind==='hull'){
   // Modify only the end stations; retain central equipment and arm-root stations.
   const b=k=>clamp(Number(profile[k])||0,-1,1);
   p.pts=p.pts.map((v,i)=>{const j=i===20?0:Math.min(i,19-i),end=j<3?(3-j)/3:j>6?(j-6)/3:0,front=j>6;if(!end)return v;
    const w=b(front?'frontWidth':'rearWidth')*.30+b('fullness')*.15-(front?b('nosePoint')*.16:0);
    return {x:450+(v.x-450)*(1+t*end*w),y:v.y+(front?1:-1)*t*end*(b('elongation')*24+(front?b('nosePoint')*7:0))};});
  }
  const original=new Map(baseline.map(p=>[p.id,p]));
  let changed=0;
  a=a.map(p=>{
   const old=original.get(p.id),delta=old&&old.pts.length===p.pts.length?p.pts.map((v,i)=>[v.x-old.pts[i].x,v.y-old.pts[i].y]):null;
   const differs=!!(delta?.some(([x,y])=>Math.hypot(x,y)>1e-5)||!old||old.pts.length!==p.pts.length);
   const parentChanged=!!(t&&p.lab.trait===family);
   if(differs||parentChanged){changed++;return {...p,inspirationKeys:[key].filter(Boolean),provenanceVersion:2,...(delta&&differs?{bioOffset:delta}:{})}}
   return p;
  });
  if(!changed){
   const mode=trait.relevance?.mode,target=mode==='acoustic'?'blade':mode==='internal'?'deck':['attachment','stabiliser'].includes(mode)?null:'hull';
   a=a.map(p=>p.lab.kind===target?{...p,adaptationTargetKeys:[key].filter(Boolean)}:p);
  }
  const checked=inspectGenerated(a,'multirotor'),difference=geometryDifference(baseline,a,family);
  const valid=checked.ok&&(!family||t===0||difference.meaningful);
  const errors=[...checked.errors,...(family&&t>0&&!difference.meaningful?['The adaptation did not produce a meaningful local geometry change, or changed an unrelated component.']:[])];
  if(!difference.meaningful)a=a.map(p=>{const q={...p};delete q.inspirationKeys;delete q.bioOffset;return q});
  return {...checked,ok:valid,errors,difference,paths:a,mode:difference.meaningful?'geometry':'study',factor:difference.meaningful?1:0,targetIds:a.filter(p=>p.inspirationKeys?.length||p.adaptationTargetKeys?.length).map(p=>p.id),label:networkCells?(family==='dragonfly'?'Polygonal open-cell arms':'Irregular cellular panel'):familyLabels[family]||'Component investigation',value:family==='shark'?Math.round(t*100):value,parameter:family==='shark'?{label:'Fuselage taper and length',unit:'%'}:parameters[family]||null};
 }
 return {baseline,at,family};
}
