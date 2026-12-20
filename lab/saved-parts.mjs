// Transfer actual editable curves. Equipment, motor stations and other
// assemblies belong to the receiving airframe.
export const partNames={arms:'Frame arms & braces',prop:'Propellers',mount:'Motor mounts',body:'Fuselage & camera',deck:'Battery cover',gear:'Landing gear'};
const copy=value=>JSON.parse(JSON.stringify(value));
const requireFit=(ok,why)=>{if(!ok)throw Error(why)};
const hull=paths=>paths.find(p=>p.skeleton&&p.lab?.kind==='hull');
export function familyOf(p){
 const k=p?.lab?.kind;
 if(k==='opening')return p.lab.part==='deck'?'deck':'arms';
 if(['arm','bridge','brace'].includes(k))return 'arms';
 if(['deck','stiffener'].includes(k))return 'deck';
 if(['hull','optic'].includes(k))return 'body';
 if(k==='shaft')return 'mount';
 if(k==='blade')return 'prop';
}
function frame(paths){
 const body=hull(paths);
 requireFit(body&&paths.filter(p=>p.skeleton).length===1,'Open one generated quadcopter sketch.');
 const {diameter,width,spacing}=body.skeleton;
 return {diameter,width,spacing,layout:paths.some(p=>p.lab?.kind==='bridge')?'H':'X'};
}
const gearKeys=['partDesign','baseFitting','flexure'];
function transfer(to,from,fields){
 for(const field of fields)if(from[field]===undefined)delete to[field];else to[field]=copy(from[field]);
}
function clean(p){
 const out=copy(p);
 for(const k of ['skeleton','designRationale','inspirationKeys','dnaBatches','lensLinks','evolutionIds','adaptationTargetKeys','bioOffset','studyRole','finishAdaptation','finishAdaptations','baseMorphology','provenanceVersion','savedFrom'])delete out[k];
 if(out.morphology)out.morphology.keys=[];
 if(p.lab.kind==='hull')transfer(out,{},gearKeys);
 return out;
}
function center(p){
 requireFit(p?.kind==='ellipse','Missing motor seat.');
 return ['x','y'].map(k=>(p.pts[0][k]+p.pts[1][k])/2);
}
function seats(paths){
 const anchors=Object.fromEntries(paths.filter(p=>p.lab?.kind==='shaft').map(p=>[p.lab.assembly,[...center(p),p.lab.spin]]));
 requireFit(Object.keys(anchors).length===4,'Expected four motor seats.');
 return anchors;
}
export function capturePart(paths,kind,name){
 requireFit(Object.hasOwn(partNames,kind),'Unknown part.');
 const spec=frame(paths),part={kind,spec,name:name.trim().slice(0,60)||partNames[kind]};
 if(kind==='gear'){
  requireFit(hull(paths).partDesign?.gear,'This body has no landing gear.');
  transfer(part,hull(paths),gearKeys);
 }else{
  part.curves=paths.filter(p=>familyOf(p)===kind).map(clean);
  requireFit(part.curves.length,'No matching component in this sketch.');
  if(kind==='prop')part.seats=seats(paths);
 }
 return part;
}
const scope={arms:['Frame arms','Deck and arms'],deck:['Deck','Deck and arms','Battery cover'],body:['Fuselage'],gear:['Landing gear'],prop:['Propellers'],mount:['Motor mounts']};
export function fitPart(target,part,id,validate){
 const spec=frame(target),{kind,name}=part;
 requireFit(Object.hasOwn(partNames,kind),'Unknown saved component.');
 const paths=copy(target),body=hull(paths),from=part.spec;
 let next=paths,changed=[];
 if(kind==='gear'){
  requireFit(part.partDesign?.gear,'Invalid landing gear.');
  transfer(body,part,gearKeys);
  changed=[body];
 }else{
  const source=copy(part.curves);
  validate(source);
  requireFit(source.length&&source.every(p=>familyOf(p)===kind&&!p.skeleton),'Invalid component group.');
  if(kind==='arms')requireFit(from.layout===spec.layout&&from.width===spec.width&&from.spacing===spec.spacing,
    'These arms require a '+from.layout+' frame with '+from.width+' × '+from.spacing+' mm motor spacing.');
  if(kind==='prop'||kind==='mount'){
   const anchors=seats(paths);
   requireFit(source.length===(kind==='prop'?8:4),'Incomplete drive set.');
   requireFit(kind!=='prop'||from.diameter===spec.diameter,'Choose '+from.diameter+' inch propellers in the receiving setup first.');
   for(const key of Object.keys(anchors)){
    const old=paths.filter(p=>familyOf(p)===kind&&p.lab.assembly===key);
    const group=source.filter(p=>p.lab.assembly===key);
    requireFit(old.length===(kind==='prop'?2:1)&&group.length===old.length,'Incomplete motor set.');
    old.forEach((p,i)=>{
     if(kind==='mount'){
      transfer(p,group[i],['partDesign','baseFitting']);
      transfer(p.lab,group[i].lab,['sectionSize']);
      delete p.inspirationKeys;delete p.bioOffset;
     }else{
      const q=clean(group[i]),[x,y,spin]=anchors[key],[a,b,original]=part.seats[key];
      // X and H may assign opposite handedness to the same motor number.
      requireFit(Math.abs(spin)===1&&Math.abs(original)===1,'Cannot determine blade handedness.');
      q.pts=q.pts.map(v=>({...v,x:x+(v.x-a),y:y+spin*original*(v.y-b)}));
      q.id=id();q.partGroup=p.partGroup;
      paths[paths.indexOf(p)]=q;
     }
    });
   }
   changed=paths.filter(p=>familyOf(p)===kind);
  }else{
   const groups=new Map();
   for(const raw of source){
    const q=clean(raw);q.id=id();
    if(!groups.has(raw.partGroup))groups.set(raw.partGroup,q.id);
    q.partGroup=groups.get(raw.partGroup);
    if(q.lab.kind==='hull'){
     transfer(q,body,[...gearKeys,'skeleton','designRationale','ambition','savedGear']);
     const gearKeysOnBody=(body.designRationale||[]).filter(r=>r.chain[3]==='Landing gear').map(r=>r.key);
     q.inspirationKeys=(body.inspirationKeys||[]).filter(k=>gearKeysOnBody.includes(k));
     q.provenanceVersion=2;
    }
    changed.push(q);
   }
   const first=paths.findIndex(p=>familyOf(p)===kind);
   requireFit(first>=0,'Missing receiving component.');
   next=paths.filter(p=>familyOf(p)!==kind);
   next.splice(first,0,...changed);
  }
 }
 const main=hull(next);
 const rows=main.designRationale||[];
 const removed=new Set(rows.filter(r=>scope[kind].includes(r.chain[3])).map(r=>r.key));
 if(kind==='gear')main.inspirationKeys=(main.inspirationKeys||[]).filter(k=>!removed.has(k)||rows.some(r=>r.key===k&&!scope.gear.includes(r.chain[3])));
 main.designRationale=rows.filter(r=>!scope[kind].includes(r.chain[3])&&next.some(p=>p.inspirationKeys?.includes(r.key)));
 for(const p of changed)p[kind==='gear'?'savedGear':'savedFrom']=name;
 validate(next);
 return {paths:next,ids:changed.map(p=>p.id)};
}

export function partsStore(storage){
 const key='protodrone.parts.v1';
 function read(){
  const parts=JSON.parse(storage.getItem(key)||'[]',(k,v)=>{
   requireFit(!['__proto__','constructor','prototype'].includes(k),'Invalid saved part.');
   return v;
  });
  requireFit(Array.isArray(parts)&&parts.every(p=>p&&p.spec&&typeof p.name==='string'&&Object.hasOwn(partNames,p.kind)),'Saved parts could not be read.');
  return parts;
 }
 return {read,save(part){
  const parts=read();
  requireFit(!parts.some(p=>p.kind===part.kind&&p.name.toLowerCase()===part.name.toLowerCase()),'Choose a different name for this part.');
  storage.setItem(key,JSON.stringify([part,...parts]));
 },remove(part){
  storage.setItem(key,JSON.stringify(read().filter(p=>p.kind!==part.kind||p.name!==part.name)));
 }};
}
