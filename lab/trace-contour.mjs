import {flipperEdges} from './trace-silhouette.mjs';
import {simplify} from './photo-guide.mjs';

// Fit only within the neighbourhood of the proposed biological edge. All
// distances here are in study pixels, not square normalised coordinates.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);

function resample(points,n){
  const length=[0];
  for(let i=1;i<points.length;i++)length.push(length[i-1]+dist(points[i],points[i-1]));
  let j=1;
  return Array.from({length:n},(_,i)=>{
    const d=length.at(-1)*i/(n-1);
    while(j<points.length-1&&length[j]<d)j++;
    const t=(d-length[j-1])/(length[j]-length[j-1]||1);
    return points[j-1].map((a,k)=>a+(points[j][k]-a)*t);
  });
}
function smooth(points,passes){
  for(let p=0;p<passes;p++){
    points=points.map((q,i)=>!i||i===points.length-1?q:
      q.map((v,k)=>(points[i-1][k]+2*v+points[i+1][k])/4));
  }
  return points;
}

function cross(a,b,c){
  return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
}
// Count touching as a collision between two flippers, including after rounding.
function intersects(p,q=p){
  for(let i=1;i<p.length;i++){
    const a=p[i-1],b=p[i];
    for(let j=p===q?i+2:1;j<q.length;j++){
      const c=q[j-1],d=q[j];
      if([0,1].some(k=>Math.max(a[k],b[k])<Math.min(c[k],d[k])||
          Math.min(a[k],b[k])>Math.max(c[k],d[k])))continue;
      if(cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0)return true;
    }
  }
  return false;
}

// Where there is an even backdrop, favour transitions into it over equally
// strong internal texture. Ignore the prior on mottled or multi-colour borders.
function backdrop({width:w,height:h,data}){
  const rim=[];
  for(let i=1;i<33;i++){
    const x=Math.floor(i*w/33),y=Math.floor(i*h/33);
    for(const off of [x,(h-1)*w+x,y*w,y*w+w-1])rim.push(off*4);
  }
  const median=[0,1,2].map(k=>rim.map(i=>data[i+k]).sort((a,b)=>a-b)[rim.length>>1]);
  const similarity=i=>clamp((85-Math.hypot(data[i]-median[0],data[i+1]-median[1],data[i+2]-median[2]))/60,0,1);
  return rim.filter(i=>similarity(i)>.8).length>rim.length*.65?similarity:null;
}

// Allow a prematurely stopped flank to continue a short distance along
// the visible edge. Require consistent contrast across the edge and a quiet
// exterior. Stripes inside the fur do not justify extending the tail.
function followRoot(points,side,limit,light){
  const start=points[0],base=points[Math.min(points.length-1,12)];
  const len=dist(start,base);
  if(len<limit*.5||len===0)return [];
  const dx=(start[0]-base[0])/len,dy=(start[1]-base[1])/len;
  const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
  const texture=(a,c)=>mean(a.map(v=>Math.abs(v-c)));
  let offset=0,weak=0;
  const extra=[];
  for(let d=3;d<=limit;d+=3){
    const x=start[0]+d*dx,y=start[1]+d*dy;
    const sample=(t,v)=>light(x-dy*t+dx*v,y+dx*t+dy*v);
    let best=-Infinity,next=offset;
    for(let u=offset-2;u<=offset+2;u++){
      const outer=[],inner=[];
      for(const r of [3,6,9])for(const v of [-4,-2,0,2,4]){
        outer.push(sample(u+side*(r+1),v));
        inner.push(sample(u-side*(r-3),v));
      }
      const bg=mean(outer),fg=mean(inner);
      const score=Math.abs(bg-fg)+1.7*texture(inner,fg)-2*texture(outer,bg)-2*Math.abs(u-offset);
      if(score>best){next=u;best=score}
    }
    if(best<19){if(++weak>1)break;next=offset}else weak=0;
    offset=next;
    extra.push([x-dy*offset,y+dx*offset]);
  }
  return weak?extra.slice(0,-1):extra;
}

// The root can be in focus and still lead the trace onto the rump.
// Trim the short turn only when it disagrees with both adjacent flanks.
function tailAttachment(points){
  if(points.length<40)return points;
  const step=Math.max(1,Math.round(points.length*.02));
  function aligned(a,b,c,d){
    const dot=(b[0]-a[0])*(d[0]-c[0])+(b[1]-a[1])*(d[1]-c[1]);
    return dot>=Math.SQRT1_2*dist(a,b)*dist(c,d);
  }
  function trim(q){
    const a=q[0],b=q[step];
    return !aligned(a,b,b,q[step*3])&&!aligned(a,b,q.at(-1),q.at(-1-step*3))?step:0;
  }
  return points.slice(trim(points),points.length-trim([...points].reverse()));
}

// The body-arch guide runs from head to back. A raised hind limb can
// continue the silhouette with a new slope and a different coat tone.
// Stop at that transition only when both cues persist near the end.
function dorsalArc(points,light){
  if(points.length<30)return points;
  const span=Math.max(3,Math.round(points.length*.045));
  const sign=Math.sign(points.at(-1)[0]-points[0][0])||1;
  const angle=(a,b)=>Math.atan2(a[1]-b[1],Math.abs(b[0]-a[0]));
  function inside(i){
    const [x,y]=points[i],a=points[i-1],b=points[i+1],scale=sign*5/(dist(a,b)||1);
    const u=(a[1]-b[1])*scale,v=(b[0]-a[0])*scale;
    return (light(x+u,y+v)+light(x+1.5*u,y+1.5*v))/2;
  }
  let strongest=35,stop=points.length;
  for(let i=points.length-3*span;i<=points.length-span-1;i++){
    const before=angle(points[i-3*span],points[i-span]),after=angle(points[i],points[i+span]);
    if(after<Math.PI/5||after-before<Math.PI/20)continue;
    let gain=0;
    for(let j=1;j<span;j++)gain+=inside(i-j)-inside(i+j);
    gain=Math.abs(gain)/(span-1);
    if(gain>strongest){strongest=gain;stop=i+1}
  }
  return points.slice(0,stop);
}

// Dynamic programming over normal offsets. Selecting a whole path lets a
// strong boundary carry through a few weak pixels without switching ridges.
export function snapLine(line,pixels,{silhouette=false,tail=false,arch=false}={}){
  const {width:w,height:h,data}=pixels;
  if(line.length<2||w<8||h<8)return null;
  const raw=line.map(([x,y])=>[x*w/1000,y*h/1000]);
  const length=raw.slice(1).reduce((s,p,i)=>s+dist(p,raw[i]),0);
  if(length<8)return null;
  // A stray last point sometimes turns back into the fur. Discard only
  // short reversals at an attachment, never a bend at the distal tip.
  if(tail&&raw.length>=6){
    for(let i=0;i<2;i++){
      const [p,q,r]=raw;
      if((p[0]-q[0])*(r[0]-q[0])+(p[1]-q[1])*(r[1]-q[1])>0&&dist(p,q)<length*.08)raw.shift();
      raw.reverse();
    }
  }
  const q=smooth(resample(raw,clamp(Math.ceil(length/3),line.length,320)),4);
  const radius=clamp(Math.round(Math.min(w,h)*(tail ? .067:silhouette ? .045:.022)),4,tail?44:28);
  const bandSize=tail?18:5;
  const count=2*radius+1,bg=silhouette?backdrop(pixels):null;
  const pixel=(x,y)=>4*(clamp(Math.round(y),0,h-1)*w+clamp(Math.round(x),0,w-1));
  // On a returning perimeter the background must stay on the same side.
  // The opposite edge of a narrow gap can have even higher contrast.
  const area=raw.reduce((sum,p,i)=>sum+cross([0,0],p,raw[(i+1)%raw.length]),0);
  const outside=dist(raw[0],raw.at(-1))<length*.45?-Math.sign(area):0;
  const normals=[],parents=[],support=[];
  // Near the root the background may be the animal itself. Fade out
  // the assumption that there is a clear strip of air beyond the fur.
  const exposed=i=>Math.min(1,Math.min(i,q.length-1-i)/(q.length*.055));
  let prev=new Float32Array(count);
  for(let i=0;i<q.length;i++){
    const [x,y]=q[i],a=q[Math.max(0,i-2)],b=q[Math.min(q.length-1,i+2)];
    const len=dist(a,b)||1,nx=(a[1]-b[1])/len,ny=(b[0]-a[0])/len;
    normals.push([nx,ny]);
    const row=new Float32Array(count),from=new Int16Array(count),edge=new Float32Array(count);
    // Average along the tangent before looking across the edge. Compare
    // both fine and wider bands to suppress single hairs and thin stripes.
    const band=[];
    for(let j=-bandSize;j<count+bandSize;j++){
      const u=x+nx*(j-radius),v=y+ny*(j-radius);
      const l=pixel(u-ny*2,v+nx*2),m=pixel(u,v),r=pixel(u+ny*2,v-nx*2);
      const sample=[0,1,2].map(k=>(data[l+k]+2*data[m+k]+data[r+k])/4);
      // Pool a longer stretch of the dorsal edge to suppress ripples.
      if(arch){
        for(const d of [-8,-5,5,8]){
          const z=pixel(u-ny*d,v+nx*d);
          for(let k=0;k<3;k++)sample[k]+=.5*data[z+k];
        }
        for(let k=0;k<3;k++)sample[k]/=3;
      }
      sample.push(bg?(bg(l)+2*bg(m)+bg(r))/4:0);
      band.push(sample);
    }
    for(let j=0;j<count;j++){
      const d=j-radius,mid=j+bandSize;
      let contrast=0;
      for(let k=0;k<3;k++){
        const fine=band[mid+2][k]-band[mid-2][k],wide=band[mid+5][k]-band[mid-5][k];
        if(tail){
          const outer=band[mid+8][k]+band[mid+11][k]-band[mid-8][k]-band[mid-11][k];
          contrast+=Math.abs(.33*fine+.32*wide+.175*outer)/3;
        }else contrast+=Math.abs(.68*fine+.32*wide)/3;
      }
      const delta=band[mid+3][3]-band[mid-3][3];
      const border=outside?Math.max(0,outside*delta):Math.abs(delta);
      edge[j]=Math.min(1,contrast/(tail?110:64))*(bg ? .4+.65*border:1);
      if(tail&&outside){
        let spread=0,change=0;
        for(let k=0;k<3;k++){
          const far=(band[mid+13*outside][k]+band[mid+18*outside][k])/2;
          const near=(band[mid+4*outside][k]+band[mid+7*outside][k])/2;
          const inside=(band[mid-3*outside][k]+band[mid-7*outside][k])/2;
          spread+=Math.abs(far-near)/3;
          change+=Math.abs(inside-near)/3;
        }
        edge[j]+=exposed(i)*(-.25*edge[j]+.35*clamp(change/55,0,1)-.55*clamp(spread/35,0,1));
      }
      const prior=arch ? .60 : tail ? .17 : (i===0||i===q.length-1) ? .45:.21;
      let best=-Infinity;
      for(let k=Math.max(0,j-5);k<=Math.min(count-1,j+5);k++){
        const score=prev[k]-(arch ? .22:.052)*(k-j)**2;
        if(score>best){best=score;from[j]=k}
      }
      row[j]=best+edge[j]-prior*(d/radius)**2;
    }
    parents.push(from);support.push(edge);prev=row;
  }
  let j=prev.indexOf(Math.max(...prev)),hits=0,miss=0,longest=0;
  const out=[];
  for(let i=q.length-1;i>=0;i--){
    if(support[i][j]>=.18){hits++;miss=0}else longest=Math.max(longest,++miss);
    // The contrast maximum is slightly inside a soft fur boundary.
    // Include one pixel of the fringe on exposed parts of a tail.
    out[i]=q[i].map((x,k)=>x+(j-radius+(tail?outside*exposed(i):0))*normals[i][k]);
    j=parents[i][j];
  }
  if(hits<q.length*(silhouette ? .68:.50)||longest>Math.max(3,Math.ceil(q.length*.13)))return null;
  let fitted=smooth(out,tail||arch?12:silhouette?5:2);
  const light=(x,y)=>{const i=pixel(x,y);return (data[i]+data[i+1]+data[i+2])/3};
  if(tail&&outside){
    const limit=Math.min(.074*Math.min(w,h),length*.065);
    const a=followRoot(fitted,-outside,limit,light);
    const b=followRoot([...fitted].reverse(),outside,limit,light);
    // Where both flanks continue equally far there is no evidence that
    // one side started early. Leave those attachment points alone.
    const n=Math.abs(a.length-b.length);
    if(n*3>limit/3){
      fitted=smooth(a.length>b.length?[...a.slice(0,n).reverse(),...fitted]:[...fitted,...b.slice(0,n)],6);
    }
  }
  const points=resample(fitted,Math.min(96,q.length));
  return normalise(arch?dorsalArc(points,light):tail?tailAttachment(points):points,pixels);
}

// Simplify by distance instead of retaining every Nth vertex. This leaves
// points available for the small turns at the tips of the webbing.
function webbing(path,pixels){
  if(!path)return null;
  const points=smooth(path,12);
  for(const tolerance of [1,1.25,1.5,2,2.5]){
    const reduced=simplify(points,tolerance);
    if(reduced.length<=96)return normalise(reduced,pixels);
  }
  return null;
}

function normalise(points,{width:w,height:h}){
  const result=points.map(p=>p.map((v,k)=>clamp(Math.round(v*1000/(k?h:w)),0,1000)))
    .filter((p,i,pts)=>!i||dist(p,pts[i-1])>0);
  return result.length<3||intersects(result)?null:result;
}

export function registerGuide(guide,study,pixels){
  const focus=study.feature.split(' · ')[0];
  const pair=/^(paired |webbed |spread )?(hind|rear) (flipper|foot|feet)/i.test(focus);
  const tail=/\b(cat|cats|kitten|feline|felis catus)\b/i.test(study.subject)&&/\btail\b/i.test(focus)&&!/body|back|posture/i.test(focus);
  const seal=/\bseals?\b|pinniped/i.test(study.subject);
  const arch=seal&&
    /(?:body|spine|back) arch|arched (?:back|spine)|crescent (?:silhouette|outline)|dorsal torso/i.test(focus);
  const silhouette=pair||tail||arch||/silhouette|profile|outline|contour|body arch|dorsal fin/i.test(focus);
  if(!guide?.lines?.length||pair&&guide.lines.length!==2||(tail||arch)&&guide.lines.length!==1)return null;
  // Without distinct water use the original contrast search. Once the
  // water is identifiable, a missing perimeter must not fall back to a rib.
  const edges=pair&&seal&&flipperEdges(guide.lines,pixels);
  const lines=edges?edges.map(path=>webbing(path,pixels))
    :guide.lines.map(q=>snapLine(q,pixels,{silhouette,tail,arch}));
  // Keep supported edges of a general multi-edge study; never relax anatomy-specific completeness.
  if(lines.some(q=>!q)){
    if(pair||tail||arch||lines.every(q=>!q))return null;
    return {...guide,lines:lines.filter(Boolean)};
  }
  if(pair&&intersects(lines[0],lines[1]))return null;
  for(const q of lines){
    if(!tail&&!pair)continue;
    // A complete perimeter returns to the attachment, not to the tip.
    const span=Math.max(...q.map(p=>dist(q[0],p)));
    if(span<135||dist(q[0],q.at(-1))>.75*span)return null;
    if(q.some(([x,y])=>x<3||y<3||x>997||y>997))return null;
  }
  return {...guide,lines};
}
