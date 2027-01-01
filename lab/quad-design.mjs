import {mixAssemblies} from './concept-mix.mjs';
import {matchOperation,readMapping} from './reference-map.mjs';
import {fairing,section} from './fairing.mjs';
import {programme,profilePart,rationale,coverRibs} from './whole-design.mjs';
import {aircraft} from './geometry.mjs';
import {groupLabParts} from './component-paths.mjs';
import {airframeLanguagePreview} from './airframe-language.mjs';
import {designParts} from './part-design.mjs';
import {wedgePreview,wedgeTrait} from './wedge-study.mjs';
import {surfaceKind} from './surface-study.mjs';
import {skeleton,armSection} from './quad-layout.mjs';
import {inspectGenerated} from './parametric-adaptation.mjs';

import {landingRules,landingChoice} from './landing.mjs';
const rules=[
 ...landingRules,
 ['nose',/bill|beak|rostrum|fusiform|streamlined snout/, 'Smooth entry','Gradual area change','Fuselage','Extend and taper the nose stations','Potential reduction in pressure drag'],
 ['veins',/venation|wing veins?|branching veins?|vein network/, 'Support a membrane','Triangulated load paths','Frame arms','Branch spars around triangular voids and tie each side together','Potential mass saving at a given stiffness'],
 ['cell',/honeycomb|hexagonal cells?|hexagonal lattice|diagrid|lattice dome|diagonal lattice|orthogonal grid|square grid|rectilinear lattice|waffle slab|wire mesh|woven mesh|square mesh|cross[- ]?brac|x[- ]?brac|crisscross|circular (?:holes|perforations|apertures)|round (?:holes|perforations|apertures)|drilled holes|perforated (?:plate|sheet|metal)|irregular pores|open.cell sponge|trabecular network|voronoi cells/, 'Enclose space with shared walls','Cellular webs','Deck and arms','Cut a hexagonal grid and retain load paths','Potential improvement in stiffness per gram'],
 ['edge',/serrat|comb.like edge|leading.edge teeth|fringed feathers?/, 'Quiet flight','Alter edge flow','Propellers','Vary the leading edge at blade stations','Potential noise reduction'],
 ['tube',/hollow (?:[a-z-]+ ){0,2}(?:stem|culm|stalk|tube|shaft|cylinder)|inter[- ]?nod|nodal (?:diaphragm|reinforcement|ring)|transverse diaphragm/, 'Resist bending','Place material away from the neutral axis','Frame arms','Form hollow box sections with raised nodes and internal diaphragms','Potential weight reduction'],
 ['impact',/impact attenuat|shock absor|cushion|impact dissip|energy absor/, 'Limit impact loads','Increase stopping travel','Landing gear','Bow paired landing struts and widen the stance','Potential reduction in peak landing force'],
 ['guard',/carapace|protective shell|protective cage/, 'Shield vulnerable tissue','Intercept lateral contact','Protective structure','Add perimeter rails outside blade sweep','Potential reduction in side contact'],
 ['shell',/fluted shell|radial ribs|ribbed shell|shell corrugation|spiral shell/, 'Protect soft tissue','Corrugated shell stiffness','Fuselage','Loft radial flutes into the upper casing','Potential resistance to indentation'],
 ['wave',/tubercle|scalloped leading edge|undulating leading edge/, 'Manage flow over a flipper','Spanwise flow redistribution','Propellers','Form shallow rounded leading-edge waves','Explore sensitivity to flow separation'],
 ['ladder',/transverse ribs|ladder.like|parallel veins|cross.ribbed/, 'Keep parallel supports connected','Transverse load transfer','Frame arms','Space transverse ribs between continuous rails','Potential mass saving with retained lateral support'],
 ['graded',/graded (?:cross.section|thickness|density)|tapered (?:spar|stem|trunk|branch)|thick(?:er|ened) (?:base|root)/,'Support a distributed load','Vary section with bending demand','Frame arms','Widen the roots and narrow the distal spans','Explore redistribution of arm stock'],
 ['arch',/arched (?:support|rib|spar|load path)|curved buttress|vaulted rib/,'Carry loads around an opening','Curved load paths','Frame arms','Bow the spars between motor and body seats','Explore space around the centreline'],
 ['wedges',/a^/,'Expose absorbing surfaces','Vary surface orientation','Deck','Alternate wedge directions','Acoustic behaviour requires testing']
];
// Resolve the geometry topology from the reference itself, not only from
// the coarse "cell" operation returned by the analysis service.
export function cellTopology(v){
 const subject=[v.source,v.subject,v.referenceName].join(' ').toLowerCase();
 const evidence=[v.feature,v.quality,v.description,v.relevance?.mechanism].join(' ').toLowerCase();
 const diagonal=/diagrid|diamond[- ](?:shaped|grid|lattice|cell)|rhombic|diagonal.{0,35}(?:lattice|timber|grid|web|beam|rib|brace)|lattice.{0,22}dome|dome.{0,22}lattice/;
 const orthogonal=/orthogonal.{0,25}(?:grid|lattice|rib|beam)|square.{0,20}(?:grid|lattice|cell|aperture)|rectangular.{0,20}(?:grid|cell|aperture|opening)|rectilinear lattice|waffle slab|wire mesh|woven mesh|square mesh|perpendicular.{0,20}(?:rib|grid|beam)/;
 const porous=/irregular.{0,20}(?:pore|cell|cavit|void|network)|open.cell sponge|sea sponge|trabecular (?:bone|network|structure)|voronoi (?:cell|lattice)|porous bone|variable.{0,20}(?:pore|cavit)/;
 const cross=/x[- ]?brac|cross[- ]?brac|crossed diagonal|crisscross/;
 const round=/circular (?:holes|perforations|apertures|cells)|round (?:holes|perforations|apertures)|drilled holes|perforated (?:plate|sheet|metal)/;
 const hex=/honeycomb|bee.comb|hexagonal cells?|hexagonal lattice/;
 // Prefer explicit observed geometry; a generic "architectural lattice" is
 // not enough to distinguish a perpendicular grid from a diagrid.
 for(const text of [subject,evidence]){
  if(hex.test(text))return 'hex';
  if(cross.test(text))return 'cross';
  if(round.test(text))return 'round';
  if(orthogonal.test(text))return 'orthogonal';
  if(diagonal.test(text))return 'diagrid';
  if(porous.test(text))return 'porous';
 }
 if(/architectural lattice/.test(subject+' '+evidence))return 'diagrid';
 return 'orthogonal';
}
const curve={slender:-9,arched:21,faceted:-15,segmented:12,broad:6,rounded:23,swept:-28};
const pt=([x,y])=>({x:450+x,y:350-y});
const closed=q=>[...q,q[0]].map(pt);
export function primaryModelled(paths,key){
 return !!paths.find(p=>p.skeleton)?.designRationale?.some(row=>!row.secondary&&row.key===key)
  &&paths.some(p=>p.inspirationKeys?.includes(key));
}
export function translations(traits,key){
 const byType=new Map();
 for(const v of traits){
  let operation=matchOperation(v,rules,wedgeTrait(v));
  // Distinguish the explicitly diagonal cellular structure from honeycomb.
  const topology=cellTopology(v);
  // Plumage and scale plate appearance is a surface identity, not a
  // justification for physically fluting the equipment casing.
  const animalSurface=/feather|plumage|crocodil|alligator|caiman|osteoderm|reptile|scales/i.test([v.source,v.subject,v.feature,v.quality,v.description].join(' '));
  const demonstratedFlutes=/fluted shell|radial ribs|ribbed shell|shell corrugation|spiral shell/i.test([v.feature,v.description,v.quality].join(' '));
  if(operation==='shell'&&animalSurface&&!demonstratedFlutes)continue;
  if(operation==='veins'&&topology!=='hex'&&/lattice|mesh|perforat|cross[- ]?brac|x[- ]?brac|pores|cells/i.test([v.source,v.feature,v.quality,v.description].join(' ')))operation='cell';
  const r=rules.find(([kind])=>kind===operation);
  if(!r||byType.has(r[0]))continue;
  const form=operation==='nose'?fairing(v,readMapping(v.relevance)):null;
  byType.set(r[0],{key:key(v),...(form?{form}:{}),profile:{...readMapping(v.relevance),...(operation==='cell'?{topology}: {})},chain:[v.feature||v.quality||v.description,v.relevance?.mechanism||r[2],...r.slice(3)]});
  if(operation==='cell'&&topology==='diagrid'){const chain=byType.get(operation).chain;chain[2]='Intersecting diagonal load paths';chain[4]='Cut a diagonal diamond grid in the deck and leave straight paired spars with diamond voids';chain[5]='Explore stiffness and twist along intersecting load paths';}
  if(operation==='cell'&&topology==='orthogonal'){const chain=byType.get(operation).chain;chain[2]='Orthogonal ribs and continuous cross ties';chain[4]='Cut aligned rectangular deck apertures and connect parallel arm rails with transverse ribs';chain[5]='Explore load transfer across intersecting ribs';}
  if(operation==='cell'&&topology==='porous'){const chain=byType.get(operation).chain;chain[2]='Graded open-cell network';chain[4]='Vary rounded pore size in the deck and tapered arm webs while keeping a solid perimeter';chain[5]='Explore graded material distribution and stress concentration';}
  if(operation==='cell'&&topology==='cross'){const chain=byType.get(operation).chain;chain[2]='Continuous rails and crossed diagonal webs';chain[4]='Pair triangular arm openings around X-shaped solid braces; retain a diagonal deck grid';chain[5]='Explore stiffness and twisting under load';}
  if(operation==='cell'&&topology==='round'){const chain=byType.get(operation).chain;chain[2]='Uniform rounded perforations';chain[4]='Cut circular openings in deck and arms while preserving solid edges and mounting seats';chain[5]='Explore open area and stress concentration';}
  if(form)byType.get(operation).chain[4]=form.label;
 }
 return byType;
}
export function quadPreview({traits,key,id,settings,style,controls,objective=''}){
 const form='multirotor',ids=new Map(),links=translations(traits,key);
 const landing=landingChoice(links,settings.landing);
 const manualGear=!!landingChoice(links).ref&&!landing.ref;
 for(const [k,v] of links)if((k==='impact'||landingRules.some(([name])=>name===k))&&v!==landing.ref)links.delete(k);
 const level=()=>Math.min(4,Math.max(1,Math.round(controls?.ambition??settings.ambition??2)));
 const whole=()=>controls?.ambition!=null||settings.ambition!=null;
 // Bring out the selected mechanism through the editable silhouette.
 // Stay inside its full-strength envelope, preserving zero and all overrides.
 const planFor=t=>{
  const plan=whole()?programme(links,level(),t,contours.overrides||[],settings.variant):null;
  if(plan&&level()===4&&(!settings.variant||settings.variant==='reference')){
   plan.gain=t+.75*t*(1-t);
  }
  return plan;
 };
 const variant=t=>planFor(t)?.gain?settings.variant:"reference";
 const params=skeleton({...settings,guard:!!(settings.guard||links.has('guard'))});
 const h=params.architecture==='H';
 const contours=controls||{style:()=>style,options:{}};
 const mark=(p,ref)=>{if(ref){p.inspirationKeys=[...new Set([...(p.inspirationKeys||[]),ref.key])];p.provenanceVersion=2}};
 const eligible=traits.filter(v=>v.relevance?.classification!=='unsuitable'&&v.relevance?.operation!=='research'&&v.relevance?.mode!=='review'&&(!Array.isArray(v.relevance?.compatible)||v.relevance.compatible.includes(form)));
 const finishes=eligible.map(v=>({kind:surfaceKind(v,v.designPlan),keys:[key(v)]})).filter(v=>v.kind);
 function make(t){
  const plan=planFor(t);
  const aero=links.get('nose')?.form;
  const gain=plan?.kind==='nose'&&plan.arms?Math.min(t,plan.gain*1.8):0;
  const extra=(p,role)=>{if(role){p.studyRole=[role];mark(p,plan.source)}};
  const shape=contours.style(),values={};
  if(links.has('wave')&&!links.has('edge')){values.undulations=true;values.owl=t?2.4*t:1e-10}
  if(links.has('edge'))values.owl=t?(1.4+1.2*(links.get('edge').profile.repetition??.5))*t:1e-10;
  if(t&&links.has('nose'))values.kingfisher=36+t*(aero?aero.reach-36:84+15*(links.get('nose').profile.breadth||0));
  if(t&&links.has('cell')){const topology=links.get('cell').profile.topology;if(topology==='hex')values.honeycomb=5-1.4*t;else {values[topology==='cross'?'diagrid':topology]=t;values.minimumWeb=params.minimumWeb;}}
  const frame=t&&[...links.keys()].find(k=>['tube','veins','cell','ladder','graded','arch'].includes(k))||'solid';
  const tailored=['graded','veins','ladder','tube','cell'].includes(frame)&&
   ['Structural strength','Agility','Energy efficiency'].includes(objective)&&!contours.overrides?.includes('frame arms');
  const strong=tailored&&objective==='Structural strength',agile=tailored&&objective==='Agility';
  if(objective==='Noise reduction'&&values.owl){
   const ref=links.get('edge')||links.get('wave');
   const density=ref.profile.repetition??.5;
   values.lobes=values.undulations?3+Math.round(3*density):9+Math.round(6*density);
  }
  const sweep=shape?.controls?.find(c=>c.target==='sweep');
  const profile=plan?.kind==='hinge'&&plan.arms&&frame==='solid'
   ?{femur:plan.gain}:links.get(frame)?.profile||{};
  const bias=profile.curvature||0;
  const directed=strong?6:agile?-19:11;
  const nativeBend=frame==='cell'&&profile.topology!=='hex'&&!contours.overrides?.includes('frame arms')?t*((({diagrid:4,orthogonal:0,porous:18,cross:0,round:8})[profile.topology]??0)+4*bias):tailored?t*(directed+6*bias):aero&&gain&&frame==='solid'?aero.bow*gain:frame==='arch'?t*(bias<0?-1:1)*(23+16*Math.abs(bias)):plan?.arms?plan.bow*plan.gain:plan&&!contours.overrides?.includes('frame arms')?0:t*(sweep?28*sweep.sweep:curve[contours.options['frame arms']]??({tube:8,veins:22,cell:-16,solid:0}[frame]));
  const route=plan?.arms?variant(t):"reference",width=frame==='cell'&&profile.topology!=='hex'&&!contours.overrides?.includes('frame arms')?t*((({diagrid:-3,orthogonal:0,porous:2,cross:2,round:0})[profile.topology]??0)):tailored?t*(strong?2:agile?-4:-6):aero&&gain&&frame==='solid'?aero.width*gain:plan?.arms?plan.width*plan.gain:0;
  // Accentuate the existing sweep of solid spars, retaining both fixed
  // seats. Leave cut-outs, load-specific sections and manual choices alone.
  const expressive=level()===4&&plan?.arms&&frame==='solid'&&!tailored&&(!route||route==='reference');
  const sweepBend=expressive?Math.sign(nativeBend)*Math.min(43,Math.abs(nativeBend)*(1+.32*t)):nativeBend;
  const bend=route==='direct'?nativeBend*.18:route==='braced'?(nativeBend>=0?-36:36)*t:sweepBend;
  const sectionWidth=route==='direct'?Math.max(-10*t,width-6*t):route==='braced'?width+6*t:width;
  const out=[],counts=new Map();
  function add(p){
   const token=[p.lab.kind,p.lab.assembly||p.lab.part].join('/'),n=counts.get(token)||0;
   counts.set(token,n+1);const label=token+'/'+n;
   if(!ids.has(label))ids.set(label,id());
   p.id=ids.get(label);p.generatedConfiguration=form;out.push(p);
  }
  for(const p of aircraft(params,values)){
   const k=p.lab.kind;
   if(k==='arm'){
    const station=params.motors[Number(p.lab.part.slice(3))];
    const {outline,holes}=armSection(station,frame,frame==='solid'&&!bend?0:t,h?bend*.53:bend,sectionWidth,tailored?{...profile,loadCase:objective}:aero&&gain&&frame==='solid'?{...profile,stream:aero.type,gain}:profile);
    p.pts=closed(outline);p.lab.section=frame;
    if(frame==='tube'){p.lab.wall=4-(strong?.5:2)*t;p.lab.nodeRise=(strong?5:tailored?2:5)*t}
    mark(p,links.get(frame));if(plan?.arms)extra(p,"arms");else if(bend&&(sweep||shape?.family))mark(p,sweep||shape);add(p);
    for(const hole of holes){
     const cut={kind:'pen',pts:closed(hole),weight:1,smooth:false,lab:{kind:'opening',trait:null,part:p.lab.part}};
     // Collapse each opening towards its station on the straight baseline spar.
     const [a,b]=station.root,dx=station.x-a,dy=station.y-b;
     const u=hole.reduce((n,[x,y])=>n+((x-a)*dx+(y-b)*dy),0)/(hole.length*(dx*dx+dy*dy));
     const centre=pt([a+u*dx,b+u*dy]);
     cut.bioOffset=cut.pts.map(q=>[q.x-centre.x,q.y-centre.y]);
     mark(cut,links.get(frame));add(cut);
    }
    continue;
   }
   if(k==='hull'&&t&&aero){
    const variation=plan?.hull?(variant(t)==='direct'?-1:variant(t)==='braced'?1:0):0;
    const body=variation?{...aero,tail:aero.tail*(1+.26*variation)+12*variation,shoulder:aero.shoulder+3*variation}:aero;
    const taper=plan?.hull&&level()===4&&!variation?plan.gain:t;
    section(p,body,t,contours.overrides?.includes('fuselage')?0:taper);
    if(plan?.hull&&plan.kind==='nose')extra(p,'hull');
   }else if(plan)extra(p,profilePart(p,plan));
   if(k==='hull'){
    if(t&&links.has('shell')){
     const ref=links.get('shell');
     p.morphology={kind:'arched',cue:'whorl',strength:t,depth:.7,keys:[ref.key]};mark(p,ref);
    }
    p.skeleton={...params,guard:!!(settings.guard||t&&links.has('guard'))};
    p.partDesign={family:'slender',gear:true,amount:.55,...(!landing.ref&&landing.type!=='skids'?{landing:landing.type}:{})};
   }
   if(k==='shaft'){
    p.lab.spin=params.motors[Number(p.lab.assembly.slice(5))-1].spin;
    p.partDesign={family:'rounded',mount:true,amount:.6};
   }
   if(k==='sweep'&&(settings.guard||t&&links.has('guard'))){
    p.lab.guard=true;if(t)mark(p,links.get('guard'));
   }
   if(t){
    if(k==='hull'||k==='optic')mark(p,links.get('nose'));
    if(k==='hull'&&links.has('impact')){
     p.partDesign={family:'broad',gear:true,amount:.55+.45*t};p.flexure=t;mark(p,links.get('impact'));
    }
    if(k==='deck'||k==='opening')mark(p,links.get('cell'));
    if(k==='blade')mark(p,links.get('edge')||links.get('wave'));
    if(k==='hull'&&finishes.length){
     p.finishAdaptations=finishes.map(f=>({...f,strength:t,top:'#364954',bottom:'#e8e6df'}));
     for(const f of finishes)mark(p,{key:f.keys[0]});
    }
   }
   add(p);
   if(k==='deck')for(const q of coverRibs(plan,params.minimumWeb)){
    const rib={kind:'pen',weight:1,smooth:false,pts:closed(q),bioLayer:true,
     lab:{kind:'stiffener',part:'deck',trait:null,height:2+4*plan.gain}};
    extra(rib,'deck');add(rib);
   }
  }
  // A closed load path down each side. Land beyond the last triangular opening.
  if(h){
   // A transverse yoke on each side captures the ends of both longitudinal half-spars.
   for(const side of [-1,1]){
    const end=params.width/2,span=end-32;
    const flare=plan?.arms?sectionWidth*.45:0;
    const edge=sign=>Array.from({length:9},(_,i)=>{
     const u=i/8;
     return [side*(32+u*(span+9)),sign*(24-10*u+flare*Math.sin(Math.PI*u))];
    });
    const bridge={kind:'pen',weight:1.3,pts:closed([...edge(-1),...edge(1).reverse()]),smooth:false,
     surfaceRole:'frame',architectureSymbol:true,lab:{kind:'bridge',part:side<0?'bridge0':'bridge1',trait:null}};
    if(flare)extra(bridge,'arms');
    add(bridge);
   }
  }else if(route==='braced'||(frame==='veins'&&route!=='direct'))for(const side of [0,1]){
   const anchor=i=>{
    const q=out.find(p=>p.lab.part==='arm'+i&&p.lab.kind==='arm').pts;
    return [(q[10].x+q[17].x)/2-450,350-(q[10].y+q[17].y)/2];
   };
   const [x,y]=anchor(side),[u,v]=anchor(side+2);
   const edge=sign=>Array.from({length:17},(_,i)=>{
    const a=i/16,bow=Math.sin(Math.PI*a);
    return [x+(u-x)*a+(side?1:-1)*bow*38*t+sign*(6-2*bow),y+(v-y)*a];
   });
   const rail={kind:'pen',weight:1.2,smooth:false,pts:closed([...edge(-1),...edge(1).reverse()]),
    lab:{kind:'brace',trait:null,part:'brace'+side},surfaceRole:'frame',bioLayer:true};
   if(route==='braced')extra(rail,'arms');
   mark(rail,links.get('veins'));add(rail);
  }
  return groupLabParts(out);
 }
 const baseline=make(0);
 function description(v,t){
  return (h||variant(t)==='direct')&&v===links.get('veins')?v.chain[4].replace(' and tie each side together',''):v.chain[4];
 }
 function realised(paths){
  return [...links.entries()].filter(([kind,v])=>paths.some(p=>
   p.inspirationKeys?.includes(v.key)&&(p.partDesign?.landing===kind||({arch:p.lab?.section==='arch',graded:p.lab?.section==='graded',ladder:p.lab?.section==='ladder',veins:p.lab?.section==='veins',tube:p.lab?.section==='tube',wedges:p.spatial?.profile==='wedge',
   shell:p.morphology?.cue==='whorl',wave:!links.has('edge')&&p.lab?.kind==='blade',impact:!!p.flexure,guard:p.lab?.guard,cell:p.lab?.kind==='opening',edge:p.lab?.kind==='blade'&&p.lab.trait==='owl',nose:p.lab?.kind==='hull'&&p.lab.trait==='kingfisher'})[kind]))).map(([,v])=>v);
 }
 const inner={baseline,target:'quad',at(strength){
  const t=Math.max(0,Math.min(1,strength/100)),base=make(t),shape=contours.style();
  let paths=base;
  const plan=planFor(t);
  if(plan&&Object.keys(plan.options).length){
   const fit=designParts({paths,ok:true,difference:{added:[],changed:[]}},
    {family:'rounded',key:plan.source.key},plan.gain,plan.options,form,inspectGenerated);
   paths=fit.paths;
   for(const p of paths){
    if(!fit.difference.changed.includes(p.id))continue;
    const role=p.partDesign?.gear?'gear':p.partDesign?.prop?'prop':'mount';
    p.studyRole=[...(p.studyRole||[]),role];
   }
  }
  if(t&&(!plan||contours.overrides?.length)&&(shape?.family||shape?.controls?.length)){
   const shaped=airframeLanguagePreview(paths,{form,style:{...shape,controls:shape.controls?.filter(c=>c.target==='proportions'),exclude:[...(shape.exclude||[]),'frame arms',...(links.has('nose')||links.has('shell')||plan?.hull?['fuselage']:[])]},strength,inspect:inspectGenerated});
   if(shaped.ok)paths=shaped.paths;
   const options={...contours.options,gear:!links.has('impact')&&contours.options.gear,prop:!links.has('edge')&&contours.options.prop};
   if(plan)for(const k of ['gear','mount','prop'])if(!contours.overrides.includes(k))options[k]='';
   const fitted=designParts({paths,ok:true,difference:{added:[],changed:[]}},shape,t,options,form,inspectGenerated);
   paths=fitted.paths;
  }
  const casing=paths.find(p=>p.skeleton);
  const motifSource=traits.some(v=>/feather|plumage|crocodil|alligator|caiman|osteoderm|reptile|scales/i.test([v.source,v.subject,v.feature,v.quality].join(' ')));
  if(casing&&motifSource&&!links.has('shell')&&!contours.overrides?.includes('fuselage')&&!links.has('nose')){
   // Automatically inferred texture must not distort the equipment shell.
   if(casing.morphology)delete casing.morphology;
  }
  if(casing&&landing.type!=='skids'&&(t||!landing.ref)){
   const amount=landing.ref?.profile?.breadth??0;
   casing.partDesign={...casing.partDesign,landing:landing.type,gear:true,
    ...(landing.ref?{amount:.25+t*(.6+.15*amount)}:{})};
   if(objective==='Stability'&&landing.ref&&['feet','extension','hinge','pads'].includes(landing.type))
    casing.partDesign.splay=t;
   if(landing.ref)mark(casing,landing.ref);
  }
  // Relief belongs to the explicit Form tool. Never layer automatic
  // cladding onto the shell, spars or cover as ambition increases.
  const old=new Map(baseline.map(p=>[p.id,p])),changed=[],added=[];
  for(const p of paths){
   const origin=old.get(p.id);
   if(!origin){added.push(p.id);continue}
   if(origin.partDesign)p.baseFitting=origin.partDesign;
   if(p.lab.guard&&!origin.lab.guard)p.referenceGuard=true;
   if(origin.pts.length===p.pts.length){
    const delta=p.pts.map((q,i)=>[q.x-origin.pts[i].x,q.y-origin.pts[i].y]);
    if(delta.some(([x,y])=>Math.hypot(x,y)>1e-6))p.bioOffset=delta;
   }
   if(p.inspirationKeys?.length)changed.push(p.id);
  }
  const meaningful=!!(changed.length+added.length);
  const labels=realised(paths).map(v=>description(v,t));
  return {...inspectGenerated(paths,form),paths,mode:meaningful?'creative':'study',label:labels.join(' · ')||(h?'H':'X')+' quadcopter',studyReason:params.corrections.join(' '),difference:{changed,added,meaningful}};
 }};
 const preview=wedgePreview(inner,eligible.filter(v=>links.get("wedges")?.key===key(v)),form,key,id,inspectGenerated);
 return {...preview,links,params,manualGear,get compareFrames(){return !!planFor(1)?.gain},at(strength,weights){
  const result=weights?mixAssemblies(preview,strength,weights,links,inspectGenerated,planFor(1)?.source.key):preview.at(strength);
  const hull=result.paths.find(p=>p.skeleton);
  if(hull){
   const rows=realised(result.paths);
   if(weights)result.label=rows.map(v=>description(v,strength/100)).join(' · ')||'Component study';
   hull.designRationale=whole()?rationale(links,rows,result.paths,planFor(Math.min(1,strength/100))):rows;
   const route=variant(strength/100);
   if(planFor(strength/100)?.arms&&(route==='direct'||route==='braced')){
    for(const row of hull.designRationale){
     if(row.chain[3]!=='Frame arms')continue;
     if(row.secondary)row.chain[4]=route==='direct'?'Straighten and narrow the middle of each arm':'Widen and bow the arms and connect each pair with a side rail';
     else if(row.key===links.get('veins')?.key)row.chain[4]=description(links.get('veins'),strength/100);
    }
   }
   if(h)for(const row of hull.designRationale){
    if(row.chain[3]!=='Frame arms')continue;
    if(row.secondary)row.chain[4]='Shape the longitudinal spars and transverse supports between the hull and motor seats';
    else if(row.key===links.get('veins')?.key)row.chain[4]='Triangulate the longitudinal spars between solid motor seats and the crossmember';
   }
   if(whole())hull.ambition=level();
  }
  return result;
 }};

}

// Suggestions select a load path, never bypassing geometry or load checks.
export function recommendFrame(traits,objective=''){
 const candidates=traits.filter(v=>v.relevance?.classification!=='unsuitable'&&v.relevance?.operation!=='research'&&v.relevance?.mode!=='review');
 const vote=candidates.find(v=>['X','H'].includes(v.relevance?.frameChoice));
 const ops=translations(candidates,v=>v.feature||v.quality);
 const parallel=['tube','ladder','cell','graded'].find(k=>ops.has(k));
 const radial=['veins','arch'].find(k=>ops.has(k));
 const structural=['Structural strength','Resilience','Adaptability'].includes(objective);
 const architecture=vote?.relevance.frameChoice||(parallel&&!radial||structural&&!radial?'H':'X');
 const source=vote?.feature||vote?.quality||ops.get(architecture==='H'?parallel:radial)?.chain[0]||candidates[0]?.feature;
 const basis=[source,objective&&objective!=='open'?objective:''].filter(Boolean).join(' · ');
 const reason=architecture==='H'?'Explore continuous side beams and a central crossmember. Check twist at the joints.':'Explore direct paths from the casing to four motors. Check bending at the roots.';
 return {architecture,reason:(vote?'AI suggestion':basis?'Local suggestion':'Default')+' · '+architecture+'-frame. '+(basis?basis+'. ':'')+reason};
}
