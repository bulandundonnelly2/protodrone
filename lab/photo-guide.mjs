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

export function guideFor(trait){
  const saved=trait?.notes?.photoGuide;
  return saved?.hidden===true?null:cleanGuide(saved)||cleanGuide(trait?.guide);
}
export function guidePoint(trait){
  const lines=guideFor(trait)?.lines;
  if(!lines)return null;
  const line=lines[0],i=Math.floor((line.length-1)/2),j=Math.ceil((line.length-1)/2);
  return {x:(line[i][0]+line[j][0])/2000,y:(line[i][1]+line[j][1])/2000};
}
export const guidePath=q=>'M'+q.map(([x,y])=>x+' '+y).join('L');
export function guideOverlay(lines){
  return `<svg class="pd-guide" aria-hidden="true" viewBox="0 0 1000 1000" preserveAspectRatio="none">${lines.map((q,i)=>
    `<path d="${guidePath(q)}" pathLength="1" style="animation-delay:${i*.12}s"/>`).join('')}</svg>`;
}
export function featureTitle(trait){
  return guideFor(trait)?.label||trait.quality;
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
export function abstractDiagram(guide,view,ids,aspect=1){
  // Uncalibrated source coordinates must retain the photo's aspect ratio.
  const source=guide?guide.lines.map(q=>q.map(([x,y])=>[x*aspect,y])):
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
