import {aircraft,measures,parameters,length,area} from './geometry.mjs';
import {extent,pathIds,reindex} from './comparison.mjs';
import {groupLabParts} from './component-paths.mjs';
import {components,resizeParts,sampleOutline,analyse} from './design-checks.mjs';
import {studies} from './studies.mjs';
import {sideProfile} from './photo-guide.mjs';

export function labPlan(paths){
  const grouped=groupLabParts(paths.map((p,i)=>({...p,id:i+1})));
  return {paths:grouped,samples:grouped.map(sampleOutline)};
}
export function studyControls(ctx){
  if(!ctx.study)return Object.keys(ctx.traits).map(key=>({
    key,...parameters[key],value:ctx.traits[key],part:studies[key].part
  }));
  const {study,trait,comparison,accepted}=ctx;
  const linked=pathIds(trait),parts=components(accepted.paths,accepted.samples);
  const controls=[],taken=new Set();
  // Never count a shared curve twice. The active reference has first claim.
  for(const t of [trait,...study.traits.filter(v=>v!==trait)]){
    const ids=pathIds(t);
    if(t.referenceId==='lab-kingfisher')for(const p of study.original){
      if(p.lab?.kind==='optic'&&study.original.some(q=>ids.has(q.id)&&q.dnaBatches?.[0]===p.dnaBatches?.[0]))ids.add(p.id);
    }
    const matches=[...ids].filter(id=>comparison.adjustable.has(id)&&!taken.has(id));
    if(!matches.length)continue;
    matches.forEach(id=>taken.add(id));
    controls.push({key:'trait-'+controls.length,ids:new Set(matches),part:t.quality,label:'Reference influence',
      trait:t,min:5,max:100,value:100,step:1,unit:'%'});
  }
  for(const g of parts.sort((a,b)=>Number(b.ids.some(id=>linked.has(id)))-Number(a.ids.some(id=>linked.has(id))))){
    const scale=g.paths[0].partScale||1;
    const min=Math.max(50,Math.ceil(40/scale)),max=Math.min(150,Math.floor(200/scale));
    if(min>=max||min>100||max<100)continue;
    controls.push({key:g.key,part:g.label,ids:new Set(g.ids),label:'Component size',value:100,min,max,step:1,unit:'%'});
  }
  return controls;
}
export function trial(ctx,controls,values){
  if(!ctx.study)return labPlan(aircraft(ctx.state.inputs,values));
  const {study,comparison}=ctx,weights=new Map(),scales=new Map();
  for(const c of controls){
    if(values[c.key]===100)continue;
    if(c.trait)for(const id of c.ids)weights.set(id,values[c.key]);
    else scales.set(c.key,values[c.key]);
  }
  const base=comparison.at(100,weights);
  const paths=scales.size?resizeParts(base,components(base),scales):base;
  if(paths===study.original)return {...ctx.accepted,dispose:null};
  return {paths,...study.build(paths,reindex(study.recipe,study.original,paths))};
}
export function metrics(ctx,view,control,stats=analyse(view,ctx.book)){
  if(!ctx.study){
    const m=measures(view.paths)[control.key];
    if(control.key==='dragonfly'||control.key==='honeycomb'){
      const focus=view.paths.filter(p=>control.key==='dragonfly'?
        p.lab.kind==='arm'||p.lab.kind==='opening'&&p.lab.part!=='deck':p.lab.part==='deck');
      const {cuts}=analyse({paths:focus,samples:focus.map(sampleOutline)},ctx.book);
      const stock=ctx.state.stock;
      m.push(['Est. stock removed',cuts.removed*stock.density*stock.thickness/1000,'g'],['Thinnest web',cuts.wall,'mm']);
    }
    return m;
  }
  const samples=view.samples.filter((q,i)=>control?.ids.has(view.paths[i].id)),box=extent(samples);
  const selected=view.paths.filter(p=>control?.ids.has(p.id));
  const unit=ctx.book.scale?'mm':'u',s=ctx.book.scale||1;
  const result=[];
  const blade=selected.find(p=>p.lab?.kind==='blade');
  const hull=selected.find(p=>p.lab?.kind==='hull');
  const groups=new Set(selected.filter(p=>['arm','deck','opening'].includes(p.lab?.kind)).map(p=>p.partGroup));
  const areaUnit=ctx.book.scale?'cm²':'u²',factor=s*s/(ctx.book.scale?100:1);
  if(groups.size){
    const scope=view.paths.filter(p=>groups.has(p.partGroup)&&p.lab);
    const {cuts}=analyse({paths:scope,samples:scope.map(sampleOutline)},ctx.book);
    result.push(['Net sheet area',(cuts.total-cuts.removed)*factor,areaUnit],
      ['Open fraction',cuts.total?100*cuts.removed/cuts.total:null,'%'],
      ['Thinnest web',cuts.wall==null?null:cuts.wall*s,unit]);
  }else if(blade&&blade.pts.length>blade.lab.edgeCount){
    const q=sampleOutline(blade);
    result.push(['First blade edge',length(q.slice(1,1+blade.lab.edgeCount))*s,unit],
      ['Blade plan area',area(q)*factor,areaUnit]);
  }else if(hull){
    const q=sampleOutline(hull),mid=(i,j)=>q[i].map((v,k)=>(v+q[j][k])/2);
    result.push(['Shoulder to tip',length([mid(6,13),mid(9,10)])*s,unit],['Tip width',length([q[9],q[10]])*s,unit]);
  }else if(samples.length){
    result.push(['Curve length',samples.reduce((v,q)=>v+length(q),0)*s,unit]);
  }
  const profile=sideProfile(view,control?.ids);
  if(profile)result.push(['Max. rise',Math.max(...profile.map(([,base,top])=>top-base))*s,unit],
    ['Attachment chord',profile.at(-1)[0]*s,unit]);
  else if(box)result.push(['Selected width',box.width*s,unit],['Selected length',box.length*s,unit]);
  result.push(['Overall width',stats.box?stats.box.w*s:null,unit]);
  if(stats.pair)result.push(['Rotor gap',stats.pair.gap*s,unit]);
  return result;
}
export function variantName(controls,values){
  return controls.map(c=>values[c.key]==null?c.part+' off':c.ids&&values[c.key]===100?'':c.part+' '+values[c.key]+c.unit)
    .filter(Boolean).join(' · ')||'Accepted sketch';
}
export function geometryKey(paths){
  let hash=2166136261;
  for(const p of paths)for(const c of JSON.stringify([p.kind,p.lab?.kind,p.pts,p.componentDepth,p.formIntent?.thickness])){
    hash=Math.imul(hash^c.charCodeAt(0),16777619);
  }
  return (hash>>>0).toString(16).padStart(8,'0');
}
export function resultsCSV(results){
  const cell=v=>{
    const s=String(v??'');
    const protectedText=/^\s*[=+@-]/.test(s)&&!/^[-+]?\d+(\.\d+)?$/.test(s)?"'"+s:s;
    return '"'+protectedText.replaceAll('"','""')+'"';
  };
  const keys=['date','design','variant','geometry','settings','metric','reading','unit','conditions'];
  return [keys,...results.map(row=>keys.map(k=>row[k]))].map(row=>row.map(cell).join(',')).join('\r\n');
}
