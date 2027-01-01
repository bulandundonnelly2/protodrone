// All comparisons are derived on copies of the accepted sketch. Identities stay
// stable even when a detail disappears, including the interpretation recipe.
import {aircraft} from './geometry.mjs';
import {defaults} from './engineering.mjs';

export const pathIds=trait=>new Set([...(trait?.aiPathIds||[]),...(trait?.manualPathIds||[])]);
export function reindex(recipe,original,paths) {
  const byId=new Map(paths.map((p,i)=>[p.id,i]));
  const map=i=>byId.get(original[i]?.id);
  return {
    styles:(recipe?.styles||[]).map(s=>({...s,index:map(s.index)})).filter(s=>s.index!=null),
    volumeGroups:(recipe?.volumeGroups||[]).map(g=>({...g,indices:g.indices.map(map)}))
      .filter(g=>g.indices.every(i=>i!=null))
  };
}

// Recover the original lab's geometric change, keeping subsequent control-point
// edits as residuals. Match complete batches only. A deleted or moved path must
// never lead to subtracting a different part's adaptation.
function labOffsets(paths,records){
  const offsets=new Map();
  for(const {id,labState:s} of records){
    if(!s?.values||!s?.inputs||![9,10].includes(s.inputs.diameter))continue;
    const input={...defaults,diameter:s.inputs.diameter,spacing:s.inputs.spacing};
    if(!Number.isFinite(input.spacing))continue;
    const features=Object.fromEntries([s.focus,...(Array.isArray(s.pins)?s.pins:[])]
      .filter(k=>['dragonfly','honeycomb','kingfisher','owl'].includes(k)&&Number.isFinite(s.values[k]))
      .map(k=>[k,s.values[k]]));
    if(features.dragonfly!=null&&(!Number.isInteger(features.dragonfly)||features.dragonfly<3||features.dragonfly>10))continue;
    const batch=paths.filter(p=>p.lab&&p.dnaBatches?.[0]===id);
    const initial=aircraft(input,features).filter(p=>p.lab.kind!=='opening');
    // Retain the dense stations of the serrated edge at effectively zero amplitude.
    const base=aircraft(input,features.owl?{owl:1e-10}:{});
    const solid=batch.filter(p=>p.lab.kind!=='opening');
    if(solid.length!==initial.length||solid.some((p,i)=>p.lab.kind!==initial[i].lab.kind||
       p.pts.length!==initial[i].pts.length||p.pts.length!==base[i].pts.length))continue;
    solid.forEach((p,i)=>{
      if(!p.lab.trait&&p.lab.kind!=='optic')return;
      const delta=initial[i].pts.map((q,j)=>[q.x-base[i].pts[j].x,q.y-base[i].pts[j].y]);
      if(delta.some(([x,y])=>Math.hypot(x,y)>1e-6))offsets.set(p.id,delta);
    });
  }
  return offsets;
}

export function comparison(paths,records=[]){
  const deltas=labOffsets(paths,records),layers=new Set(),finishes=new Set(paths.filter(p=>p.finishAdaptation||p.finishAdaptations?.length||p.designIdentity).map(p=>p.id));
  for(const p of paths){
    if(p.lab?.kind==='opening' || p.bioLayer===true ||
       (!p.lab&&!p.surfaceGroup&&!p.partGroup&&p.provenanceVersion===2&&
        (p.visualRole==='motif'||(p.visualRole==='detail'&&p.inspirationKeys?.length))))layers.add(p.id);
    if(p.bioOffset?.length===p.pts.length&&p.bioOffset.some(([x,y])=>Math.hypot(x,y)>1e-5))deltas.set(p.id,p.bioOffset);
  }
  // Legacy and hand-drawn studies have no saved pre-morph silhouette.
  // When there are no independent features, compare curves against their
  // chords with 25% of the bow retained to keep closed surfaces open.
  const morphologies=new Set(paths.filter(p=>p.morphology?.strength>0||p.partDesign).map(p=>p.id));
  const curveOnly=!layers.size&&!deltas.size&&!finishes.size&&!morphologies.size;
  if(curveOnly){
    for(const p of paths){
      if(p.kind!=='bezier'||p.lab||p.formIntent?.type==='construction')continue;
      const [a,,,b]=p.pts;
      const delta=p.pts.map((q,i)=>[.75*(q.x-a.x-(b.x-a.x)*i/3),.75*(q.y-a.y-(b.y-a.y)*i/3)]);
      if(delta.some(([x,y])=>Math.hypot(x,y)>.01))deltas.set(p.id,delta);
    }
  }
  const enabled=!!(layers.size||deltas.size||finishes.size||morphologies.size);
  const explanation=!enabled?'There is no separable reference geometry in this sketch. The review shows your current design.':
    curveOnly?'No original reference offset was saved. The comparison reduces the bow of each Bézier curve by 75%, keeping its ends fixed.':
    [deltas.size?'At zero the original reference offsets are subtracted from the current curves.':'The underlying silhouette stays fixed.',
     layers.size?'Added features shrink towards their centres and disappear at zero.':'',
     finishes.size?'Surface finishes fade to the neutral material at zero.':'',morphologies.size?'Reference cross-sections and facets blend back to neutral geometry at zero.':'','100% is the accepted Studio design.'].filter(Boolean).join(' ');
  return {enabled,explanation,label:curveOnly?'Curve influence':(deltas.size||morphologies.size)?'Reference influence':'Feature size',
    adjustable:curveOnly?new Set():new Set([...deltas.keys(),...layers,...finishes,...morphologies]),
    at(value,weights){
      if(value===100&&!weights?.size)return paths;
      const fraction=p=>Math.max(0,Math.min(1,(weights?.get(p.id)??value)/100));
      return paths.filter(p=>fraction(p)||!layers.has(p.id)).map(p=>{
        const t=fraction(p);
        if(t===1)return p;
        if(p.lab?.kind==='stiffener')return {...p,lab:{...p.lab,height:Math.max(.5,p.lab.height*t)}};
        if(p.lab?.kind==='brace'){
          // Keep both ends tied to the moving arm stations in the preview.
          const side=Number(p.lab.part.slice(5));
          const shifts=[side,side+2].map(i=>{
            const arm=paths.find(a=>a.lab?.kind==='arm'&&a.lab.part==='arm'+i);
            const d=deltas.get(arm?.id);
            return [0,1].map(k=>((d?.[10]?.[k]||0)+(d?.[17]?.[k]||0))*.5*(1-fraction(arm||p)));
          });
          return {...p,pts:p.pts.map(({x,y},i)=>{
            const u=(i<17?i:i===34?0:33-i)/16;
            const shift=k=>shifts[0][k]*(1-u)+shifts[1][k]*u;
            return {x:x-shift(0),y:y-shift(1)};
          })};
        }
        if(p.lab?.form)p={...p,lab:{...p.lab,form:t?{...p.lab.form,amount:p.lab.form.amount*t}:undefined}};
        if(Number.isFinite(p.lab?.crown))p={...p,lab:{...p.lab,crown:p.lab.crown*t}};
        if(p.referenceGuard&&!t)p={...p,lab:{...p.lab,guard:false}};
        if(p.lab?.section==='tube')p={...p,lab:{...p.lab,section:t?'tube':'solid',nodeRise:(p.lab.nodeRise||0)*t,wall:4+(p.lab.wall-4)*t}};
        if(p.partDesign?.splay)p={...p,partDesign:{...p.partDesign,splay:p.partDesign.splay*t}};
        if(p.flexure)p={...p,flexure:p.flexure*t};
        if(p.baseFitting&&p.partDesign)p={...p,partDesign:t?{...p.partDesign,amount:p.baseFitting.amount*(1-t)+p.partDesign.amount*t}:p.baseFitting};
        else if(p.partDesign)p={...p,partDesign:{...p.partDesign,amount:p.partDesign.amount*t}};
        if(p.morphology&&morphologies.has(p.id))p={...p,morphology:{...p.morphology,strength:p.morphology.strength*t}};
        if(finishes.has(p.id)){p={...p};if(p.designIdentity){if(t)p.designIdentity={...p.designIdentity,strength:p.designIdentity.strength*t};else delete p.designIdentity;}if(p.finishAdaptation)p.finishAdaptation={...p.finishAdaptation,strength:p.finishAdaptation.strength*t};if(p.finishAdaptations)p.finishAdaptations=p.finishAdaptations.map(v=>({...v,strength:v.strength*t}));}
        const delta=deltas.get(p.id);
        if(delta)return {...p,...(weights?{bioOffset:delta.map(([x,y])=>[x*t,y*t])}:{}),pts:p.pts.map(({x,y},i)=>({x:x-delta[i][0]*(1-t),y:y-delta[i][1]*(1-t)}))};
        if(!layers.has(p.id))return p;
        if(p.spatial?.profile==='wedge')return {...p,spatial:{...p.spatial,height:p.spatial.height*t,thickness:p.spatial.thickness*t}};
        const n=p.pts.length, cx=p.pts.reduce((v,q)=>v+q.x,0)/n,cy=p.pts.reduce((v,q)=>v+q.y,0)/n;
        return {...p,pts:p.pts.map(({x,y})=>({x:cx+(x-cx)*t,y:cy+(y-cy)*t})),
          ...(p.spatial?{spatial:{...p.spatial,height:p.spatial.height*t}}:{})};
      });
    }
  };
}

export function extent(samples){
  let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity;
  for(const q of samples)for(const [x,y] of q){
    left=Math.min(left,x);right=Math.max(right,x);top=Math.max(top,y);bottom=Math.min(bottom,y);
  }
  if(!Number.isFinite(left))return null;
  return {left,right,top,bottom,width:right-left,length:top-bottom};
}

// Orthographic mesh projection. Fill the union of triangles once, irrespective
// of z order, mesh overlap or winding, using midpoint scanlines in plan.
export function footprint(group,rows=640){
  if(!group)return null;
  group.updateMatrixWorld(true);
  let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity,lo=Infinity,hi=-Infinity;
  const meshes=[];
  group.traverse(m=>{
    if(!m.isMesh||m.userData.fitting)return;
    const p=m.geometry.attributes.position,a=m.matrixWorld.elements,xy=[];
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getY(i),w=p.getZ(i);
      const x=a[0]*u+a[4]*v+a[8]*w+a[12], y=a[1]*u+a[5]*v+a[9]*w+a[13], z=a[2]*u+a[6]*v+a[10]*w+a[14];
      left=Math.min(left,x);right=Math.max(right,x);top=Math.max(top,y);bottom=Math.min(bottom,y);
      lo=Math.min(lo,z);hi=Math.max(hi,z);xy.push([x,y]);
    }
    meshes.push({xy,index:m.geometry.index?.array});
  });
  if(!Number.isFinite(left+right+top+bottom+lo+hi)||top<=bottom||right<=left)return null;
  const dy=(top-bottom)/rows,lines=Array.from({length:rows},()=>[]);
  const cut=(a,b,y)=>a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]);
  for(const {xy,index} of meshes){
    const get=i=>xy[index?index[i]:i];
    for(let i=0;i<(index?.length??xy.length);i+=3){
      let a=get(i),b=get(i+1),c=get(i+2);
      if(a[1]>b[1])[a,b]=[b,a];
      if(b[1]>c[1])[b,c]=[c,b];
      if(a[1]>b[1])[a,b]=[b,a];
      if(a[1]===c[1])continue;
      const start=Math.max(0,Math.ceil((a[1]-bottom)/dy-.5)),end=Math.min(rows,Math.ceil((c[1]-bottom)/dy-.5));
      for(let j=start;j<end;j++){
        const y=bottom+(j+.5)*dy,x0=cut(a,c,y),x1=y<b[1]?cut(a,b,y):cut(b,c,y);
        if(Math.abs(x1-x0)>1e-9)lines[j].push([Math.min(x0,x1),Math.max(x0,x1)]);
      }
    }
  }
  let area=0,moment=0;
  for(const line of lines){
    let edge=-Infinity;
    for(const [x0,x1] of line.sort((a,b)=>a[0]-b[0])){
      const x=Math.max(x0,edge);
      if(x1<=x)continue;
      area+=(x1-x)*dy;moment+=(x+x1)/2*(x1-x)*dy;edge=x1;
    }
  }
  if(!area)return null;
  return {width:right-left,length:top-bottom,height:hi-lo,area,coverage:100*area/((right-left)*(top-bottom)),
    offset:moment/area-(left+right)/2,meshes:meshes.length};
}
