// When the background has a distinct hue (e.g. open water), its boundary
// carries more information than the strongest local ridge inside each foot.

function waterMask({width:w,height:h,data}){
  const rim=[];
  for(let i=1;i<=48;i++){
    const x=Math.floor(w*i/49),y=Math.floor(h*i/49);
    rim.push(x,(h-1)*w+x,y*w,y*w+w-1);
  }
  const median=values=>values.sort((a,b)=>a-b)[values.length>>1];
  const base=[0,1,2].map(k=>median(rim.map(i=>data[4*i+k])));
  const mean=(base[0]+base[1]+base[2])/3;
  const chroma=base.map(v=>v-mean),size=Math.hypot(...chroma);
  if(size<18)return null;
  // Score the colour of the water relative to brightness. A small
  // regulariser keeps nearly black pixels from passing on JPEG noise.
  const [r,g,b]=chroma.map(v=>v/size);
  const score=i=>{
    const a=data[4*i],d=data[4*i+1],c=data[4*i+2];
    return (r*a+g*d+b*c)/Math.min(mean+32,(a+d+c)/3+32);
  };
  const cutoff=.59*median(rim.map(score));
  if(cutoff<.18||rim.filter(i=>score(i)>=cutoff).length<.7*rim.length)return null;
  const mask=new Uint8Array(w*h);
  for(let i=0;i<mask.length;i++)mask[i]=Number(score(i)<cutoff);
  // Remove isolated highlights, but preserve small gaps between digits.
  const clean=new Uint8Array(w*h);
  for(let y=1;y<h-1;y++)for(let i=y*w+1;i<(y+1)*w-1;i++){
    clean[i]=Number(mask[i]+mask[i-1]+mask[i+1]+mask[i-w]+mask[i+w]>=3);
  }
  return clean;
}

// March around foreground regions. Each grid edge has one successor and is
// visited at most once. Diagonal neighbours do not join across water.
function perimeters(mask,w,h){
  const next=new Int32Array(2*w*h);
  for(let y=0;y<h-1;y++)for(let i=y*w;i<(y+1)*w-1;i++){
    const a=mask[i],b=mask[i+1],c=mask[i+w+1],d=mask[i+w];
    if(a===b&&a===c&&a===d)continue;
    const top=2*i,right=top+3,bottom=top+2*w,left=top+1;
    if(!a&&b)next[top]=!c?right:!d?bottom:left;
    if(!b&&c)next[right]=!d?bottom:!a?left:top;
    if(!c&&d)next[bottom]=!a?left:!b?top:right;
    if(!d&&a)next[left]=!b?top:!c?right:bottom;
  }
  const outlines=[];
  for(let start=1;start<next.length;start++){
    if(!next[start])continue;
    const path=[];
    let edge=start;
    do{
      const i=edge>>1;
      path.push([i%w+(edge%2 ? .5:1),Math.floor(i/w)+(edge%2?1:.5)]);
      const old=edge;
      edge=next[old];next[old]=0;
    }while(next[edge]);
    if(edge===start&&path.length>Math.min(w,h)*.5)outlines.push(path);
  }
  return outlines;
}

const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const length=path=>path.reduce((sum,p,i)=>i?sum+dist(path[i-1],p):0,0);
function closest(path,point){
  let index=0,d=Infinity;
  for(let i=0;i<path.length;i++){
    const v=dist(path[i],point);
    if(v<d){d=v;index=i}
  }
  return {index,d};
}
function section(outline,guide,short,other){
  const target=length(guide);
  if(target<short*.25||target>short*5)return null;
  const area=guide.reduce((sum,[x,y],i)=>{
    const [u,v]=guide[(i+1)%guide.length];
    return sum+x*v-y*u;
  },0);
  const ring=area<0?outline:[...outline].reverse();
  // Approach each attachment from its own side. The nearest point to a
  // misplaced endpoint can be on the opposite side of the same flipper.
  function root(points,dir){
    let i=1,d=target*.20;
    while(i<points.length-1&&dist(points[i-1],points[i])<d){
      d-=dist(points[i-1],points[i]);i++;
    }
    const anchor=points[i].map((v,k)=>points[i-1][k]+(v-points[i-1][k])*d/(dist(points[i-1],points[i])||1));
    let {index}=closest(ring,anchor);
    let best=Infinity,result=-1;
    for(let j=0;j<Math.min(ring.length,target*.52);j++){
      const score=dist(ring[index],points[0]);
      if(score<best){best=score;result=index}
      index=(index+dir+ring.length)%ring.length;
    }
    if(best>=short*.11)return -1;
    const outer=closest(other,points[0]).d>=closest(other,points.at(-1)).d;
    const at=i=>ring[(i+ring.length)%ring.length];
    const span=Math.round(short*(outer ? .06:.04));
    let shoulder=result,strongest=Math.PI/8;
    for(let j=0;j<2*span;j++){
      const k=result+j*dir,p=at(k),a=at(k-span),b=at(k+span);
      if(dist(p,points[0])>short*(outer ? .10:.07))break;
      const u=p[0]-a[0],v=p[1]-a[1],x=b[0]-p[0],y=b[1]-p[1];
      const turn=-Math.sign(area)*Math.atan2(u*y-v*x,u*x+v*y);
      // On the inside, stop at the first notch where the water ends.
      if(!outer&&turn>Math.PI/3)return (k+ring.length)%ring.length;
      // On the outside, look for a broad bend where the flared foot
      // narrows into the torso. Stop searching when the bend reverses.
      if(outer&&turn<=0)break;
      if(outer&&turn>strongest&&turn<Math.PI/3){
        strongest=turn;shoulder=(k+ring.length)%ring.length;
      }
    }
    return shoulder;
  }
  const start=root(guide,-1),end=root([...guide].reverse(),1);
  if(start<0||end<0)return null;
  const path=start<=end?ring.slice(start,end+1):ring.slice(start).concat(ring.slice(0,end+1));
  const ratio=length(path)/target;
  if(ratio<.72||ratio>1.65)return null;
  // Check proximity in both directions. A length match alone can pick
  // the central tail or a different region of the water.
  const near=(a,b)=>a.every(p=>closest(b,p).d<short*.12);
  if(near(guide,path)&&near(path,guide))return path;
  return null;
}
export function flipperEdges(lines,pixels){
  const {width:w,height:h}=pixels,mask=waterMask(pixels);
  if(!mask)return null;
  const outlines=perimeters(mask,w,h);
  const guides=lines.map(line=>line.map(([x,y])=>[x*w/1000,y*h/1000]));
  return guides.map((guide,i)=>{
    for(const outline of outlines){
      const path=section(outline,guide,Math.min(w,h),guides[1-i]);
      if(path)return path;
    }
    return null;
  });
}
