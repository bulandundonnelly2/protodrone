import {readMapping} from './reference-map.mjs';
import {inspectConcept} from './physical-plausibility.mjs';
const forms=['multirotor','swept','single','hybrid','enclosed','flapping'];
const all=forms.slice();
const modes=['fuselage','wing','stabiliser','internal','acoustic','attachment','surface','review'];
const componentForms={fuselage:all,wing:['swept','hybrid','flapping'],stabiliser:['swept','hybrid'],surface:all,internal:all,acoustic:['multirotor','swept','single','hybrid','enclosed'],attachment:['multirotor','hybrid','enclosed'],review:[]};
// A known local fuselage study is compatible with the implemented quadcopter
// component model even if the AI suggested a particular long-range mission.
export function sharkFuselageStudy(q,subject=q?.source||''){
 const r=q?.relevance;
 return /\bshark\b/i.test(subject)&&r?.mode==='fuselage'&&r.classification!=='unsuitable'&&
 /taper|fusiform|streamlin|spindle/i.test([q.feature,r.mechanism,r.application].join(' '))&&
 typeof r.mechanism==='string'&&!!r.mechanism.trim()&&typeof r.validation==='string'&&!!r.validation.trim();
}
export function compatibleForms(q){
 const r=q?.relevance;
 if(!r||r.classification==='unsuitable'||!Array.isArray(r.compatible))return [];
 return (componentForms[r.mode]||[]).filter(form=>r.compatible.includes(form)||(form==='multirotor'&&sharkFuselageStudy(q)));
}
const labels={fuselage:'Fuselage geometry',wing:'Wing geometry',stabiliser:'Directional stability surface',surface:'Surface treatment',internal:'Internal structure',acoustic:'Aerodynamic noise treatment',attachment:'Surface attachment system',review:'Engineering investigation'};
const clean=v=>typeof v==='string'?v.trim().slice(0,650):'';
const featureText=q=>[q.quality,q.feature,q.why,q.translation,q.component].filter(Boolean).join(' ').toLowerCase();
// Reviewed starting references. Evidence is precedent for the mechanism, not the new aircraft.
export const bambooSubject=s=>/\b(?:bamboo|bambusa|phyllostachys|dendrocalamus)\b/i.test(String(s||'').replace(/_/g,' '));
const catalogue=[
 {subject:{test:bambooSubject},feature:/hollow|culm|inter[- ]?nod|diaphragm|nodal|segmented (?:stem|stalk)|reinforced nodes/,quality:'Lightweight structure',featureName:'Hollow culm with nodal diaphragms',mode:'internal',classification:'exploratory',mechanism:'A hollow stem places material near the perimeter. Solid nodes divide the hollow spans.',application:'Compare hollow box arms with internal diaphragms and raised collars at the nodes.',benefit:'Explore lower arm mass while retaining bending stiffness.',compatible:['multirotor'],tradeoffs:'Thin skins can buckle. Local reinforcement adds mass.',evidence:'Structural analogy. The photograph alone cannot establish wall thickness or joint strength.',sourceTitle:'Hollow jointed members under bending',sourceUrl:'https://www.sciencedirect.com/science/article/pii/S0141029624009015',validation:'Compare mass, tip deflection and vibration against a solid arm at equal span and load.',operation:'tube'},

 {subject:/dragonfly/i,feature:/vein|lattice|rib|wing|cell|structur/,quality:'Lightweight structure',featureName:'Wing vein network',mode:'internal',classification:'strong',mechanism:'Long veins and cross-veins form a cellular network; their joints affect deformation.',application:'Investigate lattice arms with diagonal braces, preserving their outer footprint.',benefit:'Potential material saving subject to stiffness and vibration checks.',compatible:['multirotor'],tradeoffs:'Openings can concentrate stress; rigid braces do not reproduce flexible wing joints.',evidence:'Existing Lab research precedent for wing deformation; not aircraft strength validation.',sourceTitle:'Dragonfly vein joints and wing deformation',sourceUrl:'https://doi.org/10.1098/rsos.150610',validation:'Compare solid and cellular arm samples under equivalent loads and supports.'},
 {subject:/kingfisher/i,feature:/beak|streamlin|taper|nose|fuselage/,quality:'Aerodynamics',featureName:'Tapered beak profile',mode:'fuselage',classification:'exploratory',mechanism:'Gradual change in cross-section during entry into water; an analogy for pressure transitions.',application:'Explore a gradual nose contour on the fuselage only.',benefit:'Investigate drag or pressure behaviour relative to a conventional body.',compatible:all,tradeoffs:'Water entry and train tunnel flow are not the same as drone flight; packaging and drag may conflict.',evidence:'Documented Shinkansen design precedent, not drone flight evidence.',sourceTitle:'Eiji Nakatsu interview · Japan for Sustainability',sourceUrl:'https://www.japanfs.org/en/news/archives/news_id027795.html',validation:'Compare baseline and adapted body under equivalent aerodynamic and packaging conditions.'},
 {subject:/owl|barn owl/i,feature:/feather|serrat|noise|fring|velvet|acoustic/,quality:'Noise reduction',featureName:'Feather-edge acoustic treatment',mode:'acoustic',classification:'strong',mechanism:'Feather-edge structures and surface texture alter aerodynamic noise generation.',application:'Investigate a local airfoil or rotor acoustic treatment; do not change the entire aircraft.',benefit:'Potential reduction of aerodynamic noise in some operating conditions.',compatible:['multirotor','swept','single','hybrid','enclosed'],tradeoffs:'Acoustic effects depend on flow regime and may change aerodynamic forces or power demand.',evidence:'Published aeroacoustic review; performance is configuration-dependent.',sourceTitle:'Aeroacoustics in owl flight: biomechanisms and biomimetics',sourceUrl:'https://pubmed.ncbi.nlm.nih.gov/40480253/',validation:'Compare noise spectra and aerodynamic performance at equivalent operating conditions.'},
 {subject:/gecko/i,feature:/toe|foot|feet|adhes|attach|perch|setae/,quality:'Surface attachment',featureName:'Directional dry adhesion',mode:'attachment',classification:'strong',mechanism:'Microscopic setae enable dry directional adhesion through intermolecular interactions.',application:'Investigate a dedicated contact or perching interface; keep the flight architecture unchanged.',benefit:'Potential surface attachment for supported operations.',compatible:['multirotor','hybrid','enclosed'],tradeoffs:'Surface roughness, contamination, added mass, release and contact control matter.',evidence:'Research precedent in aerial perching on smooth surfaces; not validation of this design.',sourceTitle:'Stanford Biomimetics Lab · Dynamic rotorcraft perching',sourceUrl:'https://bdml.stanford.edu/Main/DynamicRotorcraftPerchingMechanisms',validation:'Test contact, release, repeatability and surface suitability under controlled conditions.'},
 {subject:/honeycomb|bee comb/i,feature:/cell|hexagon|lattice|structure|lightweight|core/,quality:'Lightweight structure',featureName:'Cellular sandwich core',mode:'internal',classification:'strong',mechanism:'Adjacent cells share walls, creating a repeating network with less material than independent enclosed cells.',application:'Investigate an open cellular cover with shared walls, preserving the external panel footprint. This is not a sandwich core.',benefit:'Potential material saving for a specified load case.',compatible:['multirotor'],tradeoffs:'Openings may admit debris, weaken the cover or affect fasteners. A sandwich would need separate skins and core.',evidence:'Existing Lab study of shared walls; no aircraft strength validation.',sourceTitle:'How bees position new comb cells',sourceUrl:'https://doi.org/10.1007/s00359-023-01632-y',validation:'Compare solid and cellular cover samples under equivalent supports and loads.'}
];
export function assessTrait(q,subject){
 const known=catalogue.find(c=>c.subject.test(subject)&&c.feature.test(featureText(q)));
 if(known&&q.relevance?.classification!=='unsuitable'&&!q.relevance?.operation){const {subject:_,feature:__,featureName,quality,...r}=known;return {...q,relevance:{...r,component:labels[r.mode],alternative:'Consider another mechanism if this component is not relevant to the mission.'}};}
 const raw=q.relevance||{},mode=modes.includes(raw.mode)?raw.mode:'review';
 const compatible=Array.isArray(raw.compatible)?[...new Set(raw.compatible.filter(v=>(componentForms[mode]||[]).includes(v)))]:[];
 const preferred=(Array.isArray(raw.preferred)?raw.preferred:compatible).filter(form=>compatible.includes(form));const localShark=sharkFuselageStudy(q,subject);if(localShark&&!compatible.includes('multirotor'))compatible.push('multirotor');
 const mechanism=clean(raw.mechanism),application=clean(raw.application),validation=clean(raw.validation);
 const usable=raw.classification!=='unsuitable'&&mode!=='review'&&mechanism&&application&&validation&&compatible.length;
 return {...q,relevance:{...readMapping(raw),classification:usable?'exploratory':'unsuitable',mode:usable?mode:'review',component:labels[usable?mode:'review'],mechanism:mechanism||clean(q.why)||'No supported mechanism established.',application:localShark?'Explore a gradual taper of the existing fuselage on a compatible aircraft. On a multi-rotor, investigate this only for forward-flight conditions; hover benefit is not established.':application||'No component adaptation proposed.',benefit:clean(raw.benefit)||'No performance benefit established.',compatible:usable?compatible:[],preferred:usable?preferred:[],tradeoffs:clean(raw.tradeoffs)||'Trade-offs require investigation.',evidence:'AI-suggested hypothesis; no independently checked source attached.',sourceTitle:'',sourceUrl:'',validation:validation||'Identify a mechanism and supporting research before applying.',alternative:clean(raw.alternative)||'Explore a different characteristic or natural reference.'}};
}
export function assessTraits(list,subject){
 const out=list.filter(q=>!q.discovery).map(q=>assessTrait(q,subject));
 for(const c of catalogue){
  if(!c.subject.test(subject)||out.some(q=>q.relevance.sourceUrl===c.sourceUrl||c.operation&&q.relevance.operation===c.operation&&q.relevance.classification!=='unsuitable'))continue;
  out.unshift(assessTrait({quality:c.quality,feature:c.featureName,why:c.mechanism,translation:c.application,caveat:'Mechanism from literature; it may not be visible in the study image.',traceLabel:'',traceRule:''},subject));
 }
 // Keep the well-defined contour research option discoverable even when
 // image analysis proposes only internal or microscopic mechanisms.
 if(/\bshark\b/i.test(subject)&&!out.some(q=>q.relevance.mode==='fuselage'&&q.relevance.classification!=='unsuitable')&&!list.some(q=>q.relevance?.classification==='unsuitable'&&/fusiform|taper|streamlin/i.test(q.feature||''))){
  out.unshift(assessTrait({quality:'Aerodynamics',feature:'Streamlined fusiform body contour',why:'Shark body shape is a biological reference for gradual contour transitions in water, not proof of aircraft performance.',translation:'Investigate the external body contour only.',caveat:'A water-to-air analogy; image and proposed geometry do not establish a benefit.',relevance:{classification:'exploratory',mode:'fuselage',mechanism:'Fusiform body with gradual taper',application:'Compare a body contour concept with the neutral enclosure',compatible:['swept','hybrid','multirotor'],benefit:'Investigate forward-flight drag; no benefit established.',tradeoffs:'Packaging, mass and fluid regimes differ.',validation:'Compare the baseline and adapted enclosure through appropriate engineering review.',alternative:'Keep the neutral enclosure if no benefit can be established.'}},subject));
 }
 return [...out.slice(0,6),...list.filter(q=>q.discovery).slice(0,4).map(q=>assessTrait(q,subject))];
}
export function canApply(q,form){return compatibleForms(q).includes(form)}
export function preferredForm(q,fallback){const allowed=compatibleForms(q);return allowed.includes(fallback)?fallback:allowed[0]||fallback}
export function recommendOpportunityForm(q,fallback,objective=''){
 const allowed=compatibleForms(q);if(!allowed.length)return fallback;
 if(objective&&allowed.includes(fallback))return fallback;
 const rank=(q.relevance.preferred||q.relevance.compatible||[]).filter(form=>allowed.includes(form));
 if(sharkFuselageStudy(q)&&allowed.includes('swept'))return 'swept';
 return rank[0]||preferredForm(q,fallback);
}
export function opportunityCoverage(list,form){return list.filter(q=>canApply(q,form)).length}
export function opportunityModelStatus(q,form,hasParametric=false){
 if(!canApply(q,form))return 'Incompatible';
 if(form==='multirotor'&&hasParametric)return 'Parametric component model';
 if(form!=='multirotor'&&['fuselage','wing'].includes(q.relevance.mode))return 'Concept geometry · earlier template';
 return 'Research study · mechanism not modelled';
}
export const isGeometry=q=>['fuselage','wing'].includes(q?.relevance?.mode);
const copy=p=>({...p,pts:p.pts.map(q=>({...q}))});
const limit=(x,a,b)=>Math.max(a,Math.min(b,x));
// Modify only existing control points in the selected component. Endpoints,
// rotor geometry, unrelated components and part IDs remain unchanged.
export function adaptComponent(base,trait,form,strength,variant={}){
 const mode=trait?.relevance?.mode,key=trait?.key;
 if(!canApply(trait,form))return {ok:false,paths:base.map(copy),errors:['Adaptation is incompatible with this configuration.'],factor:0,mode:'blocked'};
 const role=mode==='fuselage'?'body':mode==='wing'?'shell':mode==='internal'?(base.some(p=>p.surfaceRole==='frame')?'frame':'shell'):mode==='acoustic'?(form==='swept'?'shell':'blade'):'body';
 const actualRole=base.some(p=>p.surfaceRole===role)?role:'body';
 const targetIds=mode==='attachment'||mode==='stabiliser'?[]:base.filter(p=>mode==='surface'?['body','shell'].includes(p.surfaceRole):p.surfaceRole===actualRole).map(p=>p.id);
 if(!isGeometry(trait)){
  const r=inspectConcept(base,form);
  return {...r,paths:base.map(p=>targetIds.includes(p.id)?{...copy(p),adaptationTargetKeys:[key]}:copy(p)),mode:'study',factor:0,targetIds};
 }
 if(mode==='wing'&&!['swept','hybrid','flapping'].includes(form))return {ok:false,paths:base.map(copy),errors:['This configuration has no compatible wing component.'],factor:0,mode:'blocked'};
 const amount=limit(strength/100,0,1),spread=limit(Number(variant.spread)||0,-1,1),sweep=limit(Number(variant.sweep)||0,-1,1),body=limit(Number(variant.body)||0,-1,1);
 for(const factor of [1,.85,.7,.55,.4,.25,.1,0]){
  const t=amount*factor;
  const paths=base.map(p=>{
   const out=copy(p);if(p.surfaceRole!==role||p.kind!=='bezier'||p.pts.length!==4||!t)return out;
   // Avoid modifying the wing-root closing curve or small tail surfaces.
   if(mode==='wing'&&(p.surfaceOrder===2||Math.max(...p.pts.map(q=>Math.abs(q.x-450)))<170))return out;
   for(const k of [1,2]){
    const q=out.pts[k],dx=q.x-450,dy=q.y-350;
    if(mode==='fuselage'){const front=limit((350-q.y)/160,0,1),rear=limit((q.y-350)/160,0,1);q.x=450+dx*(1-t*(.30+.08*body)*front-t*.13*rear);q.y=limit(q.y+t*(dy<0?-15*front:7*rear),15,685)}
    else{const outer=limit(Math.abs(dx)/300,0,1);q.x=limit(q.x+Math.sign(dx)*t*(18+15*spread)*outer,15,885);q.y=limit(q.y+t*(p.surfaceOrder===0?-28:18)*outer+t*sweep*16*outer,15,685)}
   }
   if(out.pts.some((q,i)=>Math.hypot(q.x-p.pts[i].x,q.y-p.pts[i].y)>.1)){out.inspirationKeys=[...new Set([...(p.inspirationKeys||[]),key].filter(Boolean))];out.provenanceVersion=2;}
   return out;
  });
  const r=inspectConcept(paths,form);
  if(r.ok){const changed=paths.filter(p=>p.inspirationKeys?.includes(key)).map(p=>p.id);
   return {...r,paths,mode:changed.length?'geometry':'study',factor:changed.length?factor:0,targetIds:changed.length?changed:targetIds};
  }
 }
 return {ok:false,paths:base.map(copy),errors:['No compatible component geometry passed the checks.'],factor:0,mode:'blocked'};
}

// A coil is observable. Phase changes, actuation and damping cannot be
// inferred from its appearance. Offer only a static flexure analogy.
export function springStudy(subject,observations){
 const spring=observations.find(text=>typeof text==='string'&&
  /\b(?:coil(?:s|ed|ing)?|helical|helix|spring[- ]shaped)\b/i.test(text)&&
  !/\b(?:no|without|absent|unclear|not)\b/i.test(text));
 if(!spring||!/(?:shape[- ]memory|nitinol|\bspring\b|coiled wire)/i.test(subject+' '+spring))return;
 return {quality:'Environmental resilience',feature:'Coiled spring profile',why:'Curved wire provides a longer path for elastic deformation.',
  translation:'Bow the paired landing struts and widen their stance.',relevance:{
   operation:'impact',mode:'attachment',classification:'exploratory',compatible:['multirotor'],
   mechanism:'A curved member can flex under load. This static analogy does not simulate heat-driven shape recovery.',
   application:'Bow the paired landing struts and widen their stance. Only the support geometry is modelled.',
   benefit:'A longer deflection path could reduce peak landing loads.',
   tradeoffs:'Extra travel could reduce ground clearance or increase rebound.',
   validation:'Compare peak acceleration and clearance against straight supports at equal mass and drop height.'}};
}
