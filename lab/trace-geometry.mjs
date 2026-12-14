import {isStudy} from './trace-study.mjs';
import {guidePath,sideProfile} from './photo-guide.mjs';

const size=32;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const mean=q=>[0,1].map(k=>q.reduce((s,p)=>s+p[k],0)/q.length);
const sub=(p,c)=>[p[0]-c[0],p[1]-c[1]];
export const drawingLines=study=>study.guide.lines.map(q=>q.map(([x,y])=>[x*study.aspect,y]));

// Resampling only establishes corresponding distances. The displayed line
// remains the original polyline, moved by one rigid rotation and uniform scale.
function sample(q){
  const lengths=[0];
  for(let i=1;i<q.length;i++)lengths.push(lengths[i-1]+distance(q[i-1],q[i]));
  const length=lengths.at(-1);
  if(!Number.isFinite(length)||length<.01)return null;
  let j=1;
  const pts=Array.from({length:size},(_,i)=>{
    const d=i*length/(size-1);
    while(j<q.length-1&&lengths[j]<d)j++;
    const t=(d-lengths[j-1])/(lengths[j]-lengths[j-1]||1);
    return q[j].map((v,k)=>q[j-1][k]+t*(v-q[j-1][k]));
  });
  const centre=mean(pts),local=pts.map(p=>sub(p,centre));
  const energy=local.reduce((s,[x,y])=>s+x*x+y*y,0);
  const chord=distance(pts[0],pts.at(-1))/length;
  return {q,local,length,centre,energy,chord};
}
function match(a,b){
  if(!a.energy||!b.energy||Math.abs(a.chord-b.chord)>.23)return null;
  let best=null;
  for(const order of [b.local,[...b.local].reverse()]){
    let dot=0,cross=0;
    for(let i=0;i<size;i++){
      const [x,y]=a.local[i],[u,v]=order[i];
      dot+=x*u+y*v;cross+=x*v-y*u;
    }
    const scale=Math.hypot(dot,cross)/a.energy;
    if(scale<.00001)continue;
    const error=Math.sqrt(Math.max(0,1-scale*scale*a.energy/b.energy));
    if(error>.19||best&&error>=best.error)continue;
    const residual=a.local.map(([x,y],i)=>distance([(x*dot-y*cross)/a.energy,(y*dot+x*cross)/a.energy],order[i]));
    if(Math.max(...residual)>.12*b.length)continue;
    best={scale,angle:Math.atan2(cross,dot)*180/Math.PI,from:a.centre,to:b.centre,error,line:a.q};
  }
  return best;
}

// A shared trait is necessary but insufficient. Never search the rest of
// the airframe to manufacture a visual match or fit a tiny fragment.
export function alignContour(study,view,ids){
  if(!isStudy(study)||!study.guide||!ids?.size)return null;
  const traces=drawingLines(study).map(sample).filter(Boolean);
  const longest=Math.max(...traces.map(t=>t.length));
  const candidates=[];
  view.paths.forEach((p,i)=>{
    if(!ids.has(p.id)||p.formIntent?.type==='construction'||p.lab?.kind==='sweep')return;
    const profile=sideProfile(view,new Set([p.id]));
    const line=profile?profile.map(([x,,z])=>[x,-z]):view.samples[i]?.map(([x,y])=>[x,-y]);
    const b=line?.length>1&&sample(line);
    if(!b)return;
    for(const a of traces){
      if(a.length<longest*.4||a.length<55)continue;
      const fit=match(a,b);
      if(fit)candidates.push({...fit,id:p.id,profile,length:b.length});
    }
  });
  const maxLength=Math.max(...candidates.map(c=>c.length));
  return candidates.filter(c=>c.length>=.2*maxLength).sort((a,b)=>a.error-b.error)[0]||null;
}
export function frame(lines,width,height){
  const pts=lines.flat(),x=pts.map(p=>p[0]),y=pts.map(p=>p[1]);
  const l=Math.min(...x),r=Math.max(...x),t=Math.min(...y),b=Math.max(...y);
  const scale=Math.min(width*.8/(r-l||1),height*.74/(b-t||1));
  return {scale,x:width/2-scale*(l+r)/2,y:height/2-scale*(t+b)/2};
}
// Geometry is derived from the traced image-space points, never generated
// as a claimed biological measurement. Keep it separate from editable contours.
export function geometryGuides(lines){
  const pts=lines.flat();
  if(pts.length<4)return null;
  const c=mean(pts);let xx=0,xy=0,yy=0;
  for(const [x,y] of pts){const u=x-c[0],v=y-c[1];xx+=u*u;xy+=u*v;yy+=v*v}
  if(xx+yy<1||Math.hypot(xx-yy,2*xy)/(xx+yy)<.20)return null;
  const angle=.5*Math.atan2(2*xy,xx-yy),u=[Math.cos(angle),Math.sin(angle)],v=[-u[1],u[0]];
  const project=(p,axis)=>p.reduce((s,x,i)=>s+(x-c[i])*axis[i],0);
  const a=pts.map(p=>project(p,u)),b=pts.map(p=>project(p,v));
  const lo=Math.min(...a),hi=Math.max(...a),span=hi-lo;
  if(span<40)return null;
  const point=(a,b)=>[c[0]+u[0]*a+v[0]*b,c[1]+u[1]*a+v[1]*b];
  const width=Math.min(span*.14,Math.max(...b)-Math.min(...b));
  const ticks=[lo,hi].map(t=>[point(t,-width*.35),point(t,width*.35)]);
  return {axis:[point(lo,0),point(hi,0)],ticks,angle:Math.round(angle*180/Math.PI),label:point(lo+span*.55,-Math.min(35,width*.6))};
}
export function studyArt(study){
  if(!isStudy(study))return '';
  const w=1000*study.aspect,lines=study.guide?drawingLines(study):[];
  const g=geometryGuides(lines);
  return `<div class="wb-plate wb-synthetic">
    <img alt="AI-generated feature study" src="${study.image}">
    ${!lines.length?'':`<svg class="pd-guide" aria-hidden="true" viewBox="0 0 ${w} 1000">
    <g class="ts-lines">${lines.map(q=>`<path d="${guidePath(q)}" pathLength="1"/>`).join('')}
    </g>${g?`<g class="ts-geometry"><polyline points="${g.axis.map(p=>p.join(',')).join(' ')}"/>${g.ticks.map(q=>`<polyline points="${q.map(p=>p.join(',')).join(' ')}"/>`).join('')}<text x="${g.label[0]}" y="${g.label[1]}">Axis ${g.angle}°</text></g>`:''}</svg>`}
    </div>`;
}
export function liftedTransform(study){
  const {x,y,scale}=frame(drawingLines(study),1000*study.aspect,1000);
  return 'translate('+x+'px,'+y+'px) scale('+scale+')';
}
export function placeContour(svg,match){
  if(!svg||!match)return;
  const layer=document.createElementNS(svg.namespaceURI,'g');
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',guidePath(match.line));path.setAttribute('class','ts-overlay');
  path.setAttribute('vector-effect','non-scaling-stroke');
  layer.append(path);svg.append(layer);
  const [cx,cy]=match.from,[u,v]=match.to;
  const transform=(a,b,s,angle)=>'translate('+a+'px,'+b+'px) rotate('+angle+'deg) scale('+s+') translate('+(-cx)+'px,'+(-cy)+'px)';
  const end=transform(u,v,match.scale,match.angle);
  layer.style.transform=end;
}
