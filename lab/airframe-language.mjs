// Integrated visual form language, deliberately independent of functional claims.
// Modify existing editable outlines only; never move rotor centres or mounting ends.
import {seatTailPod,inspectConcept,sampleConceptPath} from './physical-plausibility.mjs';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const bounded=x=>Number.isFinite(x)?clamp(x,-1,1):0;
const keys=['elongation','width','sweep','depth','bend'];
const families=['arched','slender','rounded','faceted','broad','swept','segmented'];
const names={arched:'Arched, tapered',slender:'Slender, flowing',rounded:'Rounded, compact',faceted:'Angular, faceted',broad:'Broad, flattened',swept:'Sweeping, tapered',segmented:'Waisted, segmented'};
const evidence=v=>[v?.quality,v?.feature,v?.description].filter(Boolean).join(' ').toLowerCase();
export function inferredLanguage(v){
 const e=evidence(v);
 // The visible feature itself must be macro-scale; don't turn spots, a probe,
 // skin or microscopic relief into an entire aircraft architecture.
 if(/macro[- ]?scale.*(faceted|angular|fold)|faceted planar|polygonal planar|folded geometric|creased planar|angular geometry/.test(e))return 'faceted';
 if(/texture|surface finish|rosette|microscopic|riblet|papilla|nodule|pigment|iridescen|spine|needle|probe|suction cup|antenna/.test(e)&&!/torso|body silhouette|body proportions|wing shape|overall form/.test(e))return '';
 if(/arched (thoracic|torso|back|body|profile)|muscular torso|torso proportions|tapering.*abdominal|arched.*taper|arched dorsal/.test(e))return 'arched';
 if(/fusiform|spindle[- ]?shaped|streamlin|tear[- ]?drop|slender (body|torso|profile|form)|elongated (body|torso|profile|form)|tapered (body|torso|profile|form)|tapering (body|torso|profile)/.test(e))return 'slender';
 if(/hemispher|globular|bulbous|domed|spherical|rounded (volume|body|shape|mass|profile)|dome[- ]shaped/.test(e))return 'rounded';
 if(/broad (wing|fin|body|leaf)|paddle[- ]shaped|disc[- ]shaped|elliptical wing|flattened (body|form|profile)|wide (wing|fin|body)/.test(e))return 'broad';
 if(/swept[- ]back|swept wing|crescent[- ]shaped|triangular wing|delta wing|tapered wing|long sweeping/.test(e))return 'swept';
 if(/segmented (body|limb|stem|structure)|repeated waists|tapered.*nodes|jointed.*segments|alternating.*cross.section/.test(e)&&!/active|actuat|inertial/.test(e))return 'segmented';
 return '';
}
function macroEligible(v){
 const e=evidence(v);
 if(/texture|finish|rosette|microscopic|riblet|papilla|nodule|pigment|iridescen|spine|needle|probe|suction cup|antenna|active|inertial|actuat/.test(e)&&!/torso|body silhouette|body proportions|wing shape|overall form/.test(e))return false;
 return /body|torso|wing|fin|limb|profile|outline|silhouette|volume|proportion|taper|curvature|geometry|planform|overall form|cross.section|shell|petal|contour/.test(e);
}
// Read the observed structure, never the subject name or suggested application.
// Each cue has a different section, longitudinal envelope and arm station.
// Values follow the control order in keys, after the family name.
const structures={
 venation:['segmented',-.35,.25,.32,-.3,.5],
 bill:['slender',.65,-.6,.15,-.45,-.6],
 comb:['faceted',-.5,.85,-.45,.45,.4],
 whorl:['rounded',.15,.9,.65,.95,.95]
};
export function structuralCue(v){
 const e=[evidence(v),v?.relevance?.mechanism].join(' ').toLowerCase();
 if(v?.relevance?.classification==='unsuitable'||/printed|pattern only|pigment|colour only|color only|microscopic/.test(e))return '';
 if(/venation|wing vein|vein network|branching vein|vein lattice/.test(e))return 'venation';
 if(/honeycomb|hexagon.*(cell|panel|wall|lattice)|open cellular cover/.test(e))return 'comb';
 if(/beak|\bbill\b|rostrum/.test(e)&&/point|narrow|taper|wedge|elongat|streamlin|long|slender/.test(e))return 'bill';
 if(/whorl|spiral shell|coiled shell|shell.*(spiral|coil|flut|ribbed)|logarithmic spiral/.test(e))return 'whorl';
 return '';
}
export function chooseFormLanguage(proposed,traits,linkMap,lensId){
 const list=traits.map(v=>({v,kind:inferredLanguage(v),eligible:macroEligible(v),key:lensId(v)}));
 const observed=list.filter(x=>structuralCue(x.v));
 if(observed.length){
  const item=observed.find(x=>x.key===linkMap.get(proposed?.linkId))||observed[0];
  const cue=structuralCue(item.v),[family,...defaults]=structures[cue];
  const controls=keys.map((k,i)=>[k,bounded(defaults[i]+(item.key===linkMap.get(proposed?.linkId)?bounded(proposed?.[k])*.4:0))]);
  return {family,cue,key:item.key,label:item.v.quality||item.v.feature,...Object.fromEntries(controls)};
 }
 const requested=list.find(x=>x.key===linkMap.get(proposed?.linkId)&&(x.kind||x.eligible));
 const validPlan=requested&&families.includes(proposed?.family);
 const item=(validPlan?requested:null)||list.find(x=>x.kind)||list.find(x=>x.eligible&&/silhouette|overall form|body proportions|body shape|torso shape|wing shape|wing planform/.test(evidence(x.v)));
 if(!item)return null;
 // Explicit observed shape overrides a contradictory model family, but the
 // model can choose a family for unfamiliar eligible macro geometry.
 const family=item.kind||(validPlan?proposed.family:'arched');
 const ai=validPlan?Object.fromEntries(keys.map(k=>[k,bounded(proposed?.[k])])):{};
 return {family,key:item.key,label:item.v.quality||item.v.feature||names[family],...Object.fromEntries(keys.map(k=>[k,ai[k]||0]))};
}
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const mid=(a,b)=>mix(a,b,.5);
const xy=(x,y)=>({x,y});
const groups=(paths,role)=>{const g=new Map();for(const p of paths)if(p.surfaceRole===role&&p.surfaceGroup){const a=g.get(p.surfaceGroup)||[];a.push(p);g.set(p.surfaceGroup,a);}return [...g.values()].map(a=>a.sort((a,b)=>a.surfaceOrder-b.surfaceOrder));};
export function prepareLanguagePaths(paths){
 // Add paired editable mid-span stations to lab arms on BOTH sides of the
 // baseline comparison. Interpolate earlier offsets as well.
 return paths.map(p=>{
  if(p.lab?.kind!=='arm'||p.pts.length!==7)return p;
  const v=p.pts,pts=[v[0],mid(v[0],v[1]),v[1],v[2],v[3],v[4],mid(v[4],v[5]),v[5],v[6]];
  const d=p.bioOffset;
  return {...p,pts,...(d?.length===7?{bioOffset:[d[0],d[0].map((x,i)=>(x+d[1][i])*.5),d[1],d[2],d[3],d[4],d[4].map((x,i)=>(x+d[5][i])*.5),d[5],d[6]]}:{})};
 });
}
// Wide body shoulders, length, front/rear profiles; these are arbitrary
// concept drawing proportions, not engineering dimensions.
const bodySpec={
 arched:[1.68,.58,.20,.10],slender:[.85,.55,.42,.20],rounded:[1.72,1.52,-.20,-.09],
 faceted:[1.35,.62,.13,.09],broad:[1.92,1.28,-.09,-.03],swept:[1.25,.53,.30,.14],segmented:[1.58,.75,.05,.09]
};
// Explicit distinct wing silhouettes, anchored at both root endpoints.
// Values: span, tip chord station, two leading & two trailing Bézier handles.
const wingSpec={
 arched:[1.08,.74,[.23,-.34],[.75,-.22],[.98,1.14],[.32,1.40]],
 slender:[1.20,.60,[.36,.11],[.78,.32],[.92,.77],[.32,.84]],
 rounded:[.86,.44,[.16,-.48],[1.12,-.37],[1.14,1.36],[.21,1.48]],
 faceted:[.98,1.10,[.25,.06],[.74,.70],[.85,1.18],[.38,1.14]],
 broad:[1.14,.34,[.29,-.39],[1.04,-.30],[1.05,1.25],[.40,1.48]],
 swept:[1.24,1.24,[.34,.08],[.77,.76],[.88,1.44],[.30,1.12]],
 segmented:[1.04,.70,[.27,-.13],[.86,.23],[.94,1.24],[.47,1.04]]
};
const armSpec={arched:[19,15],slender:[-11,-8],rounded:[7,23],faceted:[-18,8],broad:[-3,27],swept:[-23,-5],segmented:[13,10]};
   // Matched half-width and longitudinal stations in the lab's local plan.
   // The bill already has a parameterised tip and camera. Keep them together.
const hullStations={
    venation:[[5,188],[17,143],[32,93],[52,48],[53,9],[52,-33],[48,-52],[40,-76],[29,-96],[12,-103]],
    comb:[[30,111],[59,84],[65,72],[65,48],[65,9],[65,-33],[65,-52],[64,-76],[39,-98],[29,-105]],
    whorl:[[12,129],[44,118],[56,92],[81,48],[86,9],[78,-33],[68,-52],[58,-80],[38,-104],[15,-113]]
   };
function bodyTargets(paths,style,form){
 const [frontW,rearW,frontL,rearL]=bodySpec[style.family],out=new Map();
 const generic=paths.filter(p=>p.surfaceRole==='body'&&p.kind==='bezier'),lab=paths.filter(p=>p.lab?.kind==='hull');
 for(const path of generic){
  const all=generic.flatMap(p=>p.pts),cx=(Math.min(...all.map(q=>q.x))+Math.max(...all.map(q=>q.x)))*.5,front=Math.min(...all.map(q=>q.y)),rear=Math.max(...all.map(q=>q.y));
  const len=rear-front||1;
  const pts=path.pts.map(q=>{
   const u=clamp((q.y-front)/len,0,1),w=clamp(frontW*(1-u)+rearW*u+style.width*.22,.48,2.2);
   // Inboard wing/arm and equipment attachment area must not shrink.
   const attach=(u>=.24&&u<=.73),safe=attach||form==='multirotor'?Math.max(1,w):w;
   // Strong width variation at the shoulders and rear fairing. Preserve central
   // root stations while permitting outward volume.
   const f=u<.5?frontL+style.elongation*.15:rearL+style.elongation*.10;
   const weight=u<.24?(.24-u)/.24:u>.78?(u-.78)/.22:0;
   let y=q.y+(u<.5?-1:1)*len*f*weight;
   // Never pull the aft end ahead of the original pusher-mount zone.
   if(u>.78&&rearL<0)y=Math.max(q.y-17,y);
   return xy(clamp(cx+(q.x-cx)*safe,15,885),clamp(y,15,685));
  });
  out.set(path.id,pts);
 }
 for(const p of lab){
  if(p.pts.length!==21)continue;
  const pts=p.pts.map((q,i)=>{
   const j=i===20?0:Math.min(i,19-i),u=j/9;
   // Fix the equipment/deck and arm-root stations; reshape both end lobes.
   const edge=j<3?(3-j)/3:j>6?(j-6)/3:0;
   const sections=hullStations[style.cue];
   if(sections){
    const [radius,y]=sections[j];
    return xy(450+Math.sign(q.x-450)*radius*(1+style.width*.08),350-y*(1+edge*style.elongation*.09));
   }
   if(style.cue==='bill'&&j>=6&&p.lab.trait==='kingfisher')return q;
   const w=(rearW*(1-u)+frontW*u+style.width*.19);
   return xy(450+(q.x-450)*(1+edge*(w-1)),clamp(q.y+(j<3?-1:1)*edge*(j<3?rearL:frontL)*120+Math.sign(j-4.5)*edge*style.elongation*18,15,685));
  });
  out.set(p.id,pts);
 }
 return out;
}
function wingTargets(paths,style,form){
 const out=new Map();
 if(!['swept','flapping','hybrid'].includes(form))return out;
 const wings=groups(paths,'shell').filter(g=>g.length===3&&g.every(p=>p.kind==='bezier'&&p.pts.length===4)),width=g=>Math.abs(g[0].pts[3].x-g[0].pts[0].x),max=Math.max(0,...wings.map(width));
 const [span,tipY,la,lb,ta,tb]=wingSpec[style.family];
 for(const g of wings.filter(g=>width(g)>=max*.72)){
  const [lead,trail,root]=g,a=lead.pts[0],b=trail.pts[3],tip=lead.pts[3],side=Math.sign(tip.x-a.x)||1;
  const S=clamp(Math.abs(tip.x-a.x)*(span+style.elongation*.13),70,Math.min(405,side>0?885-a.x:a.x-15)),C=b.y-a.y;
  const point=([x,y])=>xy(clamp(a.x+side*S*x,15,885),clamp(a.y+C*(y+style.sweep*.23*x+style.bend*.5*x*(1-x)+style.width*.35*(y-.5)*x),15,685));
  const tipPoint=point([1,tipY]);
  out.set(lead.id,[a,point(la),point(lb),tipPoint]);
  out.set(trail.id,[tipPoint,point(ta),point(tb),b]);
  out.set(root.id,root.pts);
 }
 return out;
}
function armTargets(paths,style){
 const out=new Map(),[bend,wide]=armSpec[style.family],amplitude=bend+style.bend*12,width=wide+style.width*8;
 const normal=(a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy)||1;return {x:-dy/L,y:dx/L};};
 const shifted=(q,n,amount)=>xy(q.x+n.x*amount,q.y+n.y*amount);
 for(const g of groups(paths,'frame')){
  if(g.length!==2||g.some(p=>p.surfaceJoin!=='strip'||p.pts.length<3))continue;
  const [a,b]=g,c0=mid(a.pts[0],b.pts[0]),c1=mid(a.pts.at(-1),b.pts.at(-1)),n=normal(c0,c1);
  const sign=Math.sign((a.pts[0].x-b.pts[0].x)*n.x+(a.pts[0].y-b.pts[0].y)*n.y)||1;
  // Bend left and right arms as mirrored partners.
  const mirror=Math.sign(c1.x-450)||1;
  for(const [p,s] of [[a,sign],[b,-sign]])out.set(p.id,p.pts.map((q,i)=>i===0||i===p.pts.length-1?q:shifted(q,n,amplitude*mirror+s*width*.5)));
 }
 const cuts=new Set(paths.filter(p=>p.lab?.kind==='opening').map(p=>p.lab.part));
 for(const p of paths.filter(p=>p.lab?.kind==='arm'&&p.pts.length===9)){
  const v=p.pts,a=mid(v[0],v[7]),b=mid(v[3],v[4]),n=normal(a,b),side=Math.sign((v[0].x-v[7].x)*n.x+(v[0].y-v[7].y)*n.y)||1,mirror=Math.sign(b.x-450)||1;
  if(cuts.has(p.lab.part)){
   // Stretch the webs and their holes together, anchored at root and motor.
   if(style.cue!=='venation')continue;
   const dx=b.x-a.x,dy=b.y-a.y;
   const warp=q=>{
    const u=clamp(((q.x-a.x)*dx+(q.y-a.y)*dy)/(dx*dx+dy*dy),0,1);
    const f=Math.min(2*u,2*(1-u)),offset=(q.x-a.x)*n.x+(q.y-a.y)*n.y;
    return shifted(q,n,f*(mirror*(9+style.bend*6)+offset*(.76+style.width*.32)));
   };
   out.set(p.id,v.map((q,i)=>i===1||i===6?warp(q):q));
   for(const hole of paths.filter(q=>q.lab?.kind==='opening'&&q.lab.part===p.lab.part))out.set(hole.id,hole.pts.map(warp));
   continue;
  }
  out.set(p.id,v.map((q,i)=>i===1?shifted(q,n,amplitude*mirror+side*width*.5):i===6?shifted(q,n,amplitude*mirror-side*width*.5):q));
 }
 return out;
}
function shellTargets(paths,style,form){
 const out=new Map();if(form!=='enclosed')return out;
 // Maintain duct opening footprints and solid enclosure edge positions. Vary the
 // outer handles only; checked containment is evaluated below.
 const s=bodySpec[style.family],stretch=(s[0]-1)*.22+style.width*.07;
 for(const p of paths.filter(p=>p.surfaceRole==='shell'&&p.kind==='bezier'&&p.pts.length===4)){
  out.set(p.id,p.pts.map((q,i)=>i===0||i===3?q:xy(clamp(q.x+(q.x-450)*stretch,15,885),clamp(q.y+(q.y-350)*(.12*style.elongation),15,685))));
 }
 return out;
}
const contained=(p,poly)=>{let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [a,b]=poly[i],[u,v]=poly[j];if((b>p[1])!==(v>p[1])&&p[0]<(u-a)*(p[1]-b)/(v-b)+a)hit=!hit;}return hit;};
function ductCoverage(paths){
 const shells=groups(paths,'shell').map(g=>g.flatMap(sampleConceptPath));
 return paths.filter(p=>p.kind==='ellipse'&&p.visualRole==='ring').map(p=>sampleConceptPath(p).filter(q=>shells.some(poly=>contained(q,poly))).length);
}
// Keep stock seam and control-surface guides on their newly shaped host.
// These guides are not biological traits and receive no reference provenance.
function refitTemplateDetails(base,paths){
 const before=new Map(base.map(p=>[p.id,p])),out=[];
 const poly=(list,id)=>list.filter(p=>p.partGroup===id&&p.surfaceGroup&&['body','shell'].includes(p.surfaceRole)).sort((a,b)=>a.surfaceOrder-b.surfaceOrder).flatMap(sampleConceptPath);
 const box=q=>{const x=q.map(v=>v[0]),y=q.map(v=>v[1]),l=Math.min(...x),r=Math.max(...x),u=Math.min(...y),d=Math.max(...y);return {l,u,w:r-l,h:d-u};};
 const updated=paths.map(p=>{
  if(p.visualRole!=='detail'||p.surfaceGroup||!['body','fin'].includes(p.partType)||p.inspirationKeys?.length)return p;
  const old=before.get(p.id),host=paths.some(q=>q.partGroup===p.partGroup&&(q.morphology?.strength>0||q.bioOffset?.some(([x,y])=>x||y)));if(!old||!host)return p;
  const a=poly(base,p.partGroup),b=poly(paths,p.partGroup);if(a.length<3||b.length<3)return p;
  const A=box(a),B=box(b),mean=b.reduce(([x,y],[u,v])=>[x+u/b.length,y+v/b.length],[0,0]),centre=contained(mean,b)?mean:[B.l+B.w*.5,B.u+B.h*.5];
  if(!contained(centre,b))return p;
  const mapped=p.pts.map(q=>xy(B.l+(q.x-A.l)/Math.max(1,A.w)*B.w,B.u+(q.y-A.u)/Math.max(1,A.h)*B.h));
  for(const f of [1,.9,.75,.55,.35,.15]){
   const pts=mapped.map(q=>xy(centre[0]+(q.x-centre[0])*f,centre[1]+(q.y-centre[1])*f));
   if(!sampleConceptPath({...p,pts}).every(q=>contained(q,b)))continue;
   const delta=pts.map((v,i)=>[v.x-p.pts[i].x,v.y-p.pts[i].y]);
   if(delta.some(([x,y])=>Math.hypot(x,y)>.1)){out.push(p.id);return {...p,pts,bioOffset:delta.map(([x,y],i)=>[x+(p.bioOffset?.[i]?.[0]||0),y+(p.bioOffset?.[i]?.[1]||0)])};}
   return p;
  }
  return p;
 });
 return {paths:updated,ids:out};
}
// Keep independent visual controls separate from the primary structural study.
// A trait earns a Lens link only on curves that it actually moves.
export function composeLanguage(proposed,traits,linkMap,lensId,profileFor){
 const controls=[],other=[];
 for(const v of new Map(traits.map(v=>[lensId(v),v])).values()){
  const label=[v.quality,v.feature].join(' ').toLowerCase(),e=evidence(v);
  const key=lensId(v),p=profileFor(v)||{};
  const plan=key===linkMap.get(proposed?.linkId)?proposed:null;
  if(/overall proportions?|body proportions?|aspect ratio/.test(label)){
   const length=bounded(p.elongation)||bounded(plan?.elongation)||(/elongat|slender|long|narrow|high aspect/.test(e)?.8:/compact|short|broad|wide/.test(e)?-.7:0);
   const width=bounded(p.fullness)||bounded(plan?.width)||bounded((bounded(p.frontWidth)+bounded(p.rearWidth))/2)||-length*.6;
   if(length||width){controls.push({target:'proportions',key,length,width});continue;}
  }
  if(/edge sweep|swept (edge|outline)|sweep angle/.test(label)){
   const sweep=bounded(p.edgeSweep)||bounded(plan?.sweep)||(/forward/.test(e)?-.8:/backward|rearward|swept.back|aft/.test(e)?.8:/curved|bowed|arching|arcuate/.test(e)?.55:0);
   if(sweep){controls.push({target:'sweep',key,sweep});continue;}
  }
  other.push(v);
 }
 const main=chooseFormLanguage(proposed,other,linkMap,lensId);
 return controls.length?{...main,controls}:main;
}
function proportionTargets(paths,control){
 const out=new Map();
 for(const p of paths){
  if(p.lab?.kind==='hull'&&p.pts.length===21){
   // Stretch the tail and shoulders, keeping the camera and equipment seats.
   out.set(p.id,p.pts.map((q,i)=>{
    const j=i===20?0:Math.min(i,19-i);
    if(j>6)return q;
    const w=Math.abs(q.x-450)*(1+.22*control.width*(1-(j-3)/3));
    const radius=j<3?Math.abs(q.x-450)*(1+.24*control.width):Math.max(Math.min(45,Math.abs(q.x-450)),w);
    return xy(450+Math.sign(q.x-450)*radius,q.y+(q.y-p.pts[3].y)*.45*control.length*(j<3?1:0));
   }));
  }else if(p.surfaceRole==='body'&&p.kind==='bezier'){
   out.set(p.id,p.pts.map(q=>xy(450+(q.x-450)*(1+.17*control.width),q.y+control.length*.22*(q.y-350))));
  }
 }
 return out;
}
function sweepTargets(paths,control,form){
 const out=new Map(),amount=control.sweep;
 if(form==='multirotor'){
  for(const p of paths){
   if(p.surfaceRole==='frame'&&p.surfaceJoin==='strip'){
    out.set(p.id,p.pts.map((q,i)=>i&&i<p.pts.length-1?xy(q.x,q.y+36*amount):q));
   }
   if(p.lab?.kind!=='arm'||p.pts.length!==9)continue;
   const v=p.pts,a=mid(v[0],v[7]),b=mid(v[2],v[5]),dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy);
   if(L<1)continue;
   // Translate every cross-section normal to the arm, including its openings.
   const shift=(q,f)=>xy(q.x-amount*32*f*dy*Math.sign(dx)/L,q.y+amount*32*f*Math.abs(dx)/L);
   out.set(p.id,v.map((q,i)=>i===1||i===6?shift(q,1):q));
   for(const hole of paths.filter(h=>h.lab?.kind==='opening'&&h.lab.part===p.lab.part)){
    out.set(hole.id,hole.pts.map(q=>{
     const u=clamp(((q.x-a.x)*dx+(q.y-a.y)*dy)/(L*L),0,1);
     return shift(q,2*Math.min(u,1-u));
    }));
   }
  }
 }else if(['swept','flapping'].includes(form)){
  for(const g of groups(paths,'shell')){
   if(g.length!==3||g.some(p=>p.kind!=='bezier'))continue;
   const root=g[0].pts[0].x,span=Math.abs(g[0].pts[3].x-root);
   if(span<70)continue;
   for(const p of g.slice(0,2))out.set(p.id,p.pts.map((q,i)=>{
    if(p===g[0]&&i===0||p===g[1]&&i===3)return q;
    return xy(q.x,clamp(q.y+amount*.32*Math.abs(q.x-root),15,685));
   }));
  }
 }
 return out;
}
export function airframeLanguagePreview(base,{style,form,strength=100,inspect=inspectConcept}){
 const t=clamp(Number(strength)||0,0,100)/100;
 if(!t||!style||(!style.controls?.length&&!families.includes(style.family)))return {...inspect(base,form),paths:base,label:'',studyReason:'',difference:{changed:[],added:[],meaningful:false}};
 let paths=base,changed=[],labels=[],omitted=[];
 const apply=(target,make,control,source=style)=>{
  const override=source.byPart?.[target];
  const style=override&&override!==source.family?{...source,family:override,cue:undefined}:source;
  if(style.exclude?.includes(target))return;
  const targets=make(paths,style,form);if(!targets.size)return;
  for(const factor of [1,.8,.6,.4,.2]){
   const amount=t*factor,ids=[];
   let draft=paths.map(p=>{
    const q=targets.get(p.id);if(!q||q.length!==p.pts.length)return p;
    const pts=p.pts.map((v,i)=>mix(v,q[i],amount));
    const delta=pts.map((v,i)=>[v.x-p.pts[i].x,v.y-p.pts[i].y]);
    if(control){
     if(!delta.some(([x,y])=>Math.hypot(x,y)>.01))return p;
     ids.push(p.id);
     return {...p,pts,provenanceVersion:2,inspirationKeys:[...new Set([...(p.inspirationKeys||[]),control.key])],
      bioOffset:delta.map(([x,y],i)=>[x+(p.bioOffset?.[i]?.[0]||0),y+(p.bioOffset?.[i]?.[1]||0)])};
    }
    ids.push(p.id);
    return {...p,pts,morphology:{kind:style.family,...(style.cue?{cue:style.cue}:{}),strength:amount,depth:bounded(style.depth),keys:[style.key]},inspirationKeys:[...new Set([...(p.inspirationKeys||[]),style.key])],provenanceVersion:2,bioOffset:delta.map(([x,y],i)=>[x+(p.bioOffset?.[i]?.[0]||0),y+(p.bioOffset?.[i]?.[1]||0)])};
   });
   draft=seatTailPod(draft,form);
   if(form==='enclosed'&&target==='enclosure'){const before=ductCoverage(paths),after=ductCoverage(draft);if(before.some((n,i)=>after[i]<n-1))continue;}
   if((target==='fuselage'||target==='overall proportions')&&form==='multirotor'){
    const hull=draft.find(p=>p.lab?.kind==='hull');
    // Test every edge, including the spans between the editable stations.
    if(hull&&draft.some(r=>{
     if(r.lab?.kind!=='sweep')return false;
     const [a,b]=r.pts,c=mid(a,b),radius=Math.max(b.x-a.x,b.y-a.y)/2;
     return hull.pts.slice(1).some((end,i)=>{
      const start=hull.pts[i],dx=end.x-start.x,dy=end.y-start.y;
      const t=clamp(((c.x-start.x)*dx+(c.y-start.y)*dy)/(dx*dx+dy*dy||1),0,1);
      return Math.hypot(start.x+t*dx-c.x,start.y+t*dy-c.y)<radius+1;
     });
    }))continue;
   }
   if(ids.length&&inspect(draft,form).ok){paths=draft;changed.push(...ids);labels.push(target+(factor<1?' (reduced)':''));return;}
  }
  omitted.push(target);
 };
 if(style.family){apply('fuselage',bodyTargets);apply('wings',wingTargets);apply('frame arms',armTargets);apply('enclosure',shellTargets);}
 for(const control of style.controls||[]){
  if(control.target==='proportions')apply('overall proportions',list=>proportionTargets(list,control),control);
  else apply('edge sweep',list=>sweepTargets(list,control,form),control);
 }
 const fitted=refitTemplateDetails(base,paths);paths=fitted.paths;changed.push(...fitted.ids);
 const valid=inspect(paths,form);
 return {...valid,paths,label:labels.length?(names[style.family]||'Reference')+' visual form language · '+labels.join(', '):'',studyReason:omitted.length?'Form language not applied to '+omitted.join(', ')+' to maintain concept connections.':'',difference:{changed:[...new Set(changed)],added:[],meaningful:!!changed.length}};
}
