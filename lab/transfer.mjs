import {esc,credit as referenceCredit,nameOf,planView,testFor} from './studio-report.mjs';
import {credit} from './layout.mjs';
import {studies} from './studies.mjs';
import {abstractDiagram,guideOverlay,guideFor,ruleTitle,featureTitle,guideIssue,cleanGuide,traceReference} from './photo-guide.mjs';
import {pathIds} from './comparison.mjs';

// Illustrated anatomical guides on the bundled photographs. Coordinates are
// local to the original image, never inferred from an uploaded photograph.
const traces={
  dragonfly:['0 0 680 453',
    'M357 178C395 160 425 154 463 149L494 144Q545 128 568 127L590 125 M357 185Q399 173 447 161L498 152L567 133 M357 191C411 182 465 176 529 152L588 136 M358 204L457 204C502 198 550 184 589 163Q630 142 611 131L590 125 M380 169L384 180L388 187L385 203 M401 162L405 174L410 183L413 203 M421 157L425 166L429 180L436 204 M443 152L446 161L450 176L459 204 M467 149L469 158L473 170L484 199 M493 144L496 153L500 163L513 191 M522 137L526 145L530 153L543 182 M549 130L553 137L558 145L572 170'],
  owl:['0 0 330 247','M176 96Q192 78 215 70Q238 58 242 39Q245 23 224 21Q198 17 175 29Q148 43 130 59'],
  kingfisher:['0 0 330 220','M158 74Q135 77 121 88L87 141Q109 118 126 102Q138 93 157 90M87 141L120 97L148 80'],
  honeycomb:['0 0 340 259','M205 55L220 46L237 54L238 74L221 83L204 74Z M237 54L253 45L270 54L270 74L254 83L238 74 M221 83L221 102L238 111L255 102L254 83 M270 74L287 84L287 102L271 111L255 102 M220 46L219 28L236 18L253 27L253 45 M253 27L270 19L286 28L286 46L270 54']
};
const principles={
  dragonfly:['Connect the rails','M18 25L302 42M18 115L302 98M24 26L72 112L119 31L166 107L212 37L258 101L300 42'],
  owl:['Repeat along an edge','M14 81H55'+Array.from({length:10},()=>'q5 -36 10 0t10 0').join('')+'H306 M14 112Q180 88 306 106'],
  kingfisher:['Narrow the profile','M10 15L106 22L214 44L310 64L310 76L214 96L106 118L10 125M10 70H310'],
  honeycomb:['Share cell walls',Array.from({length:9},(_,i)=>{
    const x=60+50*(i%5)+(i>4?25:0),y=i>4?91:48;
    return 'M'+x+' '+(y-29)+'l25 14v29l-25 14-25-14v-29Z';
  }).join(' ')]
};
export function narrative(ctx){
  if(!ctx.study){
    const key=ctx.state.focus,s=studies[key];
    return {...s,key,pin:s.anchor,credit:credit(s),rule:principles[key][0]};
  }
  const {trait,ref,curated,pin}=ctx;
  const key=curated?Object.keys(studies).find(key=>studies[key]===curated):null;
  const guide=guideFor(trait);
  const alternate=traceReference(trait);
  const issue=!guide&&!trait.notes?.photoGuide&&(guideIssue(cleanGuide(trait.guide),trait)||
    (trait.traceLabel?'The feature needs a clearer view.':''));
  const connection=pathIds(trait).size;
  const feature=curated?.feature||featureTitle(trait);
  const description=trait.feature||trait.notes?.observation||'';
  return {key,custom:!key,guide,canEdit:!!(ref?.image&&trait.key&&!key),
    issue,origin:alternate?'Saved trace · alternate view':trait.notes?.photoGuide?'Saved trace':'Suggested trace',
    name:nameOf(ref),latin:ref?.scientific,photo:alternate?.image||ref?.image,
    credit:alternate?'Trace photo · '+referenceCredit(alternate):referenceCredit(ref),
    feature,part:trait.quality,observation:description,
    rule:curated?principles[key][0]:ruleTitle(trait),
    transfer:curated?.transfer||trait.translation||trait.explanation||'Use the contour to choose a shape or proportion to explore.',
    proposal:curated?.proposal||(connection?
      'The highlighted '+(connection===1?'curve links':'curves link')+' this feature to your current sketch. '+(trait.explanation||trait.caveat||'Compare the design with the original observation.'):
      'No sketch curves are linked to this feature yet. Use Reference & links to select them.'),
    evidence:trait.explanation||curated?.evidence,limit:trait.caveat||curated?.limit||'A visual correspondence is a hypothesis. Check it against the original reference and a physical sample.',
    test:testFor(trait),pin:pin?[pin.x,pin.y]:null};
}
export function linkedIds(ctx,view,one=false){
  if(ctx.study)return pathIds(ctx.trait);
  const kind=studies[ctx.state.focus].detail;
  const selected=view.paths.filter(p=>p.lab.kind===kind);
  const parts=new Set((one?selected.slice(0,1):selected).map(p=>p.id));
  for(const p of view.paths)if(p.lab.kind==='opening'&&parts.has(p.partGroup))parts.add(p.id);
  return parts;
}
export function photo(n){
  if(!n.photo)return '<div class="wb-no-photo">Add a reference in Inspire</div>';
  const guide=n.key?traces[n.key]:null;
  const line=n.guide?guideOverlay(n.guide.lines):guide?`<svg viewBox="${guide[0]}" aria-hidden="true"><path d="${guide[1]}" pathLength="1"/></svg>`:'';
  const mark=n.pin&&!n.guide?`<i style="left:${100*n.pin[0]}%;top:${100*n.pin[1]}%"></i>`:'';
  return `<div class="wb-plate"><img src="${esc(n.photo)}" alt="${esc(n.name)}">${line}${mark}</div>`;
}
export function principle(n,view,ids){
  if(!n.key)return abstractDiagram(n.guide,view,ids,n.aspect);
  if(n.key==='dragonfly'){
    const count=view.paths.filter(p=>ids.has(p.id)&&p.lab?.kind==='opening').length;
    if(count)return latticeDiagram(count,!matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  const path=principles[n.key][1];
  return `<svg class="wb-principle" viewBox="0 0 320 140" role="img" aria-label="${esc(n.rule)}">
    <path pathLength="1" d="${path}"/></svg>`;
}
export function tracePlan(view,ids){
  if(!ids.size)return '<div class="wb-no-photo">No linked paths yet</div>';
  return planView(view,ids,{detail:true});
}

// Convert the two rails and alternating joints into one path per cell edge.
// Each guide starts with the same sloping chords as the observed wing.
// The final panel always uses the actual editable plan rather than the guide.
export function latticeDiagram(count,motion=true){
  const rails=[[],[]],veins=[[],[]];
  const n=count+1;
  for(let i=0;i<=n;i++){
    const f=i/n,x=12+296*f;
    rails[0].push([x,21+22*f]);rails[1].push([x,119-22*f]);
    veins[0].push([x,67-48*f-6*Math.sin(f*Math.PI)]);
    veins[1].push([x,103+18*Math.sin(f*Math.PI)-57*f*f]);
  }
  const path=q=>'M'+q.map(([x,y])=>x.toFixed(1)+' '+y.toFixed(1)).join('L');
  const move=(a,b)=>!motion?'<path d="'+path(b)+'"/>':`<path d="${path(b)}"><animate attributeName="d" from="${path(a)}" to="${path(b)}" dur="1.45s" fill="freeze" calcMode="spline" keySplines=".32 0 .18 1"/></path>`;
  return `<svg class="wb-principle wb-fold" viewBox="0 0 320 140" role="img" aria-label="Wing veins become two rails with ${count} triangular openings">
    ${move(veins[0],rails[0])}${move(veins[1],rails[1])}
    ${Array.from({length:n},(_,i)=>move([veins[i%2][i],veins[1-i%2][i]],[rails[i%2][i],rails[1-i%2][i+1]])).join('')}</svg>`;
}

// Place leaders at the closest free corner after each orbit. Each target is
// the projected centre of a rendered component, including its explosion offset.
export function leaders(host,groups,positions,w,h){
  if(w<400||h<200){host.replaceChildren();return}
  const seen=new Set(),targets=[];
  for(const g of groups){
    const xy=g.ids.map(id=>positions.get(id)).find(Boolean);
    if(!xy||seen.has(g.type)||g.label.startsWith('Curve'))continue;
    if(xy[0]<0||xy[0]>w||xy[1]<0||xy[1]>h)continue;
    seen.add(g.type);
    targets.push({xy,label:g.label});
  }
  const corners=[[12,19],[w-12,19],[12,h-18],[w-12,h-18]];
  let lines='';
  while(corners.length&&targets.length){
    let closest=Infinity,ti,ci;
    targets.forEach(({xy:[x,y]},i)=>corners.forEach(([u,v],j)=>{
      const d=Math.hypot((x-u)/w,(y-v)/h);
      if(d<closest){closest=d;ti=i;ci=j}
    }));
    const [{xy:[x,y],label}]=targets.splice(ti,1),[[u,v]]=corners.splice(ci,1);
    const side=u<w/2?1:-1,l=label.length*7+16;
    lines+=`<path d="M${x} ${y}L${u+(l+18)*side} ${v}H${u+l*side}" fill="none" stroke="#d5ffa3aa"/>
      <circle cx="${x}" cy="${y}" r="3.5" fill="#17211f" stroke="#d5ffa3"/>
      <text x="${u}" y="${v+4}" text-anchor="${side>0?'start':'end'}">${esc(label)}</text>`;
  }
  host.innerHTML=lines;
}
