// Conventional fixed-wing concept geometry. The sketch is the source of truth.
// Millimetres are nominal drawing units, not verified structural dimensions.
import {inspectConcept, pusherConflicts} from './physical-plausibility.mjs';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const finite=(v,d)=>Number.isFinite(+v)&&v!==''?+v:d;
export const fixedDefaults=Object.freeze({span:620,chord:135,taper:55,sweep:12,length:390,tail:210});
export function fixedSettings(input={}){
  return {span:clamp(finite(input.span,620),440,720),chord:clamp(finite(input.chord,135),100,170),
    taper:clamp(finite(input.taper,55),35,85),sweep:clamp(finite(input.sweep,12),0,24),
    length:clamp(finite(input.length,390),360,440),tail:clamp(finite(input.tail,210),150,255)};
}
// Classify observable macro-geometry, not the generic benefit category.
const words=q=>[q?.feature,q?.description,q?.relevance?.mechanism,q?.quality].filter(Boolean).join(' ').toLowerCase();
export function fixedOperation(q){
  if(!q||q.relevance?.classification==='unsuitable')return '';
  const s=words(q),mode=q.relevance?.mode;
  if(/hexagon|honeycomb cell|hexagonal tessellation/.test(s))return 'facet';
  if(/triangulat|geodesic|faceted|angular fold|polygonal shell/.test(s)&&(!mode||['internal','fuselage','wing','surface'].includes(mode)))return 'facet';
  if(/capped convex|domed cap|convex rim/.test(s))return 'round';
  if(mode&&!['fuselage','wing','stabiliser'].includes(mode))return '';
  if(mode==='stabiliser'||/tail shape|tail fin|tail profile|tail outline|stabili[sz]er/.test(s))return 'tail';
  if(mode==='wing'||/wing (?:shape|profile|outline|span|tip|planform|curvature)|wingtip|(?:swept|broad|long|slender|rounded|tapered|curved) wing|swept edge|crescent|aerofoil|airfoil/.test(s)){
    if(/sweep|crescent|scimitar|falcon|curv|arched/.test(s))return 'sweep';
    if(/long|slender|narrow|high.aspect|albatross/.test(s))return 'slender';
    if(/broad|wide|rounded|paddle|elliptic/.test(s))return 'broad';
    return 'taper';
  }
  if(/round|bulbous|domed|compact|globular/.test(s))return 'round';
  if(mode==='fuselage'||/streamlin|fusiform|taper|beak|teardrop|body contour|elongat|spindle|torpedo/.test(s))return 'body';
  return '';
}
export const fixedOperationName={body:'Fuselage and tapered silhouette',round:'Domed body and rounded wings',facet:'Faceted shell and wing outline',tail:'Tail',slender:'Slender wings',broad:'Broad wings',sweep:'Swept wings',taper:'Tapered wings'};
export const fixedApplication={
 body:'A flowing tapered fuselage, with the same taper carried into the wing and tail silhouettes as visual design language. Aerodynamic benefit unverified.',
 round:'The domed contour carries through the body, bowed wings and rounded tail. Packaging and drag unverified.',
 facet:'A closed, faceted fuselage shell and angular wing outline inspired by the observed geometry. The polygonal silhouette does not model internal cell structure or strength.',
 tail:'A visibly reshaped paired horizontal tail, retaining the aft tail and a vertical stabiliser. Stability and trim unverified.',
 slender:'Longer, narrower tapered wing outlines, kept symmetric and attached. Lift and structural performance unverified.',
 broad:'A broader curved wing planform with rounded tips, kept symmetric and attached. Lift and stall performance unverified.',
 sweep:'Curved, swept wing outlines, with the conventional rear tail retained. Aerodynamic performance unverified.',
 taper:'A strongly tapered wing outline while retaining continuous lifting surfaces. Aerodynamic performance unverified.'
};
function polyArea(q){let s=0;for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length];s+=a.x*b.y-b.x*a.y}return Math.abs(s)/2}
function box(q){return {left:Math.min(...q.map(p=>p.x)),right:Math.max(...q.map(p=>p.x)),front:Math.min(...q.map(p=>p.y)),back:Math.max(...q.map(p=>p.y))}}
function mean(a,b){return (a+b)/2}
const role=(paths,name)=>paths.find(p=>p.fixedWingRole===name);
// Local reference selector, with explicit biological cues preferred over the
// coarse model suggestion. Never changes the selected aircraft architecture.
export function referenceWingFamily(subject,traits=[],study){
 const source=[subject,...traits.map(q=>q.source)].filter(Boolean).join(' ').toLowerCase();
 const evidence=traits.map(words).join(' ');
 const rules=[
  ['swallow',/swallow|swift|tern|forked tail/],
  ['dragonfly',/dragonfly|damselfly|lacewing/],
  ['gull',/albatross|gull|frigatebird|long narrow wing|high.aspect ratio/],
  ['manta',/manta|stingray|ray fin|bat wing/],
  ['sickle',/falcon|eagle|peregrine|crescent wing|swept wing/],
  ['elliptic',/owl|butterfly|moth|elliptic|rounded wing tip/],
  ['leaf',/maple seed|samara|leaf outline|leaf shape|leaf blade|petal/],
  ['kite',/honeycomb|diagrid|lattice|angular fold|origami|faceted|delta wing/],
  ['streamline',/kingfisher|fish|shark|dolphin|crocodil|reptile|streamlined body/]
 ];
 return rules.find(([,re])=>re.test(source))?.[0]||rules.find(([,re])=>re.test(evidence))?.[0]||
  (['manta','sickle','gull','kite'].includes(study?.form)?study.form:'');
}
export function fixedWingPreview(input,traits,key,id){
  const config=fixedSettings(input),ids=new Map();
  const selected=traits.map(q=>({operation:fixedOperation(q),key:key(q)})).filter(r=>r.operation);
  // Independent channels: many selected traits must not dilute every individual change.
  const by=op=>selected.filter(r=>r.operation===op).map(r=>r.key);
  // Older studies have no model decision. Prefer the selected outline trait.
  const labels={manta:'Broad rounded wings',sickle:'Crescent swept wings',gull:'Long arched wings',kite:'Angular wings',swallow:'Swept swallow wings and split-tail silhouette',dragonfly:'Long parallel-veined wings',elliptic:'Rounded elliptical wing planform',leaf:'Tapered leaf-shaped wing planform',streamline:'Streamlined fuselage and tapered wings'};
  const family={round:'manta',broad:'manta',sweep:'sickle',body:'sickle',slender:'gull',facet:'kite',taper:'kite'};
  const study=input?.wingStudy;
  const model=typeof study?.form==='string'&&Object.hasOwn(labels,study.form);
  const usableTraits=traits.filter(q=>q.relevance?.classification!=='unsuitable'&&q.relevance?.operation!=='research'&&q.relevance?.mode!=='review');
  const deltaStudy=input?.planform==='delta';
  const form=deltaStudy?'delta':usableTraits.length?(referenceWingFamily(input?.subject,usableTraits,study)||selected.map(r=>family[r.operation]).find(Boolean)):undefined;
  const reason=model&&form===study.form&&typeof study.reason==='string'?study.reason.trim().slice(0,220):'';
  const explanation=deltaStudy?'Delta-inspired civilian visual study · broad triangular wings and separate conventional tail. Concept only; no flight validation.':form?labels[form]+(reason?' · '+reason:' selected from the reference geometry.'):'';
  function build(amount){
    const t=clamp(finite(amount,0),0,100)/100;
    const f=op=>by(op).length?t:0;
    const stream=f('body'),round=f('round'),facet=f('facet'),slender=f('slender'),broad=f('broad'),swept=f('sweep'),tapered=f('taper'),tailStyle=f('tail');
    const manta=form==='manta'?t:0, sickle=form==='sickle'?t:0;
    // An abstract geometric option; no real aircraft or weapon dimensions are used.
    const delta=deltaStudy?1:0;
    const gull=form==='gull'?t:0, kite=form==='kite'?t:0;
    const swallow=form==='swallow'?t:0,dragon=form==='dragonfly'?t:0,ellipse=form==='elliptic'?t:0,leaf=form==='leaf'?t:0,streamline=form==='streamline'?t:0;
    const usable=traits.filter(q=>q.relevance?.classification!=='unsuitable'&&q.relevance?.operation!=='research'&&q.relevance?.mode!=='review');
    const direct=usable.filter(q=>referenceWingFamily(q.source,[q],null)===form||family[fixedOperation(q)]===form);
    const sourceKeys=form?(direct.length?direct:usable.slice(0,1)).map(key):[];
    const refs={
      body:[...by('body'),...by('round'),...by('facet')],
      wing:[...by('slender'),...by('broad'),...by('sweep'),...by('taper'),...by('body'),...by('facet'),...by('round')],
      tail:[...by('tail'),...by('body'),...by('round'),...by('facet'),...by('sweep'),...by('broad'),...by('slender'),...by('taper')]
    };
    const span=clamp(config.span+75*slender+72*gull-66*manta-62*kite+28*sickle+52*swallow+100*dragon-18*ellipse-30*leaf+10*streamline,440,780);
    const chord=clamp(config.chord-14*slender+12*broad+28*manta+34*kite-18*gull-19*swallow-26*dragon+19*ellipse+5*leaf-7*streamline,90,188);
    const taper=clamp(config.taper-18*slender+13*broad-20*tapered-12*stream-9*swept-16*swallow+15*dragon+8*ellipse-12*leaf-10*streamline,28,90);
    const sweep=clamp(config.sweep+17*swept+6*stream-8*broad+4*facet+9*swallow-10*dragon-7*ellipse+6*leaf,0,32);
    const bodyWidth=clamp(56-12*stream+22*round+18*facet+20*manta+12*kite-6*gull-6*swallow-9*dragon+11*ellipse-4*leaf-10*streamline,44,94);
    const tail=clamp(config.tail+34*tailStyle-15*stream+44*manta-28*kite+32*gull+22*sickle+25*swallow-12*dragon+22*ellipse+8*leaf-12*streamline,150,285),tailChord=52+12*tailStyle-4*stream+10*manta-7*gull+8*kite+3*round+2*facet-3*slender+2*swept+3*broad-2*tapered+5*swallow-5*dragon+9*ellipse+4*leaf-4*streamline;
    const x=450,y0=350-config.length/2,y1=350+config.length/2,wingY=y0+config.length*.24;
    const half=span/2,root=bodyWidth*.30,tip=chord*taper/100,rearY=y1-96,mid=bodyWidth/2,arr=[];
    const maxWingBack=rearY-19;
    const sweepShift=Math.max(0,Math.min((half-root)*Math.tan(sweep*Math.PI/180),maxWingBack-wingY-tip-3));
    // Preserve a clear gap to the aft tail and a connected root chord at all stations.
    const rootChord=Math.min(chord,maxWingBack-wingY);
    const close=q=>[...q,q[0]];
    function add(name,points,surfaceRole,type,links=[],morph=null){
      if(!ids.has(name))ids.set(name,id());
      const n=ids.get(name);
      const p={id:n,kind:'line',pts:points.map(([x,y])=>({x,y})),weight:1.2,smooth:false,partType:type,partGroup:n,partScale:1,partAngle:0,
        surfaceGroup:'fixed-'+n,surfaceRole,surfaceJoin:'chain',surfaceOrder:0,surfaceCount:1,architectureSymbol:true,
        fixedWingRole:name,generatedConfiguration:'swept',inspirationKeys:t?[...new Set(links)]:[]};
      if(morph&&t)p.morphology=morph;
      arr.push(p);
    }
    // Station profiles keep the motor interface unchanged while allowing strong nose,
    // shoulder and rear taper differences. Both sides share the same stations.
    const stations=[[0,0],[.048,.53+.20*round-.16*stream-.19*streamline-.15*swallow-.11*dragon+.12*ellipse-.06*leaf],[.13,.82+.13*round-.12*stream-.16*streamline-.09*dragon+.10*ellipse],
      [.20,.98-.06*stream],[.32,1],[.48,1-.22*stream-.12*round-.18*manta-.18*streamline-.12*swallow-.15*dragon-.10*leaf],[.64,.87-.24*stream-.12*round-.28*manta-.13*streamline-.14*swallow-.18*dragon-.10*leaf],
      [.82,Math.max(13/mid,.70-.26*stream-.24*manta)],[.94,Math.min(.72,12/mid)],[.98,12/mid],[1,0]];
    const flank=side=>stations.map(([u,w])=>[x+side*mid*Math.max(0,w),y0+u*config.length]);
    const body=[...flank(-1),...flank(1).reverse().slice(1)];
    add('fuselage',body,'body','body',[...refs.body,...sourceKeys],facet?{kind:'faceted',strength:facet,keys:by('facet')}:null);
    for(const side of [-1,1]){
      const p=(u,v)=>[x+side*u,v],tag=side<0?'left':'right';
      const lead=[],trail=[];
      // The same sampled stations at every influence support the Lab baseline slider.
      for(const u of [0,.18,.36,.54,.70,.84,.94,1]){
        const pos=root+(half-root)*u;
        const bow=Math.sin(Math.PI*u);
        // Bow the shoulder, pull back the tip, or break the sweep at the elbow.
        const elbow=u<.36?u/.36:(1-u)/.64;
        const kink=-34*kite*elbow-38*gull*elbow+22*gull*u+swallow*(45*u**3-26*bow)+dragon*(-11*bow)+ellipse*(-22*bow+17*u**4)+leaf*(-34*bow+27*u**3)+streamline*(17*u*u-15*bow)
          +sickle*(61*u*u-54*bow)+manta*(30*u**5-47*bow)-12*facet*elbow;

        let le=wingY+sweepShift*(u+.20*swept*bow)-16*broad*bow+kink;
        const tipShape=1-Math.min(.78,.65*manta+.28*sickle+.32*kite+.12*broad+.51*swallow+.18*dragon+.63*ellipse+.55*leaf+.21*streamline)*Math.pow(u,6);
        const localChord=Math.max(20,(rootChord+(tip-rootChord)*u+12*broad*bow-10*swept*bow+37*manta*bow-23*sickle*bow-18*kite*u+15*gull*elbow-18*swallow*u+9*dragon*bow+28*ellipse*bow+27*leaf*bow-12*streamline*u)*tipShape);
        let te=Math.min(maxWingBack,le+localChord);
        if(delta){
          // Stylised triangular panel between the same editable root and tip.
          // This is only a planform motif, not a dimensioned flight design.
          const panelFront=wingY-rootChord*.16,panelBack=maxWingBack-8;
          const pointFront=panelFront+(panelBack-panelFront-24)*u;
          const pointBack=panelBack-6*u;
          le=pointFront;te=pointBack;
        }
        lead.push(p(pos,Math.min(le,te-20)));trail.push(p(pos,te));
      }
      add('wing-'+tag,close([...lead,...trail.reverse()]),'shell','fin',[...refs.wing,...sourceKeys]);
      const arch=Math.max(gull,.55*manta,.55*sickle,.3*kite,.55*swallow,.25*ellipse,.35*leaf);
      if(arch)arr.at(-1).morphology={kind:'arched',strength:arch,keys:t?[...new Set([...refs.wing,...sourceKeys])]:[]};
      const tailLead=[],tailTrail=[];
      for(const u of [0,.25,.5,.75,1]){
        const pos=9+(tail/2-9)*u;
        const le=rearY+u*Math.min(46,20+10*stream+13*tailStyle+22*sickle+15*kite-12*gull+22*swallow-10*dragon-8*ellipse+9*leaf)
          -Math.min(10,9*manta+8*tailStyle)*Math.sin(Math.PI*u)+10*manta*u**4-8*ellipse*Math.sin(Math.PI*u)+8*swallow*u**2;
        const te=Math.min(y1-18,le+tailChord*(1-Math.min(.7,.36+.18*stream+.18*tailStyle+.15*kite+.13*swallow+.10*leaf)*u-.28*manta*u**5+.28*swallow*u**5-.16*ellipse*u**5));
        tailLead.push(p(pos,le));tailTrail.push(p(pos,te));
      }
      add('tail-'+tag,close([...tailLead,...tailTrail.reverse()]),'shell','fin',[...refs.tail,...sourceKeys]);
    }
    // A distinct fin sweep/footprint still retains the conventional centre fin
    // and the existing pusher clearance rule.
    const finFront=rearY-7+10*swallow+7*leaf+5*streamline-8*ellipse-8*dragon;
    const fw=4+2*manta+2*kite+1.2*ellipse;
    add('vertical-tail',[[x-fw,finFront],[x+fw,finFront],[x+fw,y1-20],[x-fw,y1-20],[x-fw,finFront]],'shell','fin',sourceKeys);
    const name='propulsion';if(!ids.has(name))ids.set(name,id());const n=ids.get(name);
    arr.push({id:n,kind:'ellipse',pts:[{x:x-14,y:y1-22},{x:x+14,y:y1+42}],weight:1.2,smooth:false,partType:'pusher',partGroup:n,partScale:1,partAngle:0,visualRole:'pod',architectureSymbol:true,
      fixedWingRole:name,generatedConfiguration:'swept',inspirationKeys:[]});
    return arr;
  }
  const baseline=build(0);
  return {baseline,at:build,form,explanation};
}
function selfIntersects(q){
 const sign=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
 const n=q.length-1;
 for(let i=0;i<n;i++)for(let j=i+2;j<n;j++){
  if(i===0&&j===n-1)continue;
  if(sign(q[i],q[i+1],q[j])*sign(q[i],q[i+1],q[j+1])<0&&sign(q[j],q[j+1],q[i])*sign(q[j],q[j+1],q[i+1])<0)return true;
 }
 return false;
}
function overlap(a,b){return Math.min(a.right,b.right)-Math.max(a.left,b.left)>0&&Math.min(a.back,b.back)-Math.max(a.front,b.front)>0}
// A bounding box alone cannot establish contact with a narrow or tapered body.
function connectedInPlan(a,b){
 const A=box(a.pts),B=box(b.pts);
 if(!overlap(A,B))return false;
 const low=Math.max(A.front,B.front),high=Math.min(A.back,B.back);
 const aa=a.pts.map(p=>[p.x,p.y]),bb=b.pts.map(p=>[p.x,p.y]);
 for(let i=1;i<24;i++){
  const y=low+(high-low)*i/24,L=slice(aa,1,y),R=slice(bb,1,y);
  if(L&&R&&Math.min(L[1],R[1])-Math.max(L[0],R[0])>.5)return true;
 }
 return false;
}
export function inspectFixedWing(paths,input={}){
  const names=['fuselage','wing-left','wing-right','tail-left','tail-right','vertical-tail','propulsion'],failures=[];
  const fail=(reason,items=[])=>failures.push({reason,ids:items.filter(Boolean).map(p=>p.id)});
  for(const name of names){const found=paths.filter(p=>p.fixedWingRole===name);if(found.length!==1)fail('Restore exactly one '+name.replace('-',' ')+'.',found)}
  const body=role(paths,'fuselage'),left=role(paths,'wing-left'),right=role(paths,'wing-right'),tl=role(paths,'tail-left'),tr=role(paths,'tail-right'),fin=role(paths,'vertical-tail'),prop=role(paths,'propulsion');
  for(const p of paths.filter(p=>p.fixedWingRole&&p.fixedWingRole!=='propulsion')){
    if(p.pts.length<4||Math.hypot(p.pts[0].x-p.pts.at(-1).x,p.pts[0].y-p.pts.at(-1).y)>.5||polyArea(p.pts)<10||selfIntersects(p.pts))fail('Close the component outline without crossing its edges.',[p]);
  }
  let metrics=null;
  if(body&&left&&right&&tl&&tr&&fin&&prop){
    const b=box(body.pts),l=box(left.pts),r=box(right.pts),u=box(tl.pts),v=box(tr.pts),f=box(fin.pts);
    for(const p of [left,right,tl,tr,fin])if(!connectedInPlan(body,p))fail('Reconnect the component to the fuselage.',[body,p]);
    const mid=mean(b.left,b.right);
    if(l.left>=mid||r.right<=mid||l.right>mid+2||r.left<mid-2||u.left>=mid||v.right<=mid||u.right>mid+2||v.left<mid-2)
      fail('Keep the left and right wing and tail panels on their intended sides.',[left,right,tl,tr]);
    if(Math.abs((mid-l.left)-(r.right-mid))>Math.max(8,(r.right-l.left)*.06))fail('Balance the main wing span about the fuselage centreline.',[left,right]);
    const pod=box(prop.pts);
    if(Math.abs(mean(pod.left,pod.right)-mid)>10||mean(pod.front,pod.back)<b.back-30)fail('Keep the single rear propulsion unit centred at the fuselage tail.',[prop,body]);
    const span=r.right-l.left,wingArea=polyArea(left.pts)+polyArea(right.pts),tailArea=polyArea(tl.pts)+polyArea(tr.pts);
    const diff=Math.abs(polyArea(left.pts)-polyArea(right.pts))/Math.max(1,wingArea/2);
    if(diff>.12||Math.abs(mean(l.front,l.back)-mean(r.front,r.back))>12)fail('Restore comparable left and right wing planforms for this symmetric architecture.',[left,right]);
    if(Math.abs(polyArea(tl.pts)-polyArea(tr.pts))/Math.max(1,tailArea/2)>.15)fail('Restore comparable horizontal tail panels.',[tl,tr]);
    if(Math.min(u.front,v.front,f.front)<=Math.max(l.back,r.back))fail('Separate the main wing and conventional aft tail in plan.',[left,right,tl,tr,fin]);
    const wingCentre=mean(mean(l.front,l.back),mean(r.front,r.back)),tailCentre=mean(mean(u.front,u.back),mean(v.front,v.back));
    const mass=input.fixedMass,cg=input.fixedCG;
    if(Number.isFinite(mass)&&mass<=0)fail('Enter a positive total mass or leave it unknown.');
    if(Number.isFinite(cg)&&(cg<0||cg>b.back-b.front))fail('The entered CG position lies outside the longitudinal fuselage envelope.',[body]);
    metrics={span,wingArea,aspectRatio:span*span/Math.max(1,wingArea),tailArea,tailArm:tailCentre-wingCentre,asymmetry:diff*100,
      loading:Number.isFinite(mass)&&mass>0&&wingArea>0?mass/(wingArea/10000):null,cg:Number.isFinite(cg)?100*cg/Math.max(1,b.back-b.front):null};
  }
  const result=inspectConcept(paths,'swept');
  for(const reason of result.errors)fail(reason,reason.includes('Propeller sweep')?paths.filter(p=>pusherConflicts(paths).includes(p.id)):[]);
  return {ok:!failures.length,errors:[...new Set(failures.map(f=>f.reason))],warnings:['Concept geometry only: lift, drag, aerodynamic centre, CG, trim, stall, loads and propulsion performance remain unverified.'],failures,metrics};
}

// Closed, variable-section volume reconstructed from the editable plan outline.
// For a wing the span axis is X; chord is Y. For the fuselage it is Y.
// The foil profile is illustrative, not a validated airfoil or CFD result.
function slice(poly,axis,t){
 const hits=[];
 for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length],x=a[axis],y=b[axis];
   if(Math.abs(x-y)<1e-7)continue;
   if(t>=Math.min(x,y)&&t<Math.max(x,y))hits.push(a[1-axis]+(b[1-axis]-a[1-axis])*(t-x)/(y-x));
 }
 return hits.length>=2?[Math.min(...hits),Math.max(...hits)]:null;
}
export function fixedWingMesh(T,p,finish='#aeb7be'){
 const name=p.fixedWingRole;if(!name||name==='propulsion')return null;
 const poly=p.pts.map(q=>[q.x-450,350-q.y]),body=name==='fuselage',vertical=name==='vertical-tail',axis=body||vertical?1:0;
 const x=poly.map(q=>q[axis]),low=Math.min(...x),high=Math.max(...x),range=high-low;
 if(range<.1)return null;
 const facet=body&&p.morphology?.kind==='faceted'?clamp(finite(p.morphology.strength,0),0,1):0;
 const vertices=[],indices=[],steps=32,sectors=32;
 for(let i=0;i<=steps;i++){
  const a=low+range*clamp(i/steps,.0001,.9999),v=slice(poly,axis,a);
  if(!v)return null;
  const centre=mean(...v),w=Math.max(.05,(v[1]-v[0])/2),frac=i/steps;
  for(let j=0;j<sectors;j++){
   const angle=j*Math.PI*2/sectors,c=Math.cos(angle),s=Math.sin(angle);
   let u=centre+w*c,z;
   if(body){
    // Polygonal cross sections create actual faceted volume, not an open lattice.
    const sector=Math.PI/4,offset=angle%sector-sector/2;
    const radial=Math.cos(sector/2)/Math.cos(offset),blend=1-facet*(1-radial);
    u=centre+w*c*blend;z=s*w*.87*blend;vertices.push(u,a,z)
   }
   else if(vertical){const rise=Math.sin(Math.PI*frac)**.68*range*.65;z=9+rise*(1+s)/2;vertices.push(u,a,z)}
   else{
    // Rounded leading edge and tapered trailing edge, non-zero thickness.
    const chordFraction=(1-c)/2;
    const thickness=w*(name.startsWith('tail')?.18:.24)*(.95-.65*chordFraction);
    const outboard=name.endsWith('left')?1-frac:frac;
    const arch=p.morphology?.kind==='arched'?clamp(p.morphology.strength,0,1):0;
    const dihedral=name.startsWith('wing')?Math.max(0,Math.abs(a)-18)*.045+
      arch*range*(.095*Math.sin(Math.PI*outboard)+.066*outboard**4):0;
    z=(name.startsWith('tail')?8:1)+dihedral+s*thickness;
    vertices.push(a,u,z);
   }
  }
 }
 for(let i=0;i<steps;i++)for(let j=0;j<sectors;j++){const a=i*sectors+j,b=i*sectors+(j+1)%sectors,c=a+sectors,d=b+sectors;indices.push(a,b,c,b,d,c)}
 for(let j=1;j<sectors-1;j++){indices.push(0,j+1,j);const a=steps*sectors;indices.push(a,a+j,a+j+1)}
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geometry.setIndex(indices);geometry.computeVertexNormals();
 const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color:finish,roughness:.55,metalness:.12,side:T.DoubleSide,flatShading:facet>.5}));
 mesh.name='fixed_'+name;mesh.userData.sourceIds=[p.id];mesh.castShadow=mesh.receiveShadow=true;return mesh;
}

