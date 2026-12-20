import {pusherConflicts} from './physical-plausibility.mjs';
import {readStudies} from './trace-study.mjs';
import {area,points} from './geometry.mjs';
import {inside,intersects,openPoints,acceptedHoles} from './outlines.mjs';
import {transformPath} from './component-paths.mjs';

const labels={labArm:'Arm',labDrive:'Rotor',labBody:'Body',labCamera:'Camera',labDeck:'Deck',
  beam:'Frame',fin:'Wing',rotor:'Rotor',fan:'Fan',hatch:'Hatch',pusher:'Pusher',optic:'Optic',body:'Body'};
const finite=(x,lo,hi,fallback)=>Number.isFinite(x)&&x>=lo&&x<=hi?x:fallback;
const text=v=>typeof v==='string'?v.slice(0,400):'';
export function readBook(data){
  const masses={};
  for(const [k,v] of Object.entries(data?.masses||{}).slice(0,250)){
    if(/^(part|lab|surface|path)-[\w-]{1,60}$/.test(k)&&finite(v,.001,1e6,0))masses[k]=v;
  }
  const results=(Array.isArray(data?.results)?data.results:[]).slice(-80).map(item=>
    Object.fromEntries(['date','design','variant','metric','reading','unit','conditions','geometry','settings'].map(k=>[k,text(item?.[k])])));
  return {masses,results,studies:readStudies(data?.studies),scale:finite(data?.scale,.001,1000,null),minimum:finite(data?.minimum,.01,1000,2)};
}
export function sampleOutline(p){
  if(p.kind!=='ellipse')return points(p);
  const [[x,y],[r,s]]=points(p);
  return Array.from({length:65},(_,i)=>{
    const a=i*Math.PI/32;
    return [(x+r)/2+Math.cos(a)*(r-x)/2,(y+s)/2+Math.sin(a)*(s-y)/2];
  });
}
function bounds(samples){
  let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
  for(const q of samples)for(const [x,y] of q){
    left=Math.min(left,x);right=Math.max(right,x);bottom=Math.min(bottom,y);top=Math.max(top,y);
  }
  if(left===Infinity)return null;
  return {left,right,top,bottom,x:(left+right)/2,y:(top+bottom)/2,w:right-left,h:top-bottom};
}
// Parts retain their IDs when a parameter changes the number of openings.
// Identical components copied in Studio get separate mass and scale controls.
export function components(paths,samples=paths.map(sampleOutline)){
  const groups=new Map(),counts=new Map(),keys=new Set();
  paths.forEach((p,i)=>{
    if(!samples[i]?.length||p.formIntent?.type==='construction')return;
    const id=p.partGroup!=null?'part-'+p.partGroup:p.surfaceGroup!=null?'surface-'+p.surfaceGroup:'path-'+p.id;
    if(!groups.has(id)){
      const type=p.partType||p.surfaceRole||p.visualRole||'path';
      let key=p.lab?'lab-'+(p.lab.assembly||p.lab.part||p.lab.kind):id;
      if(keys.has(key))key=id;
      keys.add(key);
      const label=Object.hasOwn(labels,type)?labels[type]:'Curve';
      counts.set(label,(counts.get(label)||0)+1);
      groups.set(id,{key,type,label:label+' '+counts.get(label),ids:[],paths:[],samples:[]});
    }
    const g=groups.get(id);
    g.paths.push(p);g.samples.push(samples[i]);g.ids.push(p.id);
  });
  return [...groups.values()].map(g=>({...g,box:bounds(g.samples),pivot:bounds(g.paths.map(points))}));
}

// The same uniform transformation as Studio's Size control. Scale groups as
// units, including both corners of an ellipse, shared joints and openings.
export function resizeParts(paths,groups,scales){
  const edits=new Map();
  for(const g of groups){
    const ratio=(scales.get(g.key)??100)/100;
    if(ratio===1)continue;
    const cx=g.pivot.x+450,cy=350-g.pivot.y;
    for(const p of g.paths){
      const v={...p,pts:transformPath(p,q=>({x:cx+(q.x-cx)*ratio,y:cy+(q.y-cy)*ratio}),ratio)};
      if(p.partGroup!=null)v.partScale=(p.partScale||1)*ratio;
      if(p.formIntent?.thickness)v.formIntent={...p.formIntent,thickness:Math.max(2,Math.min(30,p.formIntent.thickness*ratio))};
      if(p.componentDepth)v.componentDepth=p.componentDepth*ratio;
      if(p.bioOffset)v.bioOffset=p.bioOffset.map(([x,y])=>[x*ratio,y*ratio]);
      edits.set(p.id,v);
    }
  }
  return edits.size?paths.map(p=>edits.get(p.id)||p):paths;
}

function separation(a,b){
  if(intersects(a,b))return 0;
  let nearest=Infinity;
  function distances(pts,edges){
    for(const [x,y] of pts)for(let i=0;i<edges.length;i++){
      const [u,v]=edges[i], [s,t]=edges[(i+1)%edges.length],dx=s-u,dy=t-v;
      const f=Math.min(1,Math.max(0,((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy||1)));
      nearest=Math.min(nearest,(x-u-dx*f)**2+(y-v-dy*f)**2);
    }
  }
  distances(a,b);distances(b,a);
  return Math.sqrt(nearest);
}
function cutStats(paths){
  const holes=paths.filter(p=>p.lab?.kind==='opening'),valid=new Set();
  let removed=0,total=0,wall=null,wallIds=[];
  const ids=[];
  for(const p of paths){
    if(p.lab?.kind!=='arm'&&p.lab?.kind!=='deck')continue;
    const outline=openPoints(p),cuts=acceptedHoles(p,holes);
    total+=area(outline);
    const others=[{path:p,poly:outline}];
    for(const cut of cuts){
      removed+=area(cut.poly);valid.add(cut.path.id);ids.push(p.id,cut.path.id);
      for(const other of others){
        const gap=separation(cut.poly,other.poly);
        if(wall===null||gap<wall){wall=gap;wallIds=[p.id,other.path.id,cut.path.id]}
      }
      others.push(cut);
    }
  }
  return {removed,total,wall,wallIds,ids,invalid:holes.filter(p=>!valid.has(p.id)).map(p=>p.id)};
}
function disc(g){
  // Compare only designated in-plane envelopes. An enclosed fan's outer ring
  // includes its duct, so describe the result as an envelope clearance.
  const rings=g.paths.filter(p=>p.kind==='ellipse'&&(p.lab?.kind==='sweep'||
    (p.visualRole==='ring'&&['rotor','fan'].includes(g.type))));
  if(!rings.length)return null;
  const boxes=rings.map(p=>bounds([points(p)])).sort((a,b)=>Math.max(b.w,b.h)-Math.max(a.w,a.h));
  const {x,y,w,h}=boxes[0];
  return {x,y,r:Math.max(w,h)/2,ids:g.ids,label:g.label};
}
function closestPair(groups){
  const discs=groups.map(disc).filter(Boolean);
  let pair=null;
  for(let i=0;i<discs.length;i++)for(const b of discs.slice(i+1)){
    const a=discs[i],angle=Math.atan2(b.y-a.y,b.x-a.x),x=Math.cos(angle),y=Math.sin(angle);
    const gap=Math.hypot(a.x-b.x,a.y-b.y)-a.r-b.r;
    if(!pair||gap<pair.gap)pair={gap,a,b,ids:[...a.ids,...b.ids],
      line:[a.x+a.r*x,a.y+a.r*y,b.x-b.r*x,b.y-b.r*y]};
  }
  return {pair,discs};
}
// Use contact with the body through structural outlines and hub footprints.
// Propeller sweeps and cosmetic markings are never counted as attachments.
function disconnected(groups){
  const outlines=[];
  for(const g of groups){
    let poly;
    const pick=g.paths.findIndex(p=>['bridge','arm','hull','shaft','optic','deck'].includes(p.lab?.kind)||p.visualRole==='hub');
    if(pick>=0)poly=g.samples[pick];
    else if(['body','fin','beam','pusher','optic','hatch'].includes(g.type)){
      const surface=g.paths.map((p,i)=>({p,q:g.samples[i]})).filter(({p})=>p.surfaceGroup!=null)
        .sort((a,b)=>a.p.surfaceOrder-b.p.surfaceOrder);
      poly=surface.length?surface.flatMap(({p,q},i)=>i&&p.surfaceJoin==='strip'?q.slice().reverse():q):g.samples[0];
    }
    if(poly?.length>=3)outlines.push({g,poly,box:bounds([poly])});
  }
  const root=outlines.find(({g})=>['labBody','body'].includes(g.type));
  if(!root||outlines.length<2)return null;
  const connected=new Set([root]);
  for(const a of connected)for(const b of outlines){
    if(connected.has(b))continue;
    const u=a.box,v=b.box;
    if(u.left>v.right||v.left>u.right||u.bottom>v.top||v.bottom>u.top)continue;
    if(inside(a.poly[0],b.poly)||inside(b.poly[0],a.poly)||separation(a.poly,b.poly)<1e-5)connected.add(b);
  }
  return {loose:outlines.filter(v=>!connected.has(v)).map(v=>v.g),count:outlines.length};
}
export function analyse(view,book){
  const {paths,samples}=view,groups=components(paths,samples);
  const {pair,discs}=closestPair(groups),links=disconnected(groups),cuts=cutStats(paths);
  let mass=0,x=0,y=0,known=0;
  for(const g of groups){
    const m=book.masses[g.key];
    if(!m)continue;
    mass+=m;known++;x+=m*g.box.x;y+=m*g.box.y;
  }
  const centre=mass?{x:x/mass,y:y/mass,mass,known}:null;
  const warnings=[];
  const collisions=pusherConflicts(paths);
  if(collisions.length)warnings.push({key:'pusher',ids:collisions});
  if(pair&&pair.gap<=0)warnings.push({key:'gap',ids:pair.ids});
  if(links?.loose.length)warnings.push({key:'links',ids:links.loose.flatMap(g=>g.ids)});
  if(cuts.invalid.length)warnings.push({key:'cuts',ids:cuts.invalid});
  if(book.scale&&cuts.wall!==null&&cuts.wall*book.scale<book.minimum-1e-6)warnings.push({key:'wall',ids:cuts.wallIds});
  return {groups,box:bounds(samples),pair,discs,links,cuts,centre,warnings};
}
export function explode(groups){
  const shifts=new Map(),box=bounds(groups.flatMap(g=>g.samples));
  if(!box)return shifts;
  const magnitude=Math.max(box.w,box.h,1);
  for(const g of groups){
    const body=['labBody','body'].includes(g.type),deck=['hatch','labDeck'].includes(g.type);
    const drive=['labDrive','rotor','fan'].includes(g.type);
    const spread=drive ? .82 : .44;
    const vertical=deck ? .21 : drive ? .035 : ['labCamera','optic'].includes(g.type) ? -.16 : 0;
    const shift=body?[0,0,0]:[(g.box.x-box.x)*spread,(g.box.y-box.y)*spread,magnitude*vertical];
    for(const id of g.ids)shifts.set(id,shift);
  }
  return shifts;
}
