// A cosmetic concept identity, deliberately independent of engineering geometry.
const families={
 turkey:{label:'Barred tail feathers',pattern:'barredFeather',palettes:[['#40352e','#c5a47a','#201c1b'],['#554438','#d9bb8e','#2b2521'],['#493d33','#d6b38d','#251e19']],finish:'matte'},
 crocodilian:{label:'Crocodilian armour plates',pattern:'scutes',palettes:[['#5b6450','#b2b79b','#30382c'],['#72695a','#c4b7a0','#3b362d'],['#505c52','#b3c0ab','#28382d']],finish:'matte'},
 acoustic:{label:'Alternating acoustic baffles',pattern:'baffles',palettes:[['#39434d','#b7c5cf','#202b31'],['#657075','#c7d3d6','#303b3d']],finish:'matte'},
 linear:{label:'Directional linear ribs',pattern:'lines',palettes:[['#465760','#b7d0d6','#252e34'],['#816d55','#e5cda5','#393027']],finish:'satin'},
 circular:{label:'Circular rhythm',pattern:'dots',palettes:[['#516c77','#b4d6df','#253943'],['#715e72','#dfc5db','#3c2c40']],finish:'satin'},
 cross:{label:'Cross-braced rhythm',pattern:'cross',palettes:[['#40585a','#b2d3c8','#233a3b'],['#7a6450','#dfc4a4','#3d3127']],finish:'satin'},
 orthogonal:{label:'Rectilinear grid',pattern:'grid',palettes:[['#57676b','#d5e5e1','#253334'],['#746248','#decaa5','#352b20'],['#455669','#bfcddb','#232e3b']],finish:'satin'},
 porous:{label:'Organic porous network',pattern:'pores',palettes:[['#586258','#c1c7a9','#26372f'],['#967963','#dfc9ad','#4b3931'],['#657985','#bdcad0','#2c4048']],finish:'matte'},
 honeycomb:{label:'Cellular / honeycomb',pattern:'hex',palettes:[['#bd813b','#f6d28a','#352a26'],['#965e36','#e3bb73','#292724'],['#b9a36b','#f2e0b5','#35342c']],finish:'satin'},
 lattice:{label:'Architectural truss',pattern:'truss',palettes:[['#314957','#9fcee0','#19242e'],['#52606e','#d7e6e9','#26323a'],['#385c60','#a3d5cf','#223b3c']],finish:'metallic'},
 plumage:{label:'Layered plumage',pattern:'feather',palettes:[['#354b5c','#bacee0','#1c2935'],['#625240','#e1c298','#30281e'],['#315b68','#9dd8d0','#203d40']],finish:'satin'},
 scale:{label:'Overlapping scales',pattern:'scales',palettes:[['#41645b','#aad0ab','#203f3b'],['#43506e','#aab4d9','#222e49'],['#6a493c','#dcad82','#37261f']],finish:'satin'},
 flow:{label:'Streamlined flow',pattern:'flow',palettes:[['#d3dce1','#436f84','#293d4c'],['#294f70','#7cc2de','#182d44'],['#8a5942','#e3b498','#46332d']],finish:'gloss'},
 mineral:{label:'Mineral granulation',pattern:'grain',palettes:[['#77766e','#d4c9b1','#383b3a'],['#4a5660','#9eafb6','#27343a'],['#786858','#d9bc96','#40382e']],finish:'matte'},
 botanical:{label:'Botanical venation',pattern:'vein',palettes:[['#4f6c50','#bed59b','#293f31'],['#536d61','#baddcb','#263f38'],['#7d7048','#d8c58d','#4d4931']],finish:'matte'},
 rings:{label:'Radial rhythm',pattern:'rings',palettes:[['#78594e','#e1b7a2','#362b2b'],['#6a5271','#dbb5d9','#382d42'],['#3b6674','#a0d0dc','#243d47']],finish:'satin'}
};
const rules=[
 ['turkey',/turkey.{0,24}(?:feather|plumage)|(?:feather|plumage).{0,24}turkey|barred (?:tail |wing )?feathers/i],
 ['crocodilian',/crocodil|alligator|caiman|gharial|osteoderm|armoured scute|armored scute/i],
 ['acoustic',/anechoic|acoustic (?:foam|baffle|chamber)|alternating (?:wedge|baffle)/i],
 ['cross',/x[- ]?brac|cross[- ]?brac|crisscross|crossed diagonal/i],
 ['circular',/circular (?:holes|perforations|pattern|apertures|cells)|round (?:holes|perforations|apertures)|drilled holes|perforated (?:metal|plate|sheet)|polka dot/i],
 ['linear',/parallel (?:lines|stripes|ribs|grooves)|linear (?:ribs|grooves|stripes)|striations|riblets|brushed grain/i],
 ['orthogonal',/orthogonal.{0,25}(?:grid|lattice|rib|beam)|square.{0,20}(?:grid|lattice|cell|aperture)|rectangular.{0,20}(?:grid|cell|aperture|opening)|rectilinear lattice|waffle slab|wire mesh|woven mesh|square mesh|perpendicular.{0,20}(?:rib|grid|beam)/i],
 ['porous',/irregular.{0,20}(?:pore|cell|cavit|void|network)|open.cell sponge|sea sponge|trabecular (?:bone|network|structure)|voronoi (?:cell|lattice)|porous bone|variable.{0,20}(?:pore|cavit)/i],
 ['lattice',/architect|truss|space.frame|triangulat|geodesic|diagrid|scaffold/i],
 ['honeycomb',/honeycomb|bee.comb|hexagon|beehive|comb cell/i],
 ['lattice',/lattice/i],
 ['plumage',/feather|plumage|owl|eagle|falcon|bird|wing feather/i],
 ['scale',/scale|reptile|fish|pangolin|shark|snake/i],
 ['botanical',/leaf|leaves|vein|botanic|plant|bamboo|stem|fern/i],
 ['mineral',/rock|stone|mineral|basalt|crystal|granite|porous/i],
 ['rings',/spiral|shell|nautilus|radial|whorl|concentric/i],
 ['flow',/streamlin|kingfisher|aerodynamic|dolphin|whale|smooth|flow/i]
];
const names=['linear','flow','mineral','circular'];
const hash=s=>{let h=2166136261;for(const ch of String(s)){h^=ch.codePointAt(0);h=Math.imul(h,16777619)}return h>>>0};
const clamp=v=>Math.max(0,Math.min(1,v));
const fract=v=>v-Math.floor(v);
const blend=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*clamp(t)));
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
export function designIdentity(subject,traits=[],seed=0,variant='reference',strength=100){
 const text=traits.map(q=>[q.source,q.quality,q.feature,q.description].filter(Boolean).join(' ')).join(' ');
 const source=String(subject||'').trim(),family=rules.find(([,re])=>re.test(source))?.[0]||rules.find(([,re])=>re.test(text))?.[0]||names[hash(source+' '+text)%names.length];
 const style=families[family],key=hash(source+'|'+text+'|'+seed+'|'+variant);
 const [base,accent,trim]=style.palettes[key%style.palettes.length];
 return {version:1,family,label:style.label,pattern:style.pattern,base,accent,trim,finish:style.finish,seed:key,density:5+(key>>>4)%5,phase:((key>>>9)%41)/41,strength:Math.max(.35,Math.min(1,Number(strength)/100||.35))};
}
export function validDesignIdentity(d){
 return !!d&&d.version===1&&Object.hasOwn(families,d.family)&&d.pattern===families[d.family].pattern&&d.label===families[d.family].label&&['satin','metallic','gloss','matte'].includes(d.finish)&&[d.base,d.accent,d.trim].every(v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v))&&Number.isSafeInteger(d.seed)&&d.seed>=0&&d.seed<=0xffffffff&&Number.isInteger(d.density)&&d.density>=5&&d.density<=9&&Number.isFinite(d.phase)&&d.phase>=0&&d.phase<1&&Number.isFinite(d.strength)&&d.strength>=0&&d.strength<=1;
}
export function identityRole(p){
 if(p.fixedWingRole)return p.fixedWingRole==='fuselage'?'body':/^(wing-|tail-|vertical-tail)/.test(p.fixedWingRole)?'panel':'';
 if(p.lab)return p.lab.kind==='hull'?'body':p.lab.kind==='arm'||p.lab.kind==='bridge'?'panel':p.lab.kind==='deck'?'deck':'';
 return p.surfaceRole==='body'?'body':['shell','frame','form'].includes(p.surfaceRole)?'panel':'';
}
export function decorateIdentity(paths,identity){
 if(!validDesignIdentity(identity))return paths;
 return paths.map(p=>identityRole(p)?{...p,designIdentity:{...identity}}:p);
}
const line=(x,w=.055)=>clamp(1-Math.abs(x)/w);
function motif(kind,u,v,d){
 const x=u*d.density+d.phase,y=v*d.density*.85+d.phase*.5;
 const fx=fract(x),fy=fract(y);
 if(kind==='hex'){
  // Pointy hex Voronoi cells: finite, staggered centres, and distance to a shared edge.
  let a=Infinity,b=Infinity;
  const row=Math.floor(y/.866);
  for(let r=row-1;r<=row+1;r++)for(let c=Math.floor(x)-1;c<=Math.floor(x)+1;c++){
   const dist=Math.hypot(x-c-(r%2+2)%2*.5,y-r*.866);
   if(dist<a){b=a;a=dist}else if(dist<b)b=dist;
  }
  return clamp(1-(b-a)*10);
 }
 if(kind==='baffles'){const turn=(Math.floor(x)+Math.floor(y))%2===0;const a=turn?fx:fy,b=turn?fy:fx;return Math.max(line(a-.28,.085),line(a-.72,.085),line(b-.5,.025)*.4);}
 if(kind==='lines')return Math.max(line(fx-.25,.045),line(fx-.75,.045)*.6);
 if(kind==='dots')return Math.max(line(Math.hypot(fx-.5,fy-.5)-.28,.045),line(Math.hypot(fx-.5,fy-.5)-.12,.04)*.55);
 if(kind==='cross')return Math.max(line(fx-fy,.065),line(fx+fy-1,.065));
 if(kind==='grid')return Math.max(line(fx-.5,.06),line(fy-.5,.06));
 if(kind==='pores'){const seed=hash(Math.floor(x)+'|'+Math.floor(y)+'|'+d.seed)%100/100,r=.18+.18*seed;const dist=Math.hypot((fx-.5)*(1+.25*seed),fy-.5);return clamp(1-Math.abs(dist-r)*18);}
 if(kind==='truss'){const a=line(fract(x+y)-.5,.08),b=line(fract(x-y)-.5,.08),rail=line(fract(y)-.5,.045);return Math.max(a,b,rail*.65)}
 if(kind==='feather'){
  const sx=fract(x+(Math.floor(y)%2)*.5)-.5,sy=fract(y);
  const vane=clamp((.48-Math.abs(sx))*16),barbs=line(fract(sy*5+Math.abs(sx)*3)-.5,.13);
  return Math.max(line(sx,.038),barbs*vane*.9,line(sy-(.12+.70*Math.sqrt(Math.max(0,1-(2*sx)**2))),.07));
 }
 if(kind==='scales'){const sx=fract(x+(Math.floor(y)%2)*.5);return line(fy-(.18+.65*Math.sqrt(Math.max(0,1-(2*sx-1)**2))),.065)}
 if(kind==='flow')return line(fract(x+.25*Math.sin(v*Math.PI*2+d.phase*5))-.5,.055);
 if(kind==='grain'){const r=hash(Math.floor(x*6)+'|'+Math.floor(y*6)+'|'+d.seed)%100/100;return r>.84?.75:r*.28}
 if(kind==='vein')return Math.max(line(fx-.5,.05),line(fy-.18-.68*Math.abs(fx-.5)*2,.065)*.75);
 if(kind==='rings')return line(fract(Math.hypot(u-.5,v-.5)*d.density*2+d.phase)-.5,.07);
 return 0;
}
// Rounded, staggered scutes: each plate has a dark flexible-looking seam,
 // a broad face and a subtle central keel. Height is used only for lighting.
 export function scuteHeight(d,role,u,v){
  const across=role==='panel'?3:5,along=role==='panel'?11:9;
  const y=v*along+d.phase, row=Math.floor(y),x=u*across+(row%2)*.32+d.phase*.4;
  const sx=fract(x)-.5,sy=fract(y)-.5,seed=hash(Math.floor(x)+'|'+row+'|'+d.seed)%100/100;
  const a=Math.abs(sx)/(.44+.025*seed),b=Math.abs(sy)/(.43+.025*seed);
  const r=Math.pow(a**4+b**4,.25),plate=clamp((1-r)*5);
  const keel=Math.exp(-((sx/.095)**2+(sy/.31)**4));
  const grain=.035*Math.sin(x*82+y*33)*Math.cos(y*71-x*19);
  return clamp(plate*(.58+.28*keel+.09*seed+grain));
 }
 export function identityPixel(d,role,u,v){
 const base=rgb(d.base),accent=rgb(d.accent),trim=rgb(d.trim),s=d.strength;
 // Painted inlays and edge bands only: never holes, extrusions or raised features.
 const border=Math.min(u,1-u,v,1-v),edge=clamp((.052-border)*110);
 const band=line(u-.5,.021)*.8,pattern=motif(d.pattern,u,v,d);
 if(d.pattern==='barredFeather'){
  // Long tapered vanes, transverse brown/ochre bands, fine oblique barbs
  // and a pale shaft. On the arms the long axis follows the spar.
  const cols=role==='panel'?2:5,rows=role==='panel'?3:2;
  const y=v*rows+d.phase*.2,row=Math.floor(y),sy=fract(y),x=u*cols+(row%2)*.22,sx=fract(x)-.5;
  const taper=.36+.12*Math.sin(Math.PI*sy),vane=clamp((taper-Math.abs(sx))*28);
  const bars=clamp(.5+.8*Math.cos((sy*7+Math.abs(sx)*.55)*2*Math.PI));
  const barbs=clamp(.5+.5*Math.sin((sy*33+Math.abs(sx)*20)*Math.PI*2));
  const shaft=line(sx,.035)*vane,tip=clamp((sy-.87)*11)*vane;
  let col=blend(trim,blend(base,accent,bars*.73+barbs*.10),vane);
  col=blend(col,accent,Math.max(shaft*.76,tip*.65));
  return blend(base,col,s);
 }
 if(d.pattern==='scutes'){
  const h=scuteHeight(d,role,u,v),lit=blend(trim,base,clamp(h*2.2));
  return blend(base,blend(lit,accent,clamp((h-.45)*1.25)),s*.94);
 }
 let col=blend(base,accent,pattern*s*(role==='body'?.76:role==='deck'?.65:.84));
 if(role==='deck')col=blend(col,trim,.26);
 col=blend(col,trim,edge*.8);
 if(role==='body')col=blend(col,accent,band*s*.72);
 return col;
}
const cacheByEngine=new WeakMap();
function mapFor(T,d,role,relief=false){
 let cache=cacheByEngine.get(T);if(!cache){cache=new Map();cacheByEngine.set(T,cache)}
 const key=JSON.stringify([d,role,relief]);if(cache.has(key))return cache.get(key);
 const n=['scutes','barredFeather'].includes(d.pattern)?256:192,data=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const u=(x+.5)/n,v=(y+.5)/n,h=relief?Math.round(255*scuteHeight(d,role,u,v)):0;data.set([...(relief?[h,h,h]:identityPixel(d,role,u,v)),255],(y*n+x)*4);}
 const map=new T.DataTexture(data,n,n,T.RGBAFormat);map.name='reference-identity:'+d.family+':'+role+(relief?':relief':'');if(!relief)map.colorSpace=T.SRGBColorSpace;
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
 if(cache.size>=48)cache.delete(cache.keys().next().value);cache.set(key,map);return map;
}
export function applyDesignIdentity(T,mesh,path){
 const d=path?.designIdentity,role=path&&identityRole(path);
 if(!mesh.isMesh||mesh.userData.fitting||!role||!validDesignIdentity(d))return false;
 if(!/^(bio_(hull|arm|bridge|deck)|fixed_|sculpted_|body$|shell$|frame$|form$)/.test(mesh.name))return false;
 const p=mesh.geometry.attributes.position;if(!p?.count)return false;
 mesh.geometry.computeBoundingBox();const b=mesh.geometry.boundingBox,dx=b.max.x-b.min.x,dy=b.max.y-b.min.y;
 if(Math.min(dx,dy)<7||mesh.name==='bio_hull'&&b.max.z<5||mesh.name==='bio_arm'&&b.max.z<3||mesh.name==='bio_deck'&&(mesh.position?.z||0)+b.max.z<=30)return false;
 // Explicitly selected biological graphics take precedence. Do not overwrite them.
 if(mesh.userData.surfaceEvidence?.some(x=>x.category==='graphic')){mesh.userData.designIdentity=d;return false;}
 const g=mesh.geometry.clone(),uv=new Float32Array(p.count*2);
 // Align the graphic to each arm's root-to-motor direction rather than global X/Y.
 let ux=1,uy=0;
 // Fixed-wing patterns run along the span and mirror left to right.
 const fixedPanel=/^(wing|tail)-(left|right)$/.test(path.fixedWingRole||'');
 if(path.lab?.kind==='arm'&&path.pts?.length>=29){
  const q=path.pts,ax=(q[0].x+q[27].x)/2,ay=(q[0].y+q[27].y)/2;
  const bx=(q[13].x+q[14].x)/2,by=(q[13].y+q[14].y)/2,L=Math.hypot(bx-ax,by-ay)||1;
  ux=-(by-ay)/L;uy=-(bx-ax)/L;
 }
 let minU=Infinity,maxU=-Infinity,minV=Infinity,maxV=-Infinity;
 const project=i=>fixedPanel?[p.getY(i),Math.abs(p.getX(i))]:[p.getX(i)*ux+p.getY(i)*uy,-p.getX(i)*uy+p.getY(i)*ux];
 for(let i=0;i<p.count;i++){const [u,v]=project(i);minU=Math.min(minU,u);maxU=Math.max(maxU,u);minV=Math.min(minV,v);maxV=Math.max(maxV,v);}
 for(let i=0;i<p.count;i++){const [u,v]=project(i);uv[2*i]=(u-minU)/Math.max(1,maxU-minU);uv[2*i+1]=(v-minV)/Math.max(1,maxV-minV);}
 g.setAttribute('uv',new T.BufferAttribute(uv,2));mesh.geometry=g;
 const finish={satin:[.53,.13],metallic:[.39,.54],gloss:[.28,.11],matte:[.87,.04]}[d.finish];
 const paint=old=>{const m=old.clone();m.color.set('#ffffff');m.map=mapFor(T,d,role);m.vertexColors=false;
  if(m.emissive){m.emissive.set('#000000');m.emissiveIntensity=0}
  if(!mesh.userData.surfaceEvidence?.some(x=>x.category==='material'||x.category==='relief')){m.roughness=finish[0];m.metalness=finish[1]}
  if(d.pattern==='scutes'&&!mesh.userData.surfaceEvidence?.some(x=>x.category==='relief')){m.bumpMap=mapFor(T,d,role,true);m.bumpScale=.38*d.strength;}
  m.needsUpdate=true;return m;};
 mesh.material=Array.isArray(mesh.material)?mesh.material.map(paint):paint(mesh.material);
 mesh.userData.designIdentity=d;return true;
}

// The solid/wireframe transition used to clear automatically generated maps.
// Preserve the original reference material independently of manual skin overrides.
export function restoreReferenceMap(cache,mesh,material){
 if(mesh.userData.surfaceEvidence||mesh.userData.designIdentity){
  if(!cache.has(material))cache.set(material,material.map);
  material.map=cache.get(material);
 }else material.map=null;
}

// Upgrade previously accepted animal-pattern studies without changing geometry.
export function upgradeNaturalIdentity(paths,subject,traits,seed=0,strength=100){
 if(!strength||!paths.some(p=>p.generatedConfiguration))return paths;
 const identity=designIdentity(subject,traits,seed,'reference',strength);
 if(!['crocodilian','turkey','plumage','scale'].includes(identity.family))return paths;
 let changed=false;
 const next=paths.map(p=>{
  if(!p.generatedConfiguration||!identityRole(p)||p.designIdentity?.family===identity.family||p.designIdentity&&!((identity.family==='crocodilian'&&p.designIdentity.family==='scale')||(identity.family==='turkey'&&p.designIdentity.family==='plumage')))return p;
  changed=true;return {...p,designIdentity:{...identity}};
 });
 return changed?next:paths;
}
