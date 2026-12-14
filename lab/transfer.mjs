import {esc,credit as referenceCredit,nameOf,testFor} from './studio-report.mjs';
import {credit} from './layout.mjs';
import {studies} from './studies.mjs';
import {guideFor,ruleTitle,featureTitle,guideIssue,cleanGuide,traceReference} from './photo-guide.mjs';
import {pathIds} from './comparison.mjs';

const principles={dragonfly:'Connect the rails',owl:'Repeat along an edge',kingfisher:'Narrow the profile',honeycomb:'Share cell walls'};
export function narrative(ctx){
  if(!ctx.study){
    const key=ctx.state.focus,s=studies[key];
    return {...s,key,pin:s.anchor,credit:credit(s),rule:principles[key]};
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
    rule:curated?principles[key]:trait.traceRule||ruleTitle(trait),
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
// Studio computes exact AI and manual links from the accepted paths. Check
// membership again on the preview, where a comparison can remove paths.
export function traceIds(ctx,view){
  const selected=linkedIds(ctx,view);
  return new Set(view.paths.filter(p=>selected.has(p.id)&&
    p.formIntent?.type!=='construction'&&p.lab?.kind!=='sweep').map(p=>p.id));
}
export function photo(n){
  if(!n.photo)return '<div class="wb-no-photo">Add a reference in Inspire</div>';
  return `<div class="wb-plate"><img src="${esc(n.photo)}" alt="${esc(n.name)}"></div>`;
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
