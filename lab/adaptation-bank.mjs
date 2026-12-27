// Component-scoped biomimicry layers for accepted Studio quadcopters.
// Operates on editable paths only; no model calls or flight-performance claims.
import {quadPreview,translations} from './quad-design.mjs';
import {inspectGenerated} from './parametric-adaptation.mjs';

const clone=v=>JSON.parse(JSON.stringify(v));
export const targets={arms:'Frame arms',body:'Fuselage',prop:'Propellers',deck:'Battery cover'};
const operations={veins:'arms',tube:'arms',ladder:'arms',graded:'arms',arch:'arms',nose:'body',shell:'body',edge:'prop',wave:'prop',cell:'deck'};
export function targetFor(trait){
 const kind=[...translations([trait],()=>1).keys()][0];
 return operations[kind]||null;
}
export function componentOf(p){
 const k=p.lab?.kind;
 if(k==='opening')return p.lab.part==='deck'?'deck':'arms';
 return ({arm:'arms',bridge:'arms',brace:'arms',hull:'body',optic:'body',blade:'prop',deck:'deck',stiffener:'deck'})[k]||null;
}
const part=(list,target)=>list.filter(p=>componentOf(p)===target);
const signature=list=>JSON.stringify(list.map(p=>{const {designRationale,...rest}=p;return rest}));
const keyOf=(p,counts)=>{
 const token=JSON.stringify([p.lab.kind,p.lab.part,p.lab.assembly]);
 const n=counts.get(token)||0;counts.set(token,n+1);return token+'/'+n;
};
export function activeLayer(paths,records,target){
 const items=part(paths,target),ids=[...new Set(items.map(p=>p.bankLayer).filter(Number.isSafeInteger))];
 if(!ids.length)return null;
 const record=records.get(ids[0]),layer=record?.bankAdaptation;
 if(ids.length!==1||!layer||layer.target!==target)return {dirty:true};
 return {id:ids[0],...layer,trait:record.qualities?.[0],dirty:items.some(p=>p.bankLayer!==ids[0])||signature(items)!==layer.signature};
}
export function settingsFor(paths){
 const hull=paths.find(p=>p.skeleton&&p.generatedConfiguration==='multirotor');
 const rig=hull?.skeleton;
 if(!rig||!Array.isArray(rig.motors)||rig.motors.length!==4||
  paths.filter(p=>p.lab?.kind==='shaft').length!==4||
  paths.filter(p=>p.lab?.kind==='sweep').length!==4||
  paths.filter(p=>p.lab?.kind==='blade').length!==8||
  paths.filter(p=>p.lab?.kind==='arm').length!==4||
  paths.filter(p=>p.lab?.kind==='hull').length!==1||
  paths.filter(p=>p.lab?.kind==='deck').length!==1)return null;
 // Replacing a component against a stale rotor layout could silently disconnect
 // it. Only use an accepted scaffold whose motor stations still match.
 for(const [i,m] of rig.motors.entries()){
  const p=paths.find(p=>p.lab?.kind==='sweep'&&p.lab.assembly==='motor'+(i+1));
  if(!p||p.pts.length!==2)return null;
  const [a,b]=p.pts;
  if(Math.hypot((a.x+b.x)/2-(450+m.x),(a.y+b.y)/2-(350-m.y))>.05||Math.abs(Math.abs(b.x-a.x)/2-m.radius)>.05||Math.abs(Math.abs(b.y-a.y)/2-m.radius)>.05)return null;
 }
 return Object.fromEntries(['architecture','landing','diameter','width','spacing','clearance','minimumWeb','batteryWidth','batteryLength','batteryHeight','guard'].filter(k=>rig[k]!==undefined).map(k=>[k,rig[k]]));
}
export function makeBankFrame(settings,id){
 return quadPreview({traits:[],key:()=>'',settings,id}).baseline.map(p=>({...p,inspirationKeys:[],provenanceVersion:2}));
}
const replacePart=(paths,target,replacement)=>{
 const next=[],first=paths.findIndex(p=>componentOf(p)===target);
 for(const [i,p] of paths.entries()){
  if(i===first)next.push(...replacement);
  if(componentOf(p)!==target)next.push(p);
 }
 return next;
};
// Preserve other assemblies verbatim, including their IDs and manual edits.
export function previewAdaptation({paths,records,trait,key,target=targetFor(trait),strength,uid=0,input={}}){
 if(!target||target!==targetFor(trait))throw Error('This feature does not have a supported component operation.');
 if(!Number.isInteger(strength)||strength<0||strength>100)throw Error('Choose an influence from 0 to 100%.');
 const settings=settingsFor(paths);
 if(!settings)throw Error('Use an accepted Studio quadcopter with its original motor layout. Freehand and imported Lab models are not changed by this tool.');
 const active=activeLayer(paths,records,target),prior=part(paths,target);
 if(active?.dirty)throw Error('This component has been edited since the adaptation was applied. Undo the manual edit before adjusting or removing its adaptation.');
 if(active&&active.key!==key)throw Error('Another adaptation occupies '+targets[target]+'. Remove it before applying a different feature to that component.');
 const baseline=clone(active?active.baseline:prior);
 if(!strength){
  if(!active)throw Error('Choose an influence above zero to apply this feature.');
  const next=replacePart(paths,target,baseline);
  return {paths:next,baseline,target,key,strength,uid,physics:inspectGenerated(next,'multirotor',input),remove:true};
 }
 // The single-trait generator may also suggest changes to other parts. Only
 // extract the explicit target assembly, never replace the whole concept.
 let n=0;
 const source=quadPreview({traits:[trait],key:()=>key,settings,id:()=>++n}).at(strength);
 const incoming=part(source.paths,target);
 if(!incoming.length||!incoming.some(p=>p.inspirationKeys?.includes(key)))throw Error('The geometry engine did not model this feature on the selected component.');
 const old=new Map(),seen=new Map();
 for(const p of baseline)old.set(keyOf(p,seen),p);
 const activeIds=new Map(),currentCounts=new Map();
 for(const p of prior)activeIds.set(keyOf(p,currentCounts),p.id);
 const used=new Set(paths.filter(p=>componentOf(p)!==target).map(p=>p.id));
 let high=Math.max(uid,...paths.map(p=>p.id),0);
 const nextId=k=>{const candidate=activeIds.get(k)||old.get(k)?.id;if(candidate&&!used.has(candidate)){used.add(candidate);return candidate}while(used.has(++high)){}used.add(high);return high};
 const groups=new Map();
 for(const p of paths){
  const a=p.lab?.assembly||p.lab?.part;
  if(a&&p.partGroup!=null&&componentOf(p)!==target)groups.set(a,p.partGroup);
 }
 const counts=new Map(),replacement=incoming.map(raw=>{
  const k=keyOf(raw,counts),before=old.get(k),p=clone(raw);
  p.id=nextId(k);p.generatedConfiguration='multirotor';p.provenanceVersion=2;
  // Canonical shape, but retain the accepted equipment, fittings and finish
  // when modifying the body outline. The geometric operation owns the shape.
  if(p.lab.kind==='hull'&&before){
   for(const field of ['skeleton','partDesign','baseFitting','flexure','finishAdaptations','ambition','designRationale','studyRole'])if(before[field]!==undefined)p[field]=clone(before[field]);else delete p[field];
  }
  p.inspirationKeys=raw.inspirationKeys?.includes(key)?[key]:[];
  delete p.dnaBatches;delete p.lensLinks;delete p.bankLayer;
  const group=p.lab.assembly||p.lab.part||p.lab.kind;
  if(!groups.has(group))groups.set(group,p.id);
  // Rebind group anchor after replacing the geometry.
  p.partGroup=groups.get(group);p.partScale=1;p.partAngle=0;
  // Displacement relates to the actual accepted baseline rather than the
  // generator's own zero-strength shape.
  delete p.bioOffset;delete p.bioLayer;
  if(before&&before.kind===p.kind&&before.pts.length===p.pts.length){
   const delta=p.pts.map((q,i)=>[q.x-before.pts[i].x,q.y-before.pts[i].y]);
   if(delta.some(([x,y])=>Math.hypot(x,y)>.00001))p.bioOffset=delta;
  }else if(!before)p.bioLayer=true;
  return p;
 });
 const next=replacePart(paths,target,replacement);
 if(next.length>120)throw Error('This adaptation exceeds the Studio’s 120-path 3D preview limit.');
 const physics=inspectGenerated(next,'multirotor',input);
 return {paths:next,baseline,target,key,strength,uid:high,physics,remove:false};
}
export function acceptAdaptation(preview,trait,batch){
 if(preview.remove)return {paths:preview.paths,record:null};
 if(!preview.physics.ok)throw Error('Resolve the geometry warnings before applying the adaptation.');
 const paths=preview.paths.map(p=>componentOf(p)===preview.target?{...p,bankLayer:batch,dnaBatches:[batch]}:p);
 const record={
  topic:trait.source||'Natural reference',form:'multirotor',application:'Component adaptation: '+targets[preview.target],
  qualities:[clone(trait)],visualQualities:[],visualInfluence:preview.strength,
  direction:{form:'multirotor'},bankAdaptation:{target:preview.target,key:preview.key,strength:preview.strength,baseline:preview.baseline,signature:signature(part(paths,preview.target))}
 };
 return {paths,record};
}
