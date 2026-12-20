// Only geometry is inferred here. No latch, actuator, damping or sealing is simulated.
export const gearNames={skids:'Fixed skids',feet:'Integrated feet',extension:'Extension legs',hinge:'Hinged legs · deployed',floats:'Twin floats',pads:'Belly pads'};
export const gearNotes={
 skids:'Check rail bending and ground clearance.',
 feet:'Short supports reduce protrusion. Check camera clearance on rough ground.',
 extension:'Raised legs use sleeve joints. Clip retention and buckling require testing.',
 hinge:'Deployed position only. Actuation, locking, retraction clearance and camera view are unverified.',
 floats:'Sealed ellipsoid estimate in fresh water. Freeboard, sealing and stability in water are unverified.',
 pads:'Broad contact pads under the casing. Check local shell stresses on a level surface.'
};
export const landingRules=[
 ['feet',/toe pads?|integrated feet|short feet|padded toes?/,'Support contact','Distribute load over multiple contacts','Landing gear','Form four short feet with flared soles','Explore ground contact with minimal protrusion'],
 ['extension',/stilt.like legs?|long wading legs?|telescoping legs?/,'Raise the body','Increase separation from the surface','Landing gear','Extend four legs through sleeve joints','Explore clearance beneath the payload'],
 ['hinge',/folding (?:limbs?|legs?)|articulated (?:limbs?|legs?)|jointed legs?/,'Fold appendages','Rotation around a joint','Landing gear','Taper the upper links into outboard knee pivots and angle narrow struts back to the feet','Explore a folding support concept'],
 ['floats',/buoyan|flotation|air.bladder|air.filled sacs?/,'Stay afloat','Displace water','Landing gear','Suspend two sealed-volume float concepts','Explore flotation with reserve displacement'],
 ['pads',/belly pad|broad (?:sole|footpad)|load.spreading pad/,'Spread contact force','Increase bearing area','Landing gear','Place four broad pads beneath the casing','Explore lower nominal contact pressure']
];
export function landingChoice(links,manual){
 if(Object.hasOwn(gearNames,manual))return {type:manual,ref:links.get(manual==='skids'?'impact':manual)};
 for(const [kind,ref] of links){
  if(kind==='impact')return {type:'skids',ref};
  if(Object.hasOwn(gearNames,kind))return {type:kind,ref};
 }
 return {type:'skids'};
}

// Use articulated legs only when the observation supports the joint itself.
// A species name or a row of spines on its own is insufficient.
export function jointStudy(observations){
 const text=observations.filter(v=>typeof v==='string'&&!/\b(?:no|without|absent|unclear|not)\b/i.test(v)).join(' ');
 if(!/\b(?:legs?|limbs?|femur|tibia|hindlegs?)\b/i.test(text)||
    !(/\b(?:hinge\w*|knee\w*|articulat\w*|joint\w*|folded|folding)\b/i.test(text)||(/femur/i.test(text)&&/tibia/i.test(text))))return;
 const graded=/thick|enlarged|muscular|broad|bulbous|robust/i.test(text)&&/slim|thin|slender|narrow|taper/i.test(text);
 return {feature:graded?'Broad upper leg and slender lower leg':'Angled joint between leg segments',
  quality:'Adaptability',why:'Two limb segments meet at a bend.',
  translation:'Four tapered upper links meet narrow lower struts at outboard knee pivots.',
  relevance:{operation:'hinge',mode:'attachment',classification:'exploratory',compatible:['multirotor'],
   mechanism:'Two links can change stance through rotation at a joint.',
   application:'Extend the upper links outwards and angle the lower legs back towards the feet.',
   breadth:graded?1:.4,curvature:.8,repetition:.5,
   benefit:'Explore a wide landing stance and space underneath the body.',
   tradeoffs:'Additional joints add mass and require locking. Only the deployed position is shown.',
   validation:'Compare tipping margin, ground clearance and joint loads against fixed skids.'}};
}
