import {isStudy} from './trace-study.mjs';
import {guidePath,sideProfile,simplify} from './photo-guide.mjs';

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
export function studyArt(study){
  if(!isStudy(study))return '';
  const w=1000*study.aspect,lines=study.guide?drawingLines(study):[];
  const points=lines.flatMap(q=>simplify(q,16));
  return `<div class="wb-plate wb-synthetic">
    <img alt="AI-generated feature study" src="${study.image}">
    ${!lines.length?'':`<svg class="pd-guide" aria-hidden="true" viewBox="0 0 ${w} 1000">
    <g class="ts-lines">${lines.map((q,i)=>`<path d="${guidePath(q)}" pathLength="1" style="animation-delay:${i*.12}s"/>`).join('')}
    ${points.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="6"/>`).join('')}</g></svg>`}
    </div>`;
}
export function liftContour(image,study,animate){
  const g=image.querySelector('.ts-lines');
  if(!g)return;
  const {x,y,scale}=frame(drawingLines(study),1000*study.aspect,1000);
  const end='translate('+x+'px,'+y+'px) scale('+scale+')';
  g.style.transform=end;
  if(animate)g.animate?.([{transform:'translate(0px,0px) scale(1)'},{transform:end}],
    {duration:1000,easing:'cubic-bezier(.22,.7,.2,1)'});
}
export function placeContour(svg,match,study,animate){
  if(!svg||!match)return;
  const {x,y,width:w,height:h}=svg.viewBox.baseVal;
  const layer=document.createElementNS(svg.namespaceURI,'g');
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',guidePath(match.line));path.setAttribute('class','ts-overlay');
  path.setAttribute('vector-effect','non-scaling-stroke');
  layer.append(path);svg.append(layer);
  const [cx,cy]=match.from,[u,v]=match.to;
  const transform=(a,b,s,angle)=>'translate('+a+'px,'+b+'px) rotate('+angle+'deg) scale('+s+') translate('+(-cx)+'px,'+(-cy)+'px)';
  const end=transform(u,v,match.scale,match.angle);
  layer.style.transform=end;
  if(!animate)return;
  const box=svg.getBoundingClientRect(),k=Math.min(box.width/w,box.height/h);
  if(!k)return;
  const f=frame(drawingLines(study),1000*study.aspect,1000);
  const ratio=Math.min(box.width/(1000*study.aspect),box.height/1000)/k;
  const start=transform(x+w/2+(cx*f.scale+f.x-500*study.aspect)*ratio,
    y+h/2+(cy*f.scale+f.y-500)*ratio,f.scale*ratio,0);
  layer.animate?.([{transform:start},{transform:end}],{duration:1550,easing:'cubic-bezier(.38,0,.12,1)'});
}
