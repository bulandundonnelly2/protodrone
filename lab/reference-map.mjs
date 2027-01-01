// One bounded vocabulary shared by image analysis, the local planner and Studio.
// Only the geometry engine can choose coordinates, dimensions or motor stations.
export const operations={
 veins:'branching load network to triangulated arms',
 ladder:'parallel stays or transverse ribs to twin rails with cross ties',
 cell:'shared cellular walls to a deck and arms; retain the observed topology (hexagonal comb, intersecting diagonal diamond grid, orthogonal rectangular grid, X-braced bays, circular perforations or graded rounded pores)',
 tube:'hollow spans separated by nodes to diaphragm box spars',
 graded:'graded cross section or taper along a load path to root-thickened arms',
 arch:'arched load path to bowed spars',
 nose:'gradual streamlined taper to a nose fairing',
 shell:'radial shell corrugation to a fluted casing',
 guard:'protective enclosure to perimeter guards',
 edge:'comb-like edge to leading-edge teeth',
 wave:'rounded edge lobes to undulating blades',
 feet:'short padded toes to integrated feet',
 extension:'stilt-like wading legs to elevated sleeve extensions',
 hinge:'folding joints to pivoted landing legs in deployed pose',
 floats:'buoyant air sacs to twin flotation volumes',
 pads:'broad load-spreading soles to underside pads',
 impact:'impact compliance to bowed landing supports',
 research:'no defensible geometric analogy, colour alone, unsupported or uncertain'
};
export const guidance='For each opportunity, map the observed feature to one existing quadcopter operation. Set frameChoice to H for a visible parallel beam or longitudinal reinforcement analogy, X for radial or direct load paths, and either if the evidence is neutral. '+
 Object.entries(operations).map(([k,v])=>k+' = '+v).join('. ')+
 '. When evidence supports a landing adaptation, use attachment and describe the contact or support mechanism. Never infer powered retraction, adhesion or water safety. Use research if there is no fit. Describe the specific supporting shape in feature. For nose, distinguish a rounded snout, a fine pointed bill and a fusiform body with a rear taper from visible evidence. Specify where the widest region sits. Do not infer a shape from colour. Use internal for structural members, fuselage for casing, acoustic for sound, attachment for landing, and review for research. Use multirotor in compatible for applicable concepts. Describe the visible load path or outline with curvature (-1 to 1, reverse to forward bow), breadth (-1 to 1, narrow to broad) and repetition (0 to 1, sparse to dense). These are relative visual estimates. Use 0, 0, 0.5 when unknown.';
const bounded=(n,min,max,fallback)=>Number.isFinite(n)?Math.max(min,Math.min(max,n)):fallback;
export function readMapping(raw){
 if(!raw||typeof raw.operation!=='string')return {};
 const operation=Object.hasOwn(operations,raw.operation)?raw.operation:'research';
 return {operation,...(['H','X'].includes(raw.frameChoice)?{frameChoice:raw.frameChoice}:{}),curvature:bounded(raw.curvature,-1,1,0),breadth:bounded(raw.breadth,-1,1,0),repetition:bounded(raw.repetition,0,1,.5)};
}
const plans={
 'frame/lattice':'veins','frame/branchRibs':'veins','blade/serrated':'edge',
 'panel/cellular':'cell','frame/cellular':'cell','shell/radialRibs':'shell','body/radialRibs':'shell'
};
export function matchOperation(v,rules,wedge){
 const r=v.relevance,plan=v.designPlan;
 if(r?.classification==='unsuitable'||r?.mode==='review'||r?.operation==='research'||
   (Array.isArray(r?.compatible)&&!r.compatible.includes('multirotor')))return;
 // A material response by itself cannot drive a static component.
 if(/shape[- ]memory|heat[- ]activated|phase (?:change|transition)|thermal actuation|thermochrom/i.test([v.feature,v.description,r?.application].join(' ')))return;
 // Serrations on an unrelated component cannot justify changing a rotor.
 const application=[r?.application,v.translation].join(' ');
 if((!r?.operation||r.operation==='edge')&&/cable[- ]?(?:management|guide|retention|routing)|wire routing|skid (?:edges?|notches)|retention notches/i.test(application)&&!/propeller|rotor blade/i.test(application))return;
 if(wedge)return 'wedges';
 if(r?.operation)return readMapping(r).operation;
 const text=[v.feature,v.description,v.quality,r?.mechanism,v.why].join(' ').toLowerCase();
 if(/\b(?:painted|printed|colour only|color only|illusory)\b/.test(text))return;
 const evidence=rules.find(([,re])=>re.test(text));
 if(evidence)return evidence[0];
 const target=plan?.target,op=plan?.operation;
 if(target==='frame'&&op==='bands'&&/hollow|node|diaphragm/.test(text))return 'tube';
 if(target==='frame'&&op==='contour'&&/taper|graded/.test(text))return 'graded';
 return plans[target+'/'+op];
}
