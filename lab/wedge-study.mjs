import {conceptSurfaces,sampleConceptPath,supportedSpatial} from './physical-plausibility.mjs';

// Match an observed array, not every mention of sound, a pointed nose or a sharp edge.
export function wedgeTrait(v){
 const text=[v.quality,v.feature,v.description,v.relevance?.mechanism].join(' ').toLowerCase();
 if(/printed|painted|colour only|color only|serrated (?:blade|edge)/.test(text))return false;
 if(/anechoic chamber/i.test(v.source||'')&&/wedg|pyramid|baffle|tapered foam|triangular prism|triangular ridge/.test(text))return true;
 return /wedg|pyramid|triangular (?:fin|prism|ridge|baffle)|tapered (?:foam|absorber)|sawtooth/.test(text)&&
 /anechoic|acoustic|absorber|sound|repeated|repeating|alternating|array|tessellat|rows of|grid of|periodic|modular|interlock/.test(text);
}
export function deckSupports(paths){
 const deck=paths.find(p=>p.lab?.kind==='deck');
 if(!deck||paths.some(p=>p.lab?.kind==='opening'&&p.lab.part==='deck'))return [];
 return [{role:'body',poly:sampleConceptPath(deck)}];
}
export function motorDiscs(paths){
 return paths.filter(p=>p.kind==='ellipse'&&p.visualRole==='ring').map(p=>{
  const [a,b]=p.pts;
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,r:Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))/2};
 });
}
function along(line,f){
 const n=f*(line.length-1),i=Math.floor(n);
 return line[i].map((v,k)=>v+(line[i+1][k]-v)*(n-i));
}
export function wedgePreview(inner,traits,form,key,id,inspect){
 const links=[...new Set(traits.filter(wedgeTrait).map(key))];
 if(!links.length)return inner;
 const ids=new Map();
 return {...inner,at(strength){
  const result=inner.at(strength),t=Math.min(1,Number(strength)/100);
  if(!result.ok||!(t>0))return result;
  const lab=result.paths.some(p=>p.lab),surfaces=lab?deckSupports(result.paths):conceptSurfaces(result.paths);
  const discs=motorDiscs(result.paths),added=[];
  function wedge(slot,x,y,dx,dy,support){
   if(!ids.has(slot))ids.set(slot,id());
   const p={id:ids.get(slot),kind:'line',smooth:false,weight:2+t,pts:[-1,0,1].map(k=>({x:x+k*dx,y:y+k*dy})),
    spatial:{profile:'wedge',orientation:'vertical',height:4+12*t,thickness:3+3*t,feature:'Wedge array'},
    bioLayer:true,inspirationKeys:links,provenanceVersion:2};
   if(supportedSpatial({...p,spatial:{...p.spatial,thickness:6}},[support],discs))added.push(p);
  }
  for(const [i,s] of surfaces.entries()){
   if(s.role==='body'){
    const xs=s.poly.map(a=>a[0]),ys=s.poly.map(a=>a[1]);
    const cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2;
    for(let row=-2;row<=2;row++)for(let col=-1;col<=1;col++){
     const flip=(row+col)%2===0;
     wedge([i,row,col].join('/'),cx+col*22,cy+row*22,flip?9:0,flip?0:9,s);
    }
   }
   if(s.role==='frame'&&s.group.length===2&&s.group[0].surfaceJoin==='strip'){
    const [a,b]=s.group.map(sampleConceptPath);
    for(const f of [.22,.36,.50,.64]){
     const [x,y]=along(a,f),[u,v]=along(b,f),length=Math.hypot(x-u,y-v);
     if(length<16)continue;
     wedge(i+'/'+f,(x+u)/2,(y+v)/2,9*(v-y)/length,9*(x-u)/length,s);
    }
   }
  }
  if(added.length<3||result.paths.length+added.length>120)return result;
  const paths=result.paths.concat(added),check=inspect(paths,form);
  if(!check.ok)return result;
  const label='Alternating wedge array · '+added.length+' raised ribs';
  return {...result,...check,paths,mode:'creative',label:result.difference.meaningful?result.label+' + '+label:label,
   studyReason:'Physical shape study only. Sound absorption and noise reduction are unverified.',
   difference:{...result.difference,meaningful:true,added:[...result.difference.added,...added.map(p=>p.id)]}};
 }};
}
