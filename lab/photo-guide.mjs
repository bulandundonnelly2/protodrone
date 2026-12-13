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
export function guideOverlay(lines){
  return `<svg class="pd-guide" aria-hidden="true" viewBox="0 0 1000 1000" preserveAspectRatio="none">${lines.map((q,i)=>
    `<path d="${guidePath(q)}" pathLength="1" style="animation-delay:${i*.12}s"/>`).join('')}</svg>`;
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
function toFrame(lines){
  const pts=lines.flat(),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
  const l=Math.min(...xs),t=Math.min(...ys),w=Math.max(...xs)-l,h=Math.max(...ys)-t;
  const k=Math.min(288/(w||1),124/(h||1));
  return lines.map(q=>q.map(([x,y])=>[+(160+(x-l-w/2)*k).toFixed(2),+(80+(y-t-h/2)*k).toFixed(2)]));
}
export function sideProfile(view,ids){
  if(ids?.size!==1)return null;
  return view.group?.children.find(m=>m.userData.sideProfile&&m.userData.sourceIds?.some(id=>ids.has(id)))?.userData.sideProfile||null;
}
export function profileDiagram(profile,reveal){
  const [root,crest]=toFrame([profile.map(([x,z])=>[x,-z]),profile.map(([x,,z])=>[x,-z])]);
  return `<svg class="pd-plan pd-side" viewBox="0 0 320 160" role="img" aria-label="Side profile of the linked raised feature">
    <path d="${guidePath([...crest,...root.slice().reverse()])}Z" fill="#b6f46622"/>
    <path d="${guidePath(root)}" fill="none" stroke="#a0bab4" stroke-dasharray="3 2"/>
    <path d="${guidePath(crest)}" fill="none" stroke="#c6ff77" stroke-linecap="round" stroke-linejoin="round" ${reveal?'pathLength="1" class="pd-draw-link"':''}/></svg>`;
}
export function abstractDiagram(guide,view,ids,aspect=1){
  // Uncalibrated source coordinates must retain the photo's aspect ratio.
  const profile=sideProfile(view,ids);
  const source=guide?guide.lines.map(q=>q.map(([x,y])=>[x*aspect,y])):
    profile?[profile.map(([x,,z])=>[x,-z])]:
    view.samples.filter((q,i)=>ids.has(view.paths[i].id)&&q.length>1).slice(0,16)
      .map(q=>q.filter((_,i)=>i%Math.max(1,Math.ceil(q.length/90))===0||i===q.length-1).map(([x,y])=>[x,-y]));
  if(!source.length)return '<div class="wb-no-photo">Choose a feature and link it to your sketch.</div>';
  const lines=toFrame(source);
  const simple=lines.map(q=>simplify(q,4));
  const path=q=>`<path d="${guidePath(q)}" pathLength="1"/>`;
  const nodes=simple.flat().map(([x,y])=>`<circle cx="${x}" cy="${y}" r="2.3"/>`).join('');
  return `<svg class="wb-principle pd-abstract" role="img" aria-label="${guide?'Photo trace reduced to key points':'Key points from linked sketch curves'}" viewBox="0 0 320 160">
    <g class="pd-raw">${lines.map(path).join('')}</g><g class="pd-rule">${simple.map(path).join('')}${nodes}</g></svg>`;
}
