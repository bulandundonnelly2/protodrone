import {area,points} from './geometry.mjs';

export function inside([x,y],q) {
  let hit=false;
  for (let j=q.length-1,i=0;i<q.length;j=i++){
    const [a,b]=q[i], [c,d]=q[j];
    if ((b>y)!==(d>y) && x<(c-a)*(y-b)/(d-b)+a) hit=!hit;
  }
  return hit;
}
const side=([x,y],[u,v],[s,t])=>(u-x)*(t-y)-(s-x)*(v-y);
function meet(a,b,c,d){
  for(let i=0;i<2;i++){
    if(Math.max(a[i],b[i])<Math.min(c[i],d[i])||Math.max(c[i],d[i])<Math.min(a[i],b[i]))return false;
  }
  return side(a,b,c)*side(a,b,d)<=0&&side(c,d,a)*side(c,d,b)<=0;
}
export function intersects(a,b){
  return a.some((u,i)=>b.some((p,j)=>meet(u,a[(i+1)%a.length],p,b[(j+1)%b.length])));
}
function folded(poly){
  return poly.some((a,i)=>poly.some((b,j)=>j>i+1&&!(i===0&&j===poly.length-1)&&
    meet(a,poly[i+1],b,poly[(j+1)%poly.length])));
}
export function openPoints(p) {
  const q=points(p);
  if(q.length>2 && Math.hypot(q[0][0]-q.at(-1)[0],q[0][1]-q.at(-1)[1])<.001)q.pop();
  return q;
}

// Keep the material calculation and the actual model on exactly the same holes.
export function acceptedHoles(parent,openings){
  const q=openPoints(parent),cuts=[];
  for(const path of openings){
    if(path.partGroup!==parent.partGroup || path.lab.part!==parent.lab.part ||
        path.dnaBatches?.[0]!==parent.dnaBatches?.[0]) continue;
    const poly=openPoints(path);
    if(poly.length<3 || area(poly)<1e-7 || folded(poly) || !poly.every(pt=>inside(pt,q)) || intersects(poly,q) ||
      cuts.some(({poly:old})=>poly.some(pt=>inside(pt,old)) || old.some(pt=>inside(pt,poly)) || intersects(poly,old))) continue;
    cuts.push({path,poly});
  }
  return cuts;
}
