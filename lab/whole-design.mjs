// Secondary studies are keyed to the selected mechanism, never to a species name.
// Arm bow and midspan width in mm, tail extension and shoulder change in mm,
// lid corner setback, optional blade, mounting flange and skid profiles.
const studies={
 hinge:[-38,0,19,7,12,null,'faceted',null],
 graded:[-9,-1,28,-3,10,null,'broad','slender'],
 arch:[26,4,9,8,17,null,'arched','arched'],
 ladder:[-8,13,5,8,13,null,'segmented','broad'],
 veins:[32,2,52,-4,18,'slender','faceted','slender'],
 edge:[-29,-7,14,9,16,null,'rounded','broad'],
 nose:[-39,-9,31,-3,20,'swept','slender','swept'],
 cell:[-15,7,0,11,14,null,'faceted','broad'],
 tube:[4,-4,45,-4,6,null,'segmented','slender'],
 impact:[35,9,0,12,12,null,'broad',null],
 guard:[-22,6,7,14,17,null,'rounded','broad'],
 shell:[43,3,20,10,21,null,'arched','arched'],
 wave:[-36,4,33,4,12,null,'swept','swept'],
 wedges:[18,-3,4,7,11,null,'faceted','rounded']
};
const reviews={
 hinge:['Pivot locks and bearing strength remain unverified.','Check the loaded stance and test joint loads on an inert fixture.'],
 graded:['Narrow spans may twist under motor torque.','Compare twist and displacement at equal arm mass.'],
 arch:['Bowed members can add bending and mass.','Compare deflection under the same thrust and support conditions.'],
 ladder:['Slotted rails can twist under offset loads.','Compare torsional stiffness and material volume against the solid arm.'],
 veins:['Diagonal webs may concentrate stress at their joints.','Compare deflection and mass under the same tip load.'],
 edge:['Teeth may reduce thrust or raise fatigue stress.','Measure sound spectra, power and vibration at matched thrust.'],
 nose:['Extra wetted area and forward mass can offset gains.','Compare drag at matched airspeed and check the loaded CG.'],
 cell:['Openings can weaken edge ligaments.','Weigh panel coupons and bend them to the same load.'],
 tube:['Thin skins can buckle at a joint.','Test bending and torsion with the same motor load.'],
 impact:['Longer travel can reduce ground clearance.','Drop-test an inert payload and measure peak acceleration.'],
 guard:['Guards add mass and can disturb inflow.','Check tip clearance under load and measure static thrust.'],
 shell:['Flutes may introduce stress concentrations.','Compare indentation under a uniform load.'],
 wave:['Edge undulations can increase drag at some operating points.','Compare power and vibration at the same thrust.'],
 wedges:['Extra surface adds mass and drag.','Measure frequency response against a flat coupon.']
};
const checks={
 arms:['Redirect the arm centreline and redistribute section width','Explore alternative load paths between fixed seats','Curvature can increase bending moments.','Compare torsional deflection at equal motor load.'],
 hull:['Change tail length and shoulder sections around fixed bays','Explore fairing drag and usable packaging space','A larger casing adds area and shifts mass.','Check equipment fit and measure forward drag.'],
 deck:['Reprofile the battery access cover around the reserved bay','Explore removable cover mass and access','Corner removal reduces fastening space.','Check the pack removal path, fasteners and cover stiffness.'],
 prop:['Redistribute blade chord and sweep within the disc','Explore radial loading','Blade changes can alter thrust and vibration.','Balance the rotor and compare power at matched thrust on a guarded rig.'],
 mount:['Change the motor flange perimeter and support lobes','Explore load spreading around the hub','More support adds rotating-station mass.','Check bolt access and measure flange strain.'],
 gear:['Adjust support stance and profile','Explore touchdown stability','Larger supports can increase drag.','Measure tip angle with the loaded battery.']
};
const components={arms:'Frame arms',hull:'Fuselage',deck:'Battery cover',prop:'Propellers',mount:'Motor mounts',gear:'Landing gear'};
export function programme(links,level,t,excluded=[],variant){
 const [kind,source]=[...links].find(([k])=>studies[k])||[];
 if(!source||!studies[kind]||!t)return null;
 const topology=kind==='cell'&&source.profile?.topology;
 const cellStyle={diagrid:[4,-3,12,-2,9,null,'slender','broad'],orthogonal:[0,0,0,-1,9,null,'broad','slender'],porous:[18,2,8,3,9,null,'rounded','broad'],cross:[0,2,0,-1,9,null,'broad','slender'],round:[8,0,6,0,9,null,'rounded','slender']}[topology];
 const [bow,width,tail,shoulder,corner,prop,mount,gear]=cellStyle||studies[kind];
 const compact=variant==='direct',wide=variant==='braced';
 const alternative=level>=2&&(compact||wide);
 const gain=(alternative?[0,0,.72,.88,1]:[0,0,.48,.8,1])[level]*t;
 const options={};
 if(level>=3&&mount&&!excluded.includes('mount'))options.mount=mount;
 if(level===4&&prop&&!links.has('edge')&&!links.has('wave')&&!excluded.includes('prop'))options.prop=prop;
 if(level===4&&gear&&!links.has('impact')&&!excluded.includes('gear'))options.gear=gear;
 // Use the selected mechanism's dimensions. Keep dedicated blade and impact
 // studies intact and leave user-specified component profiles alone.
 if(alternative){
  if(!excluded.includes('mount'))options.mount=compact?(mount==='segmented'?'rounded':'slender'):(mount==='slender'?'arched':mount);
  if(!excluded.includes('prop')&&!links.has('edge')&&!links.has('wave'))
   options.prop=compact?(prop||'segmented'):(mount==='faceted'?'faceted':mount==='segmented'?'arched':'rounded');
  if(!excluded.includes('gear')&&!links.has('impact'))options.gear=compact?(gear==='broad'?'slender':gear||'swept'):(mount==='segmented'?'faceted':gear==='swept'?'arched':'broad');
 }
 if(['feet','extension','hinge','floats','pads'].some(k=>links.has(k)))delete options.gear;
 const {curvature=0,breadth=0}=source.profile||{};
 return {kind,source,options,gain,bow:Math.max(-43,Math.min(43,bow+curvature*14)),tail:alternative&&compact?-Math.min(10,3+tail*.14):tail*(1+.28*curvature)*(alternative?1.25:1),
  shoulder:shoulder+4*breadth+(alternative?(compact?-6:7):0),
  corner:alternative?(compact?corner+5:Math.max(4,corner-5)):corner,width,
  lidOffset:alternative?(compact?-2:4):0,
  arms:gain>0&&!excluded.includes('frame arms'),
  hull:(level>=3||alternative)&&!excluded.includes('fuselage'),
  lid:gain>0&&!links.has('cell')&&!links.has('wedges')&&!excluded.includes('deck')};
}
export function profilePart(p,plan){
 const {gain,tail,shoulder,corner}=plan;
 if(p.lab.kind==='hull'&&plan.hull){
  p.pts=p.pts.map(({x,y},i)=>{
   const j=i===20?0:Math.min(i,19-i);
   return {x:x+Math.sign(x-450)*gain*shoulder*[.4,.9,1,.8,.7,.4,0,0,0,0][j],
    y:y-gain*tail*[1,.68,.27,0,0,0,0,0,0,0][j]};
  });
  return 'hull';
 }
 if(p.lab.kind==='deck'&&plan.lid){
  // Keep all corners outside the standard pack outline and the lid centred.
  const c=9+(corner-9)*gain,w=39+(plan.lidOffset-5)*gain,l=60+(plan.lidOffset-6)*gain;
  const q=[[-w+c,-l],[w-c,-l],[w,-l+c],[w,l-c],[w-c,l],[-w+c,l],[-w,l-c],[-w,-l+c]];
  p.pts=[...q,q[0]].map(([x,y])=>({x:450+x,y:337-y}));
  return 'deck';
 }
}
export function rationale(links,primary,paths,plan){
 const rows=primary.map(v=>{
  const kind=[...links].find(([,r])=>r===v)?.[0];
  return {...v,chain:[...v.chain,...(reviews[kind]||[])]};
 });
 if(!plan)return rows;
 for(const role of Object.keys(checks)){
  const parts=paths.filter(p=>p.studyRole?.includes(role));
  if(!parts.length)continue;
  const {source}=plan;
  rows.push({key:source.key,secondary:true,ids:parts.map(p=>p.id),
   chain:[...source.chain.slice(0,3),components[role],...checks[role]]});
 }
 return rows;
}

// Raised stiffeners in the deck coordinate system. Each strip is editable.
export function coverRibs(plan,minimum){
 if(!plan?.lid)return [];
 const lines=[];
 const scale=plan.lidOffset<0?1-.16*plan.gain:1+plan.lidOffset*.02*plan.gain;
 const line=(a,b,c,d)=>lines.push([a*scale,b*scale,c*scale,d*scale]);
 const pair=(x,y,u,v)=>{for(const s of [-1,1])line(s*x,y,s*u,v)};
 switch(plan.kind){
 case 'veins':
  line(0,-43,0,43);
  for(const y of [-32,-12,8,28])pair(0,y,24,y+12);
  break;
 case 'tube':case 'ladder':
  pair(19,-40,19,40);
  for(const y of [-31,0,31])line(-19,y,19,y);
  break;
 case 'nose':case 'wave':
  pair(0,-41,22,25);pair(0,-41,8,38);break;
 case 'shell':case 'guard':
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4;
   line(0,0,25*Math.sin(a),42*Math.cos(a));
  }
  break;
 case 'impact':
  pair(23,-32,0,0);pair(0,0,23,32);pair(0,-38,23,-32);pair(23,32,0,38);break;
 default:
  for(const y of [-33,-17,-1,15,31])pair(0,y+9,23,y);
 }
 return lines.map(([a,b,c,d])=>{
  const k=Math.max(1.5+plan.gain,minimum/2)/Math.hypot(c-a,d-b),x=(b-d)*k,y=(c-a)*k;
  return [[a+x,b+y],[c+x,d+y],[c-x,d-y],[a-x,b-y]].map(([u,v])=>[u,v+13]);
 });
}
