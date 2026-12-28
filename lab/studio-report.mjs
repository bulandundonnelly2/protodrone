import {fittings} from './part-design.mjs';
import {extent,footprint,pathIds} from './comparison.mjs';
import {download} from './analysis.mjs';
import {studies} from './studies.mjs';

export const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
export const nameOf=ref=>ref?.english||ref?.name||'Studio study';
const format=n=>(Math.abs(n)<.005?0:n).toLocaleString('en-GB',{maximumFractionDigits:2});
const checkedLink=url=>{
  try{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}
};
export function credit(ref){
  if(!ref)return '';
  const link=checkedLink(ref.sourceUrl);
  return [esc(ref.name),esc(ref.artist),esc(ref.license),link&&'<a target="_blank" rel="noopener noreferrer" href="'+esc(link)+'">Original source ↗</a>'].filter(Boolean).join(' · ');
}
export function planView(data,selected=new Set(),{detail=false,pick=false,box,reveal=false,gear=false,highlight=true}={}){
  const entries=data.paths.map((p,i)=>({p,q:data.samples[i],active:selected.has(p.id)}))
    .filter(v=>v.q.length>1&&(!detail||v.active));
  const legs=gear?fittings(data.paths).filter(f=>f.kind==='skid'):[];
  const point=([x,y])=>[x-450,350-y];
  const bounds=box||extent([...entries.map(e=>e.q),...legs.map(f=>[...f.q,...(f.knees||[])].map(point))]);
  if(!bounds)return '<p class="pd-noplan">No plan geometry at this setting</p>';
  const {width:w,length:h,left,top}=bounds,pad=Math.max(w,h,1)*.07;
  const view=[left-pad,-top-pad,w+2*pad,h+2*pad].join(' ');
  const d=q=>'M'+q.map(([x,y])=>x.toFixed(2)+','+(-y).toFixed(2)).join('L');
  const fills=[],outlines=[],hits=[],surfaces=new Map();
  const supports=[];
  for(const f of legs){
    const c=highlight&&selected.size?'#c6ff77':'#bacac9';
    for(const [a,b] of [[0,1],[3,2]]){
      const knee=f.knees?.[a===0?0:1];
      const line=f.profiles?.[a===0?0:1]||(knee?[f.q[a],knee,f.q[b]]:[f.q[a],f.q[b]]);
      supports.push('<path fill="none" stroke="'+c+'" stroke-width="5" d="'+d(line.map(point))+'"/>');
      for(const [x,y] of knee?[knee,f.q[b]]:[f.q[b]])supports.push('<circle cx="'+(x-450)+'" cy="'+(y-350)+'" r="7" stroke="'+c+'" fill="#203632"/>');
    }
    if(!f.landing||f.landing==='floats')supports.push('<path stroke="'+c+'" stroke-width="5" d="'+d(f.q.slice(1,3).map(point))+'"/>');
  }
  for(const {p,q,active:selectedPath} of entries){
    const active=selectedPath&&!gear&&highlight;
    if(p.surfaceGroup){
      if(!surfaces.has(p.surfaceGroup))surfaces.set(p.surfaceGroup,[]);
      surfaces.get(p.surfaceGroup).push({p,q,active});
    }
    const guide=p.formIntent?.type==='construction'||p.lab?.kind==='sweep';
    const shape=d(q),c=active?'#c6ff77':guide?'#809898':'#bacac9';
    if(!guide&&!p.surfaceGroup&&Math.hypot(q[0][0]-q.at(-1)[0],q[0][1]-q.at(-1)[1])<.5){
      fills.push('<path d="'+shape+'Z" fill="'+(p.lab?.kind==='opening'?'#13201d':active?'#537b37':'#263733')+'"/>');
    }
    const trace=active&&!guide&&reveal?'pathLength="1" class="pd-draw-link"':'';
    outlines.push({active,markup:'<path d="'+shape+'" fill="none" vector-effect="non-scaling-stroke" stroke="'+c+'" stroke-width="'+(active?2.6:1.05)+'" '+(guide?'stroke-dasharray="5 4"':trace)+'/>'});
    if(pick)hits.push('<path data-curve="'+p.id+'" d="'+shape+'" stroke="transparent" fill="none" vector-effect="non-scaling-stroke" stroke-width="12"><title>Path '+p.id+'</title></path>');
  }
  for(const group of surfaces.values()){
    if(group.length!==group[0].p.surfaceCount)continue;
    group.sort((a,b)=>a.p.surfaceOrder-b.p.surfaceOrder);
    const q=group.flatMap(({q,p},i)=>p.surfaceJoin==='strip'&&i?q.slice().reverse():q);
    fills.unshift('<path d="'+d(q)+'Z" fill="'+(group.some(x=>x.active)?'#436134':'#24322f')+'"/>');
  }
  return '<svg class="pd-plan" viewBox="'+view+'" role="img" aria-label="'+(highlight&&selected.size?'Studio plan with selected curves highlighted':'Studio plan')+'" stroke-linecap="round" stroke-linejoin="round">'+
    fills.join('')+outlines.sort((a,b)=>a.active-b.active).map(a=>a.markup).join('')+supports.join('')+hits.join('')+'</svg>';
}

export function testFor(trait){
  const s=studies[String(trait?.referenceId||'').replace(/^lab-/,'')];
  if(s?.test&&s.part===trait.quality)return s.test;
  const q=trait?.quality||'';
  if(trait?.kind==='Visual character')return 'Compare the two silhouettes at the same scale without labels. Ask reviewers to identify the reference feature and record which curves they choose.';
  if(/strength|lightweight|structur|stiff/i.test(q))return 'Use equal-span specimens with the same material, supports and load. Record mass, tip deflection and twist, then compare stiffness per unit mass.';
  if(/noise|sound/i.test(q))return 'Compare spectra at equal measured thrust and identical microphone positions. Log background noise, power and uncertainty.';
  if(/aero|speed/i.test(q))return 'Compare both shapes at the same scale, flow speed and incidence. Measure lift and drag over a common range of angles and report the reference area used.';
  if(/energy|efficien/i.test(q))return 'Hold payload, battery and duty cycle fixed. Compare electrical energy over repeated runs and record variability.';
  if(/agility|stability/i.test(q))return 'Use the same mass distribution and control settings. Compare peak angular displacement and settling time under a repeatable disturbance.';
  return 'Select one measurable outcome for this feature. Hold size, material and loading constant, vary just the linked feature and repeat the comparison. Define an acceptance limit before testing.';
}

export function description(t){
  return [['Observation',t.feature],['Design translation',t.translation],['Reasoning',t.explanation],['Uncertainty',t.caveat],
    ['Your observation',t.notes?.observation],['Your hypothesis',t.notes?.hypothesis]].filter(([,v])=>v)
    .map(([k,v])=>'<h3>'+k+'</h3><p>'+esc(v)+'</p>').join('');
}
export function measurements(data){
  if(!('footprint' in data))data.footprint=footprint(data.group);
  return data.footprint;
}
function table(a,b,scale,enabled){
  const mesh=!!a&&!!b;
  if(!mesh)return '<p>Solid measurements require a reconstructed model for both views. Review the drawn paths in Plan or return to Studio to rebuild the form.</p>';
  const unit=scale?'mm':'u',k=scale||1;
  const rows=[['Width', 'width',k,unit],['Length','length',k,unit],['Height','height',k,unit],
    ['Projected area ≈','area',k*k,unit+'²'],['Envelope filled','coverage',1,'%'],['Lateral area offset','offset',k,unit]];
  if(a.linked!=null)rows.push(['Linked curves','linked',k,unit]);
  return '<table><thead><tr><th>Geometry</th>'+(enabled?'<th>Baseline</th><th>Review</th><th>Change</th>':'<th>Studio design</th>')+'</tr></thead><tbody>'+
    rows.map(([label,key,m,u])=>{
      const v=a[key]*m,w=b[key]*m,delta=w-v;
      if(!enabled)return '<tr><td>'+label+' ('+u+')</td><td>'+format(w)+'</td></tr>';
      return '<tr><td>'+label+' ('+u+')</td><td>'+format(v)+'</td><td>'+format(w)+'</td><td>'+(delta>.005?'+':'')+format(delta)+(key==='coverage'?' pp':'')+'</td></tr>';
    }).join('')+'</tbody></table>';
}
export function engineering(study,comparison,baseline,current,accepted,trait,width){
  const links=pathIds(trait);
  const withLinks=data=>{
    const info=measurements(data);
    if(!info||!links.size)return info;
    let linked=0;
    data.paths.forEach((p,i)=>{
      if(!links.has(p.id))return;
      const q=data.samples[i];
      for(let j=1;j<q.length;j++)linked+=Math.hypot(q[j][0]-q[j-1][0],q[j][1]-q[j-1][1]);
    });
    return {...info,linked};
  };
  const a=withLinks(baseline),b=withLinks(current),approved=measurements(accepted);
  const factor=width&&approved?width/approved.width:null;
  const box=extent([...baseline.samples,...current.samples]);
  const drawing=(data,name)=>'<div class="pd-technical"><span class="pd-mono">'+name+'</span>'+planView(data,pathIds(trait),{box})+'</div>';
  const missing=data=>data.paths.filter(p=>!data.solidIds.has(p.id)&&p.lab?.kind!=='sweep'&&p.formIntent?.type!=='construction');
  const lost=missing(current);
  const intro='<h3>'+esc(trait.quality)+'</h3><p>'+esc(comparison.explanation)+'</p>';
  const diagrams='<div class="pd-compare">'+(comparison.enabled?drawing(baseline,'Baseline · 0%'):'')+drawing(current,comparison.enabled?'Review · '+current.percent+'%':'Studio design')+'</div>';
  const metrics=table(a,b,factor,comparison.enabled);
  const count=study.original.length+' accepted paths · '+pathIds(trait).size+' linked to this trait';
  const note='<p>'+count+'. '+(factor?'The accepted width is assumed to be '+format(width)+' mm. The same scale applies to both models.':'Values use uncalibrated drawing units (u).')+
    (current.group?.children.some(m=>m.userData.fitting)?' Measurements exclude the optional component fittings.':'')+'</p>';
  const warning=[study.notice, current.group&&lost.length?lost.length+' paths in this view have no direct solid match. Check path IDs '+lost.slice(0,12).map(p=>p.id).join(', ')+(lost.length>12?'…':'')+'.':''].filter(Boolean).join(' ');
  const details=(links.size?'<p>The linked curve measurement adds the sampled plan lengths for this feature, including outlines and sketch-only paths. It measures the drawing and cannot determine material use.</p>':'')+'<p>Plans show source curves at the same scale. The table measures the underlying sculpt, including explicit blade outlines. Component preview details such as fittings and inferred blades are excluded. Construction lines and empty sweep circles do not add area.</p>'+
    '<p>Width, length and height follow the sketch axes. Projected area is the union of mesh triangles seen from above, sampled across 640 rows. Overlap counts once. Coverage divides that area by width × length. Changes in coverage are in percentage points (pp).</p>'+
    '<p>The lateral offset measures the projected area centroid from the middle of the width envelope. Positive is right. Mass distribution, aerodynamic centre, lift, endurance and strength require independent inputs and tests.</p>';
  return {intro,diagrams,metrics,note,details,warning:warning?'<div class="pd-warning">'+esc(warning)+'</div>':'',
    test:'<h3>Test the hypothesis</h3><p>'+esc(testFor(trait))+'</p>',calibratable:!!approved};
}

export function exportReport(study,review,trait){
  const images=new Set();
  const content=study.traits.map(t=>{
    const ref=study.refs.get(t.referenceId);
    const photo=ref?.image?.startsWith('data:image/')&&!images.has(t.referenceId)?'<figure><img alt="" src="'+esc(ref.image)+'"><figcaption>'+credit(ref)+'</figcaption></figure>':'';
    images.add(t.referenceId);
    return '<section>'+photo+'<h2>'+esc(nameOf(ref))+' · '+esc(t.quality)+'</h2>'+description(t)+
      '<p>Linked path IDs · '+([...pathIds(t)].join(', ')||'None recorded')+'</p></section>';
  }).join('');
  const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(study.title)+' · ProtoDrone</title>'+
    '<style>body{font:15px/1.55 system-ui;color:#18332c;max-width:940px;margin:auto;padding:4vw}h1,h2,h3{line-height:1.18}h3{margin-bottom:4px}p{margin-top:0;white-space:pre-wrap;overflow-wrap:anywhere}section{border-top:1px solid #abb;margin-top:2rem;padding-top:1rem}.pd-compare{display:flex;gap:1rem}.pd-technical{flex:1;background:#16201e;color:#e1ffa1;padding:12px;border-radius:10px;print-color-adjust:exact}svg{display:block;width:100%;height:200px}table{width:100%;border-collapse:collapse;margin:1rem 0}td,th{text-align:right;padding:8px 3px;border-bottom:1px solid #adb}td:first-child,th:first-child{text-align:left}.pd-warning{color:#984711}figure{margin:0}img{width:100%;max-height:360px;object-fit:contain}figcaption{font-size:12px}figure,table,.pd-compare{break-inside:avoid}@media(max-width:550px){.pd-compare{display:block}table{font-size:12px}}</style><body>'+
    '<b>PROTODRONE / STUDIO REVIEW</b><h1>'+esc(study.title)+'</h1><p>Concept geometry · '+esc(study.metadata.stage)+' · '+new Date().toISOString().slice(0,10)+'</p>'+
    review.intro+review.diagrams+review.metrics+review.note+review.warning+review.details+review.test+
    (study.notes?'<h3>Study notes</h3><p>'+esc(study.notes)+'</p>':'')+content+'</body></html>';
  download(html,'text/html;charset=utf-8','ProtoDrone-studio-review.html');
}
