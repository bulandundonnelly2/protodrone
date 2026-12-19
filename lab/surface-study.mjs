// Surface expression for educational visual studies. Bump maps change lighting,
// not mesh shape, aerodynamic performance, material properties or manufacturing data.
const clamp=x=>Math.max(0,Math.min(1,x));
const fract=x=>x-Math.floor(x);
const wave=x=>.5+.5*Math.cos(Math.PI*2*x);
const mix=(a,b,t)=>a.map((x,i)=>Math.round(x+(b[i]-x)*t));
export const graphicKinds=['rosettes','spots','spiralPattern','scalePattern','cellular','stripes'];
export const reliefKinds=['foamRelief','riblet','scaleRelief','flutedRelief','pebbledRelief'];
export function surfaceCategory(kind){
 return graphicKinds.includes(kind)||kind==='twoTone'?'graphic':reliefKinds.includes(kind)?'relief':['matte','gloss','satin'].includes(kind)?'material':'';
}
export function surfaceKind(trait,plan){
 const e=[trait?.quality,trait?.feature,trait?.description,trait?.translation].join(' ').toLowerCase();
 if(/rosette|broken.{0,30}(ring|marking)|irregular dark ring/.test(e))return 'rosettes';
 // Explicit topography takes precedence over a generic matte or cellular suggestion.
 if(/egg.crate|convolut|acoustic foam|conical peaks|hemispherical trough/.test(e))return 'foamRelief';
 if(/riblet|dermal denticle|micro.groov|longitudinal striat|parallel ridge/.test(e))return 'riblet';
 if(/flut|corrugat/.test(e)&&/relief|surface|texture|ridge/.test(e))return 'flutedRelief';
 if(/overlap|imbricat|shingle/.test(e)&&/scale|plate/.test(e)&&/relief|raised|texture|surface/.test(e))return 'scaleRelief';
 if(/pebbl|granular|pitted|dimpl/.test(e)&&/texture|surface|relief/.test(e))return 'pebbledRelief';
 if(/phyllotaxis|spiral/.test(e)&&/pattern|graphic|relief|surface|scale/.test(e))return 'spiralPattern';
 if(/countershad|dorsal.ventral|two.tone|colour contrast|color contrast|plumage demarcation/.test(e))return 'twoTone';
 if(/spotted|spot distribution|discrete circular spots|disruptive camouflage/.test(e))return 'spots';
 if(/stripe|striping/.test(e)&&/colour|color|coat|pattern|marking|graphic/.test(e))return 'stripes';
 if(/scale/.test(e)&&/pattern|graphic|livery/.test(e))return 'scalePattern';
 if(/hexagonal pattern|cellular texture|reticulated pattern/.test(e))return 'cellular';
 if(/matte|velvet|diffuse surface|non.reflective/.test(e))return 'matte';
 if(/gloss|polished/.test(e))return 'gloss';
 if(/satin/.test(e))return 'satin';
 const k=plan?.operation==='cellularTexture'?'cellular':plan?.operation;
 // Do not interpret an unsupported relief as a flat colour/material.
 if(/relief|texture|topograph|corrugat|raised|ridge|flut/.test(e))return reliefKinds.includes(k)?k:'';
 if(/pattern|colour|color|marking|livery|finish|surface/.test(e)&&surfaceCategory(k))return k;
 return '';
}
export function heightAt(kind,u,v){
 u=fract(u);v=fract(v);
 const row=Math.floor(v*4),x=fract(u*4+(row%2)*.5),y=fract(v*4);
 if(kind==='foamRelief')return Math.pow(wave(u*2)*wave(v*2),.65);
 if(kind==='riblet')return Math.pow(wave(u*8),2.5);
 if(kind==='flutedRelief')return Math.pow(wave(u*4),1.6);
 if(kind==='scaleRelief')return clamp((1-Math.abs(x-.5)*1.6)*Math.pow(Math.sin(Math.PI*y),.65));
 if(kind==='pebbledRelief')return Math.pow(clamp(1-2*Math.hypot(x-.5,y-.5)),.6);
 return 0;
}
export function graphicAt(kind,u,v){
 u=fract(u);v=fract(v);
 const x=fract(u*3),y=fract(v*3),row=Math.floor(v*4),sx=fract(u*4+(row%2)*.5),sy=fract(v*4);
 if(kind==='rosettes'){
  // Stagger and vary the broken rings across one seamless tile.
  const i=Math.floor(u*4+(row%2)*.5)%4,seed=(row*4+i)*1.91;
  const dx=sx-.5+.08*Math.sin(seed),dy=sy-.5+.08*Math.cos(seed);
  const a=Math.atan2(dy,dx)+seed;
  const r=Math.hypot(dx*(1+.15*Math.cos(seed)),dy)*(1+.13*Math.sin(3*a)+.09*Math.cos(5*a));
  const edge=.29+.045*Math.sin(seed);
  const ring=clamp((.10-Math.abs(r-edge))*36)*clamp((.73-Math.cos(3*a+.6*Math.sin(a)))*8);
  const ground=mix([223,166,89],[161,96,41],clamp((edge-r)*9));
  return mix(ground,[32,23,20],Math.max(ring,clamp((.067-Math.hypot(dx-.36,dy+.31))*40)));
 }
 if(kind==='spots'){
  const r=Math.hypot((x-.5)*1.1,(y-.5)*.95);
  return mix([194,155,99],[39,33,26],clamp((.26-r)*25));
 }
 if(kind==='spiralPattern'){
  const a=Math.atan2(v-.5,u-.5),r=Math.hypot(u-.5,v-.5);
  return mix([176,153,121],[58,47,36],Math.pow(wave(6*r+3*a/(2*Math.PI)),8));
 }
 if(kind==='scalePattern')return mix([158,143,119],[61,50,40],clamp(1-Math.abs(sy-(.25+Math.abs(sx-.5)*.95))*15));
 if(kind==='stripes')return mix([207,196,174],[43,39,35],Math.pow(wave(u*3+.22*Math.sin(v*2*Math.PI)),3));
 if(kind==='cellular'){
  const edge=Math.min(Math.abs(Math.sin(u*6*Math.PI)),Math.abs(Math.sin((u+v)*6*Math.PI)),Math.abs(Math.sin((u-v)*6*Math.PI)));
  return mix([164,172,170],[69,82,80],clamp(1-edge*6));
 }
 return [180,187,192];
}
const caches=new WeakMap();
function texture(T,kind,category){
 let cache=caches.get(T);if(!cache){cache=new Map();caches.set(T,cache);}
 if(cache.has(kind))return cache.get(kind);
 const n=kind==='rosettes'?256:128,data=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(y*n+x)*4,u=(x+.5)/n,v=(y+.5)/n;
  const h=Math.round(255*heightAt(kind,u,v)),rgb=category==='relief'?[h,h,h]:graphicAt(kind,u,v);
  data.set([...rgb,255],i);
 }
 const map=new T.DataTexture(data,n,n,T.RGBAFormat);
 map.name='bio-surface:'+kind;map.wrapS=map.wrapT=T.RepeatWrapping;
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;
 if(category==='graphic')map.colorSpace=T.SRGBColorSpace;
 map.needsUpdate=true;cache.set(kind,map);return map;
}
export function applySurfaceStudy(T,mesh,specs){
 if(!mesh.isMesh||mesh.userData.fitting)return;
 const categories=new Map();
 for(const s of specs||[]){const c=surfaceCategory(s?.kind);if(c&&Number.isFinite(s.strength)&&s.strength>0&&(!categories.has(c)||s.kind==='rosettes'))categories.set(c,s);}
 if(!categories.size)return;
 const geo=mesh.geometry.clone(),p=geo.attributes.position;
 if(!p?.count)return;
 geo.computeBoundingBox();const b=geo.boundingBox,uv=new Float32Array(p.count*2);
 // Local projection on the visible upper skin; no physical dimensions implied.
 const period=categories.get('graphic')?.kind==='rosettes'?84:48;
 for(let i=0;i<p.count;i++){uv[2*i]=p.getX(i)/period;uv[2*i+1]=p.getY(i)/period;}
 geo.setAttribute('uv',new T.BufferAttribute(uv,2));
 const graphic=categories.get('graphic'),relief=categories.get('relief'),material=categories.get('material');
 const neutral=new T.Color('#b7bec3');
 if(graphic?.kind==='twoTone'){
  const rgb=[],mid=(b.min.z+b.max.z)/2,range=Math.max(1,b.max.z-b.min.z);
  for(let i=0;i<p.count;i++){const f=clamp(.5+(p.getZ(i)-mid)/(.22*range));const c=neutral.clone().lerp(new T.Color(graphic.bottom||'#e8e6df').lerp(new T.Color(graphic.top||'#364954'),f),clamp(graphic.strength));rgb.push(c.r,c.g,c.b);}
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 }
 mesh.geometry=geo;
 const apply=old=>{
  const mat=old.clone();
  if(graphic){mat.color.set('#ffffff');mat.vertexColors=graphic.kind==='twoTone';mat.map=mat.vertexColors?null:texture(T,graphic.kind,'graphic');}
  if(relief){mat.bumpMap=texture(T,relief.kind,'relief');mat.bumpScale=clamp(relief.strength)*(relief.kind==='foamRelief'?3.2:2);if(!graphic)mat.color.set('#929b98');mat.roughness=.85;mat.metalness=.02;}
  if(material){const t=clamp(material.strength),rough={matte:.95,gloss:.16,satin:.55}[material.kind];mat.roughness=mat.roughness*(1-t)+rough*t;mat.metalness*=1-t*.8;}
  mat.needsUpdate=true;return mat;
 };
 mesh.material=Array.isArray(mesh.material)?mesh.material.map(apply):apply(mesh.material);
 mesh.userData.surfaceEvidence=[...categories].map(([category,s])=>({category,kind:s.kind,keys:s.keys||[],strength:s.strength}));
}
export function hasSurfaceEvidence(mesh,spec){
 if(!mesh?.isMesh||mesh.userData.fitting)return false;
 const entry=mesh.userData.surfaceEvidence?.find(x=>x.kind===spec.kind&&spec.keys?.some(k=>x.keys.includes(k)));
 if(!entry)return false;
 const mats=Array.isArray(mesh.material)?mesh.material:[mesh.material];
 return mats.some(m=>{
  if(entry.category==='relief')return m.bumpMap?.name==='bio-surface:'+entry.kind&&m.bumpScale>.15;
  if(entry.category==='material')return entry.kind==='matte'?m.roughness>.65:entry.kind==='gloss'?m.roughness<.4:m.roughness>=.4&&m.roughness<=.7;
  if(entry.kind!=='twoTone')return m.map?.name==='bio-surface:'+entry.kind;
  const c=mesh.geometry?.attributes?.color;if(!m.vertexColors||!c||c.count<2)return false;
  let lo=Infinity,hi=-Infinity;for(let i=0;i<c.count;i++){const v=.2126*c.getX(i)+.7152*c.getY(i)+.0722*c.getZ(i);lo=Math.min(lo,v);hi=Math.max(hi,v);}return hi-lo>.035;
 });
}
