import {references} from './references.mjs';
import {transversePitch} from './engineering.mjs';

export const keys = ['dragonfly', 'owl', 'kingfisher', 'honeycomb'];
export const parameters = {
  dragonfly: {label:'Cells per arm', min:3, max:10, step:1, value:6, unit:''},
  owl: {label:'Edge amplitude', min:0.5, max:3, step:.1, value:2, unit:' mm'},
  kingfisher: {label:'Nose length', min:50, max:136, step:2, value:102, unit:' mm'},
  honeycomb: {label:'Wall width', min:1, max:5, step:.25, value:2, unit:' mm'}
};
export const area = p => Math.abs(p.reduce((a,[x,y],i) => {
  const [u,v] = p[(i+1)%p.length]; return a + x*v - y*u;
},0)/2);
export const length = p => p.slice(1).reduce((l,[x,y],i) => l + Math.hypot(x-p[i][0],y-p[i][1]),0);
const hex = (x,y,r) => Array.from({length:6},(_,i) =>
  [x+r*Math.cos(i*Math.PI/3), y+r*Math.sin(i*Math.PI/3)]);
const rect = (w,l,k) => [[-w+k,-l],[w-k,-l],[w,-l+k],[w,l-k],[w-k,l],[-w+k,l],[-w,l-k],[-w,-l+k]];

// All plan features, including cut-outs and the oscillating edge, are explicit editable paths.
// The studio uses a 900 × 700 drawing with a downward y axis. One initial unit represents 1 mm.
export function aircraft({diameter,spacing,motors}, traits) {
  const paths = [];
  function add(kind, points, trait, extra={}) {
    const ellipse = ['shaft','sweep'].includes(kind);
    const coords = ellipse ? points : [...points,points[0]];
    const p = {
      kind: ellipse ? 'ellipse':'pen', pts:coords.map(([x,y]) => ({x:x+450, y:350-y})),
      weight: kind==='sweep' ? 1 : trait ? 1.65 : 1.2, smooth:false,
      lab:{kind,trait,...extra}, architectureSymbol:['shaft','sweep','blade','arm'].includes(kind)
    };
    if (kind==='hull') p.surfaceRole='body';
    if (kind==='shaft') p.visualRole='hub';
    if (kind==='sweep') p.visualRole='ring';
    if (kind==='blade') p.visualRole='blade';
    if (kind==='arm') p.surfaceRole='frame';
    if (kind==='optic') p.visualRole='pod';
    paths.push(p);
  }
  const R = diameter*12.7, stations = references[diameter].stations;
  const n = traits.dragonfly, amplitude = traits.owl || 0;
  const fine = amplitude ? 12 : 1;
  // UIUC chord stations set a nominal planform. No performance is inferred from the new profile.
  const edge = [], back = [];
  for(let i=0;i<=(stations.length-1)*fine;i++){
    const j = Math.floor(i/fine), s = stations[j], t = stations[j+1] || s, f = i/fine-j;
    const r = s[0]+(t[0]-s[0])*f;
    const pitch = (s[2]+(t[2]-s[2])*f)*Math.PI/180;
    const chord = R*(s[1]+(t[1]-s[1])*f)*Math.cos(pitch), skew = R*.07*Math.sin((r-.17)*Math.PI);
    // Taper the modification to zero before the tip. Keep the reference
    // radius and use identical stations on opposing blades.
    const phase=(r-.30)/.65;
    const wave = traits.lobes&&phase>0&&phase<1?
     amplitude*Math.sin(Math.PI*phase)*Math.sin(2*Math.PI*traits.lobes*phase):
     traits.lobes?0:r>.29999 && r<.95001 ? amplitude*Math.sin((r-.30)*Math.PI*(traits.undulations?12:40)) : 0;
    edge.push([r*R, skew+.44*chord+wave]);
    if (i%fine===0) back.push([r*R,skew-.56*chord]);
  }
  let rotor = 0;
  for(const sy of [-1,1]) for(const sx of [-1,1]){
    const seat=motors?.[rotor],x=seat?.x??sx*transversePitch/2,y=seat?.y??sy*spacing/2;
    const X = sx*38, Y = sy*39, L = Math.hypot(x-X,y-Y);
    const ux=(x-X)/L, uy=(y-Y)/L;
    const arm = (u,v) => [X+u*ux-v*uy,Y+u*uy+v*ux];
    const part = 'arm'+rotor++;
    const nature = n ? 'dragonfly':null;
    const span = L-32;
    const half = d => 26-12*d/L;
    add('arm',[[0,-26],[L,-14],[L+8,-9],[L+8,9],[L,14],[0,26]].map(p=>arm(...p)),nature,{part});
    if(n){
      const step = span/(n+1);
      for(let i=0;i<n;i++){
        if(traits.networkCells){
          // Irregular polygonal cell study (different from the diagonal vein/truss).
          // Keep each cut inside the existing arm footprint and separated from its neighbours.
          const a=15+i*step, b=a+step*.82, mid=(a+b)/2, w=half(mid)*.63, s=i%2?1:-1;
          const local=[[a,0],[a+step*.18,-w],[b-step*.16,-w*.84],[b,w*.12],[b-step*.23,w],[a+step*.14,w*.75]];
          add('opening',local.map(([u,v])=>arm(u,v*s)),nature,{part});continue;
        }
        const sign=i%2?-1:1;
        const vertex=(u,s) => arm(u,s*(half(u)-3));
        const a=15+i*step;
        const pts=[vertex(a,sign),vertex(a+step,-sign),vertex(a+step*2,sign)];
        const mean = pts.reduce(([x,y],[u,v])=>[x+u/3,y+v/3],[0,0]);
        add('opening',pts.map(([u,v])=>[.84*u+.16*mean[0],.84*v+.16*mean[1]]),nature,{part});
      }
    }
    const circle = r => [[x-r,y-r],[x+r,y+r]];
    const assembly='motor'+rotor;
    add('shaft',circle(19),null,{assembly});
    add('sweep',circle(R),null,{assembly});
    const clockwise = seat?.spin??sx*sy;
    const angle = sx*sy*.48 + sy*.12;
    const blade = [[R*.065,R*.041],...edge,...back.slice().reverse(),[R*.065,-R*.041]];
    for (const dir of [1,-1]){
      const map = ([u,v]) => [x+dir*(u*Math.cos(angle)-clockwise*v*Math.sin(angle)),
                              y+dir*(u*Math.sin(angle)+clockwise*v*Math.cos(angle))];
      add('blade',blade.map(map),amplitude?'owl':null,{edgeCount:edge.length,diameter,assembly});
    }
  }
  const nose = traits.kingfisher || 36;
  // A half-outline sampled from the tail towards the tip. Keep station pairs for 3D lofting.
  const stationsXY = [[13,114],[34,103],[47,80],[52,48],[53,9],[52,-33],[48,-52],
    [traits.kingfisher?37:45,-52-.37*nose],[traits.kingfisher?20:36,-52-.75*nose],
    [traits.kingfisher?7:26,-52-nose]];
  add('hull',[...stationsXY,...stationsXY.slice().reverse().map(([x,y])=>[-x,y])],
      traits.kingfisher?'kingfisher':null);
  add('optic',rect(24,17,7).map(([x,y])=>[x,y-52-.7*nose]),null);
  const deck = traits.honeycomb?'honeycomb':null;
  add('deck',rect(39,60,9).map(([x,y])=>[x,y+13]),deck,{part:'deck'});
  if(traits.diagrid){
    // Rotated square apertures form continuous intersecting diagonal beams.
    // Retain a solid edge band and respect the user-selected minimum web.
    const pitch=24,margin=Math.max(5,(traits.minimumWeb||1.5)+1.5);
    const web=Math.max(4.5,(traits.minimumWeb||1.5)+1.5);
    const radius=(pitch-web)/Math.SQRT2*(.55+.45*Math.max(0,Math.min(1,traits.diagrid)));
    for(let a=-4;a<=4;a++)for(let b=-4;b<=4;b++){
      const x=(a+b)*pitch/Math.SQRT2,y=(a-b)*pitch/Math.SQRT2;
      const diamond=[[x-radius,y],[x,y-radius],[x+radius,y],[x,y+radius]];
      if(!diamond.every(([u,v])=>Math.abs(u)<39-margin&&Math.abs(v)<60-margin&&Math.abs(u)+Math.abs(v)<90-margin*Math.SQRT2))continue;
      add('opening',diamond.map(([u,v])=>[u,v+13]),null,{part:'deck'});
    }
  }
  if(traits.orthogonal||traits.porous||traits.round){
    const rectilinear=!!traits.orthogonal,t=Math.max(0,Math.min(1,traits.orthogonal||traits.porous||traits.round));
    const margin=Math.max(5,(traits.minimumWeb||1.5)+1.5),web=Math.max(4.5,(traits.minimumWeb||1.5)+1.5);
    const insideDeck=([x,y])=>Math.abs(x)<39-margin&&Math.abs(y)<60-margin&&Math.abs(x)+Math.abs(y)<90-margin*Math.SQRT2;
    const px=rectilinear?22:18,py=rectilinear?23:18;
    for(let col=-2;col<=2;col++)for(let row=-3;row<=3;row++){
      const x=col*px,y=row*py+(rectilinear?0:Math.abs(col%2)*py/2);
      let cut;
      if(rectilinear){
        const w=(px-web)/2*(.55+.45*t),h=(py-web)/2*(.55+.45*t);
        cut=[[x-w,y-h],[x+w,y-h],[x+w,y+h],[x-w,y+h]];
      }else if(traits.round){
        const r=(Math.min(px,py)-web)/2*(.55+.45*t);
        cut=Array.from({length:16},(_,i)=>[x+r*Math.cos(i*Math.PI/8),y+r*Math.sin(i*Math.PI/8)]);
      }else{
        // Rounded and graded pores remain inside non-overlapping bounded discs.
        const seed=(col+3)*2.17+(row+4)*1.91,variation=.65+.30*(.5+.5*Math.sin(seed));
        const rad=(Math.min(px,py)-web)/2*variation*(.55+.45*t);
        cut=Array.from({length:10},(_,i)=>{const a=i*Math.PI/5,f=.86+.12*Math.sin(2*a+seed);return [x+rad*f*Math.cos(a),y+rad*f*Math.sin(a)];});
      }
      if(cut.every(insideDeck))add('opening',cut.map(([u,v])=>[u,v+13]),null,{part:'deck'});
    }
  }
  if(deck) {
    const pitch = 17;
    for(let col=-2;col<=2;col++) for(let row=-3;row<=3;row++){
      const cy = pitch*(row + Math.abs(col%2)/2);
      if(Math.abs(cy)>45)continue;
      const centreX=col*pitch*Math.sqrt(3)/2,centreY=cy+13,r=(pitch-traits.honeycomb)/Math.sqrt(3);
      const cell=hex(centreX,centreY,r);
      // Irregular cells retain the same safe envelope as the hexagonal cut,
      // but differ in visible topology and rhythm; no strength claim.
      const outline=traits.networkCells?cell.map(([x,y],i)=>{const f=.62+.34*(.5+.5*Math.sin((col+3)*2.17+(row+4)*1.91+i*3.49));return [centreX+(x-centreX)*f,centreY+(y-centreY)*f]}):cell;
      add('opening',outline,deck,{part:'deck'});
    }
  }
  return paths;
}

export const points = path => path.pts.map(p=>[p.x-450,350-p.y]);
export function measures(paths) {
  const group = kind => paths.filter(p=>p.lab.kind===kind);
  const size = list => list.reduce((a,p)=>a+area(points(p)),0);
  const cuts = group('opening');
  const arms = size(group('arm')), plate = size(group('deck'));
  const armCuts = size(cuts.filter(p=>p.lab.part!=='deck'));
  const deckCuts = size(cuts.filter(p=>p.lab.part==='deck'));
  const blade = group('blade')[0], leading = points(blade).slice(1,1+blade.lab.edgeCount);
  const hull = points(group('hull')[0]);
  const nose = hull[6][1]-hull[9][1];
  return {
    dragonfly: [['Arm area', (arms-armCuts)/100,'cm²'],['Open fraction',100*armCuts/arms,'%']],
    owl: [['Leading edge',length(leading),'mm'],['Blade plan area',area(points(blade))/100,'cm²']],
    kingfisher: [['Nose length',nose,'mm'],['Mean half-angle',Math.atan((hull[6][0]-hull[9][0])/nose)*180/Math.PI,'°']],
    honeycomb: [['Panel area',(plate-deckCuts)/100,'cm²'],['Open fraction',100*deckCuts/plate,'%']]
  };
}
