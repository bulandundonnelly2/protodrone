// A polyline belongs to one trait and to the uncropped source image. Use the
// same coordinate contract at the API boundary and when reopening a project.
export function cleanGuide(input){
  if(!Array.isArray(input?.lines))return null;
  const lines=[];
  for(const line of input.lines.slice(0,8)){
    if(!Array.isArray(line)||line.length<2||line.length>96)continue;
    if(!line.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&v>=0&&v<=1000)))continue;
    const q=line.map(p=>p.map(Math.round));
    if(q.some(([x,y])=>Math.hypot(x-q[0][0],y-q[0][1])>=4))lines.push(q);
  }
  if(!lines.length)return null;
  const short=s=>typeof s==='string'?s.trim().slice(0,58):'';
  return {label:short(input.label),rule:short(input.rule),lines};
}

// These checks can rule out an unusable outline. They cannot identify an
// animal or confirm that a line corresponds to a particular anatomical part.
export function guideIssue(guide,trait){
  if(!guide)return '';
  const points=guide.lines.flat(),xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const span=Math.hypot(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys));
  if(span<48)return 'The suggested trace covers too little of this photo.';
  const label=[guide.label,trait?.quality,trait?.feature,trait?.description].join(' ');
  const outline=/silhouette|contour|profile|triang|curved?|taper|outline|arched|rounded|\bfin\b|scallop|teardrop|serrat/i.test(label);
  // Include diagonal pointers. The perpendicular spread distinguishes a
  // straight axis from the two flanks of a silhouette at any rotation.
  const [x,y]=points[0];
  const [u,v]=points.reduce((a,b)=>Math.hypot(b[0]-x,b[1]-y)>Math.hypot(a[0]-x,a[1]-y)?b:a);
  const spread=Math.max(...points.map(([a,b])=>Math.abs((a-x)*(v-y)-(b-y)*(u-x))))/(Math.hypot(u-x,v-y)||1);
  if(outline&&spread<Math.max(6,span*.035))return 'The suggestion is a single line. It misses the outline.';
  return '';
}
export function suggestedGuide(input,trait){
  const guide=cleanGuide(input);
  return guideIssue(guide,trait)?null:guide;
}
export function traceReference(trait){
  const r=trait?.notes?.photoGuide?.reference;
  if(typeof r?.image!=='string'||r.image.length>2800000||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(r.image))return null;
  const str=s=>typeof s==='string'?s.slice(0,500):'';
  return {image:r.image,name:str(r.name),artist:str(r.artist),license:str(r.license),sourceUrl:str(r.sourceUrl)};
}
export function referenceQuery(ref,trait){
  const subject=ref?.english||ref?.scientific||'';
  const detail=(guideFor(trait)?.label||cleanGuide(trait?.guide)?.label||trait?.traceLabel||
    (trait?.kind==='Visual character'?trait.quality:'')||'').replace(/\b(silhouette|profile|contour|outline)\b/gi,'').trim();
  return (subject.toLowerCase().includes(detail.toLowerCase())?subject:[subject,detail].filter(Boolean).join(' ')).trim().slice(0,120);
}
export function guideFor(trait){
  const saved=trait?.notes?.photoGuide;
  if(saved?.hidden||saved?.reference&&!traceReference(trait))return null;
  return cleanGuide(saved)||suggestedGuide(trait?.guide,trait);
}
export function guidePoint(trait){
  const lines=guideFor(trait)?.lines;
  if(!lines)return null;
  const line=lines[0],i=Math.floor((line.length-1)/2),j=Math.ceil((line.length-1)/2);
  return {x:(line[i][0]+line[j][0])/2000,y:(line[i][1]+line[j][1])/2000};
}
export const guidePath=q=>'M'+q.map(([x,y])=>x+' '+y).join('L');
// Zoom about a point that keeps both ends in frame, even near a photo edge.
export function traceFocus(guide){
  const pts=guide.lines.flat();
  const bounds=[0,1].map(i=>{
    const values=pts.map(p=>p[i]/1000);
    return [Math.min(...values),Math.max(...values)];
  });
  const scale=Math.min(2.8,.68/Math.max(...bounds.map(([l,r])=>r-l)));
  if(scale<=1.1)return null;
  const origin=bounds.map(([l,r])=>Math.min(1,Math.max(0,((l+r)*scale/2-.5)/(scale-1))));
  return {scale,origin};
}
export function featureTitle(trait){
  return guideFor(trait)?.label||cleanGuide(trait?.guide)?.label||trait.traceLabel||trait.quality;
}
export function ruleTitle(trait){
  const guide=guideFor(trait);
  if(guide?.rule)return guide.rule;
  const description=[trait.feature,trait.quality,trait.translation].join(' ');
  if(/elongat|slender|longitudinal|long and narrow/i.test(description))return 'Follow the long axis';
  if(/taper|narrowing|pointed/i.test(description))return 'Reduce the section';
  if(/branch|vein|fork|radial/i.test(description))return 'Trace the branches';
  if(/layer|overlap/i.test(description))return 'Overlap the contours';
  if(/repeat|rhythm|segment|cell|rib/i.test(description))return 'Repeat the pattern';
  if(/symmetr|mirror|bilateral/i.test(description))return 'Mirror the profile';
  if(/curv|sweep|arch/i.test(description))return 'Follow the curve';
  return guide?'Simplify the outline':'Read the linked curves';
}

// Retain real corners while removing fine deviations. The result is a visual
// abstraction of a supplied line, never a measurement of the living subject.
export function simplify(q,tolerance){
  if(q.length<=2)return q;
  const [x,y]=q[0],[u,v]=q.at(-1),dx=u-x,dy=v-y;
  let index=0,largest=tolerance;
  for(let i=1;i<q.length-1;i++){
    const [a,b]=q[i];
    const t=Math.max(0,Math.min(1,((a-x)*dx+(b-y)*dy)/(dx*dx+dy*dy||1)));
    const distance=Math.hypot(a-x-t*dx,b-y-t*dy);
    if(distance>largest){largest=distance;index=i}
  }
  if(!index)return [q[0],q.at(-1)];
  return [...simplify(q.slice(0,index+1),tolerance).slice(0,-1),...simplify(q.slice(index),tolerance)];
}
export function sideProfile(view,ids){
  if(ids?.size!==1)return null;
  return view.group?.children.find(m=>m.userData.sideProfile&&m.userData.sourceIds?.some(id=>ids.has(id)))?.userData.sideProfile||null;
}
export function profileDiagram(profile,reveal){
  const root=profile.map(([x,z])=>[x,-z]),crest=profile.map(([x,,z])=>[x,-z]);
  const xs=crest.map(p=>p[0]),ys=[...root,...crest].map(p=>p[1]);
  const w=Math.max(...xs)-Math.min(...xs),h=Math.max(...ys)-Math.min(...ys),pad=Math.max(w,h,1)*.12;
  const box=[Math.min(...xs)-pad,Math.min(...ys)-pad,w+2*pad,h+2*pad].join(' ');
  return `<svg class="pd-plan pd-side" viewBox="${box}" role="img" aria-label="Side profile of the linked raised feature">
    <path d="${guidePath([...crest,...root.slice().reverse()])}Z" fill="#b6f46622"/>
    <path d="${guidePath(root)}" fill="none" vector-effect="non-scaling-stroke" stroke="#a0bab4" stroke-dasharray="3 2"/>
    <path d="${guidePath(crest)}" fill="none" vector-effect="non-scaling-stroke" stroke="#c6ff77" stroke-linecap="round" stroke-linejoin="round" ${reveal?'pathLength="1" class="pd-draw-link"':''}/></svg>`;
}
