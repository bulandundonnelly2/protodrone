// A component is a group of ordinary editable paths. No reference name,
// photograph, prompt or selected study is needed to reconstruct it.
import {aircraft} from './geometry.mjs';
import {defaults} from './engineering.mjs';

const mark = (paths,type,group=paths[0].id) => {
  for(const p of paths) Object.assign(p,{partType:type,partGroup:group,partScale:1,partAngle:0});
};

// Give the existing outline symbols the same handles as parts placed by hand.
// Recognise older files by their path semantics within a single generated batch.
// Do not convert arbitrary lines, user surface intents or biological accents.
export function groupComponents(paths){
  const batches=new Map();
  for(const p of paths){
    if(p.lab||p.formIntent||p.partGroup!=null||p.spatial||p.bioLayer||p.inspirationKeys?.length)continue;
    const key=p.dnaBatches?.[0]??'new';
    if(!batches.has(key))batches.set(key,[]);
    batches.get(key).push(p);
  }
  for(const batch of batches.values()){
    if(!batch.some(p=>p.surfaceRole==='body'&&p.surfaceCount===4))continue;
    const groups=new Map();
    for(const p of batch){
      if(!p.surfaceGroup)continue;
      if(!groups.has(p.surfaceGroup))groups.set(p.surfaceGroup,[]);
      groups.get(p.surfaceGroup).push(p);
    }
    for(const g of groups.values()){
      const p=g[0];
      if(p.surfaceCount!==g.length)continue;
      const after=batch.indexOf(g.at(-1))+1;
      if(p.surfaceRole==='shell'){
        const lines=batch.slice(after,after+2);
        const ribs=lines[0]?.kind==='bezier'&&lines[1]?.kind==='line'&&
          lines.every(v=>v.visualRole==='detail')?lines:[];
        mark([...g,...ribs],'fin');
      }
      if(p.surfaceRole==='body'){
        const seam=batch[after+1];
        mark(seam?.kind==='bezier'&&seam.visualRole==='detail'?[...g,seam]:g,'body');
      }
      if(p.surfaceRole==='frame')mark(g,'beam');
    }
    for(const [i,p] of batch.entries()){
      if(p.visualRole==='pod'&&p.kind==='ellipse')mark([p],'pusher');
      if(p.visualRole==='detail'&&p.kind==='line'&&p.pts.length===7)mark([p],'hatch');
      if(p.visualRole==='detail'&&p.kind==='ellipse')mark([p],'optic');
      if(p.visualRole!=='ring'||p.partGroup!=null)continue;
      const [,b,c,d]=batch.slice(i,i+4);
      if(b?.visualRole==='ring'&&c?.visualRole==='hub')mark([p,b,c],'fan');
      if(b?.visualRole==='hub'&&c?.surfaceRole==='blade'&&c.surfaceGroup&&c.surfaceGroup===d?.surfaceGroup)
        mark([p,b,c,d],'rotor');
    }
  }
  return paths;
}

// These are the actual curves used by the Lab. The full layout can be
// constructed in Studio, or its components can be placed independently.
const family={labDrive:'motor1',labArm:'arm0',labBody:'hull',labDeck:'deck',labCamera:'optic'};
export const isLabPart=type=>Object.hasOwn(family,type);
function typeOf(p){
  return p.lab.assembly?'labDrive':p.lab.kind==='bridge'||p.lab.kind==='brace'||p.lab.kind==='arm'||(p.lab.kind==='opening'&&p.lab.part!=='deck')?'labArm':
    p.lab.kind==='deck'?'labDeck':p.lab.kind==='hull'?'labBody':'labCamera';
}
export function groupLabParts(paths){
  const groups=new Map();
  for(const p of paths){
    if(!p.lab||p.partGroup!=null)continue;
    const key=JSON.stringify([p.dnaBatches?.[0],p.lab.assembly||p.lab.part||p.lab.kind]);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(p);
  }
  for(const g of groups.values())mark(g,typeOf(g[0]));
  return paths;
}

export function framePaths(id,cells=6){
  const n=Math.max(3,Math.min(10,Math.round(cells)||6));
  const paths=aircraft(defaults,{dragonfly:n});
  for(const p of paths)Object.assign(p,{id:id(),inspirationKeys:[],provenanceVersion:2});
  return groupLabParts(paths);
}

export function componentPaths(type,id,cells){
  const key=family[type];
  if(!isLabPart(type))return [];
  const out=framePaths(()=>0,cells).filter(p=>(p.lab.assembly||p.lab.part||p.lab.kind)===key);
  for(const p of out)p.id=id();
  mark(out,type);
  const pts=out.flatMap(p=>p.pts),xs=pts.map(v=>v.x),ys=pts.map(v=>v.y);
  const x=(Math.min(...xs)+Math.max(...xs))/2, y=(Math.min(...ys)+Math.max(...ys))/2;
  for(const p of out){
    p.pts=p.pts.map(v=>({x:v.x-x,y:v.y-y}));
    if(p.lab.part)p.lab.part='user-arm-'+p.partGroup;
    if(p.lab.assembly)p.lab.assembly='user-motor-'+p.partGroup;
  }
  return out;
}

// Ellipse handles store the two corners of an axis-aligned box. When rotating
// circular symbols rotate the centre, never the diagonal (which collapses at 45°).
export function transformPath(p,transform,ratio=1){
  if(p.kind!=='ellipse')return p.pts.map(transform);
  const [a,b]=p.pts,x=(a.x+b.x)/2,y=(a.y+b.y)/2,c=transform({x,y});
  return p.pts.map(v=>({x:c.x+(v.x-x)*ratio,y:c.y+(v.y-y)*ratio}));
}

// Shared endpoints are one joint. Dragging a control handle should not
// inadvertently open the outline and drop the entire surface in Sculpt.
export function moveHandle(paths,path,index,point){
  const end=index===0||index===path.pts.length-1;
  if(end&&(path.lab||path.partGroup!=null)){
    const old=path.pts[index];
    for(const p of paths){
      if(p!==path&&(!path.surfaceGroup||p.surfaceGroup!==path.surfaceGroup||p.partGroup!==path.partGroup))continue;
      for(const j of [0,p.pts.length-1]){
        const q=p.pts[j];
        if(Math.hypot(q.x-old.x,q.y-old.y)<.01)p.pts[j]={...point};
      }
    }
  }
  path.pts[index]=point;
}
