// Keep independent edits in physical assemblies. Never interpolate between
// vertex lists of different topology (openings, braces, blade stations).
export const families={body:'Fuselage',arms:'Frame arms',deck:'Battery cover',prop:'Propellers',mount:'Motor mounts',gear:'Landing gear'};
export const concepts={
 conservative:{name:'Conservative',variant:'direct',level:65,note:'Narrower, straighter spars. Check bending under motor loads.'},
 experimental:{name:'Experimental',variant:'reference',level:85,note:'Follow the reference contours. Check the equipment fit and loaded balance.'},
 radical:{name:'Radical',variant:'braced',level:100,note:'Wider load paths. Compare extra stock and joint stiffness.'}
};
export const defaultsFor=key=>Object.fromEntries(Object.keys(families).map(k=>[k,concepts[key].level]));
function family(p){
 const k=p.lab?.kind;
 if(k==='opening')return p.lab.part==='deck'?'deck':'arms';
 if(p.spatial?.profile==='wedge')return 'deck';
 return ({arm:'arms',bridge:'arms',brace:'arms',hull:'body',optic:'body',shaft:'mount',blade:'prop',deck:'deck',stiffener:'deck'})[k];
}
export function mixAssemblies(source,level,weights,links,inspect,sourceKey){
 const samples=new Map();
 function sample(percent){
  if(!Number.isFinite(percent)||percent<0||percent>100)throw Error('Invalid influence percentage.');
  if(!samples.has(percent))samples.set(percent,source.at(level*percent/100));
  return samples.get(percent);
 }
 const main=sample(100);
 const paths=main.paths.filter(p=>!family(p));
 for(const k of Object.keys(families)){
  if(k==='gear')continue;
  paths.push(...sample(weights[k]).paths.filter(p=>family(p)===k));
 }
 // Landing gear lives on the casing. Its fittings and source annotations
 // belong to the gear sample, while its attachment points follow the hull.
 const hull=paths.find(p=>p.skeleton),gear=sample(weights.gear).paths.find(p=>p.skeleton);
 for(const k of ['partDesign','baseFitting','flexure']){
  if(gear[k]===undefined)delete hull[k];else hull[k]=gear[k];
 }
 const gearKeys=new Set(['impact','hinge','pads','feet','floats','extension'].map(k=>links.get(k)?.key).filter(k=>k!=null));
 const roles=(p,landing)=>(p.studyRole||[]).filter(r=>(r==='gear')===landing);
 hull.studyRole=[...roles(hull,false),...roles(gear,true)];
 const guard=paths.find(p=>p.lab?.kind==='sweep'&&p.lab.guard);
 hull.skeleton={...hull.skeleton,guard:!!guard};
 const keys=(hull.inspirationKeys||[]).filter(k=>!gearKeys.has(k));
 for(const key of gear.inspirationKeys||[])if(gearKeys.has(key))keys.push(key);
 if(gear.studyRole?.includes('gear')&&sourceKey!=null)keys.push(sourceKey);
 hull.inspirationKeys=[...new Set(keys)];
 if(keys.length)hull.provenanceVersion=2;
 const original=new Set(source.baseline.map(p=>p.id));
 const added=paths.filter(p=>!original.has(p.id)).map(p=>p.id);
 const changed=paths.filter(p=>original.has(p.id)&&p.inspirationKeys?.length).map(p=>p.id);
 const meaningful=!!(added.length+changed.length);
 return {...main,...inspect(paths,'multirotor'),paths,mode:meaningful?'creative':'study',difference:{changed,added,meaningful}};
}
