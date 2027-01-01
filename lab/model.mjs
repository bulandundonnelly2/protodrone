import {cladding,addedStock,relief,finishes} from './form-language.mjs';
import {sparVoids} from './quad-layout.mjs';
import {references} from './references.mjs';

// Used by the lab and the editor. Derive geometry directly from each editable outline.
// Each mesh keeps the IDs of the curves it came from for picking, the Lens and OBJ export.
import {ink,graphite,alu,ivory,lime,motor,lens} from './hardware.mjs';
const centre = q => q.reduce(([x,y],[u,v])=>[x+u/q.length,y+v/q.length],[0,0]);
const shift = (q,k) => {
  const [x,y]=centre(q);
  return q.map(([u,v])=>[x+(u-x)*k,y+(v-y)*k]);
};
import {openPoints, acceptedHoles} from './outlines.mjs';
export function buildAirframe(T, group, paths, {highlight=true}={}) {
  let sources = [], label;
  const materials = new Map();
  function put(geo,c,x=0,y=0,z=0,metal=.32,rough=.37) {
    // In the unhighlighted Lab view, even the green hardware accents go neutral.
    if(!highlight&&c===lime)c=alu;
    const key=[label,c,metal,rough].join('/');
    if (!materials.has(key)) materials.set(key,new T.MeshStandardMaterial({
      color:c, metalness:metal, roughness:rough, side:T.DoubleSide,
      ...(c===lime?{emissive:0x618609,emissiveIntensity:.42}:{})
    }));
    const m=new T.Mesh(geo,materials.get(key));
    m.position.set(x,y,z); m.name='bio_'+label;
    m.userData.sourceIds=sources;
    m.castShadow=true; m.receiveShadow=true;
    group.add(m);
    return m;
  }
  const cyl=(x,y,z,r,h,c,r2=r,n=32,metal=.44)=>{
    const g=new T.CylinderGeometry(r2,r,h,n);
    g.rotateX(Math.PI/2);
    return put(g,c,x,y,z,metal);
  };
  function slab(q,z,h,c,b=.55,holes=[]){
    const verts=pts=>pts.map(([x,y])=>new T.Vector2(x,y));
    const shape=new T.Shape(verts(q));
    for(const cut of holes) shape.holes.push(new T.Path(verts(cut)));
    const g=new T.ExtrudeGeometry(shape,{depth:h-2*b,bevelEnabled:b>0,bevelThickness:b,bevelSize:b,bevelSegments:2,steps:1});
    return put(g,c,0,0,z+b);
  }
  const lid=paths.find(p=>p.lab?.kind==='deck')?.lab.sectionSize??4;
  const deck=paths.find(p=>p.lab?.kind==='deck');
  const seat=deck?openPoints(deck):[];
  const limit=k=>[Math.min(...seat.map(v=>v[k]))-6,Math.max(...seat.map(v=>v[k]))+6];
  const [left,right]=limit(0),[back,front]=limit(1);
  const reinforced=paths.some(p=>p.lab?.kind==="stiffener");
  const motorFeet=!paths.some(p=>p.skeleton&&p.partDesign?.landing&&p.partDesign.landing!=='skids');
  const openings=paths.filter(p=>p.lab?.kind==='opening');
  const used=new Set();
  for(const p of paths){
    if(!p.lab)continue;
    label=p.lab.kind;
    const form=p.lab.form,colors=form&&finishes[form.finish];
    sources=[p.id];
    const q=openPoints(p),[x,y]=centre(q);
    const active=!!p.lab.trait, accent=highlight&&active;
    const morphology=p.morphology?.kind, depth=p.morphology?.depth||0, influence=Math.max(0,Math.min(1,p.morphology?.strength||0)),faceted=morphology==='faceted'?influence:0;
    const scale=Math.min(3,Math.max(.1,Number(p.partScale)||1));
    const rotation=-(Number(p.partAngle)||0)*Math.PI/180;
    if(label==='sweep'&&p.lab.guard&&q.length===2){
      const R=Math.hypot(q[1][0]-q[0][0],0)*.5+8;
      const ring=Array.from({length:72},(_,i)=>i*Math.PI/36);
      const loop=r=>ring.map(a=>[x+r*Math.cos(a),y+r*Math.sin(a)]);
      slab(loop(R+2),32,17,graphite,0,[loop(R-2)]);
      for(let i=0;i<3;i++){
        const a=i*2*Math.PI/3;
        const pt=(u,v)=>[x+u*Math.cos(a)-v*Math.sin(a),y+u*Math.sin(a)+v*Math.cos(a)];
        slab([pt(0,-3),pt(R,-3),pt(R,3),pt(0,3)],-5,5,alu,0);
        const [px,py]=pt(R,0);cyl(px,py,14.5,2,39,graphite);
      }
    }
    if(label==='stiffener')slab(q,29.8+lid,p.lab.height,graphite,.18);
    if(label==='bridge'){
      slab(q,-9,15,colors?.[1]??alu,.3);
      cladding(T,put,p,q,[],6);
    }
    if(label==='brace')slab(q,-8,10,alu,.3);
    if(label==='shaft' && q.length===2){
      const s=Math.max(.1,Math.min(3,Math.abs(q[0][0]-x)/19));
      const band=(z,r,h,c,r2=r,n,metal)=>cyl(x,y,z,r*s,h,c,r2*s,n,metal);
      motor(band,t=>cyl(x+17*s*Math.cos(t),y+17*s*Math.sin(t),17,1.3*s,10,ink,1.3*s,6),motorFeet);
    }
    if(label==='arm'||label==='deck'){
      const cuts=acceptedHoles(p,openings).map(({path,poly})=>{
        used.add(path.id); sources.push(path.id);
        return poly;
      });
      if(q.length<3)continue;
      if(form&&(label==='arm'||!reinforced&&Math.min(...q.map(([x])=>Math.abs(x)))>=30&&rotation===0&&scale===1))
        cladding(T,put,p,q,cuts,label==='arm'?6:30+lid);
      if(label==='arm'){
        // Keep the top seat fixed at +6 mm, including hollow spar bands.
        const depthMM=p.lab.sectionSize??15,base=6-depthMM;
        if(p.lab.section==='tube'&&q.length===28){
          // Box spar with closed skins and solid transverse webs at the nodes.
          const w=Math.min(4,Math.max(2,p.lab.wall||3)),voids=sparVoids(q,w);
          slab(q,base,w,ink,0);slab(q,base+w,depthMM-2*w,alu,0,voids);slab(q,6-w,w,colors?.[1]??graphite,0);
          const rise=Math.min(5,Number(p.lab.nodeRise)||0);
          if(rise>0)for(const i of [4,8]){
            const band=[q[i],q[i+1],q[26-i],q[27-i]];
            slab(band,5.9,rise+.1,alu,Math.min(.35,rise/3));
          }
          continue;
        }
        if(influence>0&&!cuts.length&&q.length===8){
          // A sculpted arm loft, not a flat rectangle. Preserve root and motor seats.
          const vertices=[],indices=[],pairs=[[0,7],[1,6],[2,5],[3,4]],ridge={arched:16,slender:5,rounded:17,faceted:13,broad:7,swept:7,segmented:14}[morphology]||9;
          for(let j=0;j<4;j++){const [a,b]=pairs[j].map(i=>q[i]);const middle=j===1||j===2,peak=6+(middle?(ridge*(1+depth*.25)-6)*influence:0);
            for(const [f,z] of [[0,-6],[1,-6],[1,6],[.5,peak],[0,6]])vertices.push(a[0]*(1-f)+b[0]*f,a[1]*(1-f)+b[1]*f,z);}
          for(let j=0;j<3;j++)for(let k=0;k<5;k++){const a=j*5+k,b=j*5+(k+1)%5,c=b+5,d=a+5;indices.push(a,b,c,a,c,d);}
          for(let k=1;k<4;k++)indices.push(0,k+1,k,15,15+k,16+k);
          const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();put(g,accent?lime:alu);
        }else slab(q,base+3,depthMM-3,colors?.[1]??(accent ? lime : alu),.6,cuts);
        slab(q,base,3,ink,.18,cuts);
      }else{
        slab(shift(q,1.06),26,4,ink);
        slab(q,30,lid,accent ? lime : graphite,.15,cuts);
        if(!active&&!reinforced&&!cuts.length){
          const a=rotation, k=scale;
          const local=(u,v)=>[x+k*(u*Math.cos(a)-v*Math.sin(a)),y+k*(u*Math.sin(a)+v*Math.cos(a))];
          for(let j=0;j<6;j++) for(const sign of [-1,1]){
            const y0=10+j*6;
            slab([[5,0],[27,4],[27,6],[5,2]].map(([u,v])=>local(sign*u,y0+v)),30+lid,.8,ink,.1);
          }
          slab([[-3,-38],[3,-38],[3,-19],[-3,-19]].map(([u,v])=>local(u,v)),30+lid,.85,lime,.1);
        }
      }
    }
    if(label==='blade' && q.length>2){
      const m=p.lab.edgeCount, stations=references[p.lab.diameter]?.stations;
      if(!stations||![18,205].includes(m)||q.length!==m+20){
        slab(q,38,3.6,accent?lime:alu,.18);
        continue;
      }
      // Match each leading-edge point to the sparse trailing edge and the reference
      // pitch station. The rounded cross-section is illustrative, not measured.
      const vertices=[],indices=[],sides=12;
      const fine=(m-1)/(stations.length-1);
      for(let i=0;i<=m;i++){
        const station=Math.max(0,i-1)/fine,j=Math.floor(station),f=station-j;
        const a=q[i],b=q[q.length-1-(i?j+1:0)],c=q[q.length-3-j];
        const u=b[0]+(c[0]-b[0])*f, v=b[1]+(c[1]-b[1])*f;
        const beta=(stations[j][2]*(1-f)+(stations[j+1]||stations[j])[2]*f)*Math.PI/180;
        const width=Math.hypot(u-a[0],v-a[1]),rise=Math.tan(beta)*width;
        const nominal=i?scale*p.lab.diameter*12.7*(stations[j][1]*(1-f)+(stations[j+1]||stations[j])[1]*f)*Math.cos(beta):width;
        for(let k=0;k<sides;k++){
          const t=2*k*Math.PI/sides,alpha=.5-.5*Math.cos(t);
          vertices.push(a[0]+alpha*(u-a[0]),a[1]+alpha*(v-a[1]),
            40+(1-alpha)*rise-.5*nominal*Math.tan(beta)+.055*nominal*Math.sin(t)*(p.lab.sectionSize??100)/100);
          if(i){
            const s=(i-1)*sides+k,d=(i-1)*sides+(k+1)%sides;
            indices.push(s,d,s+sides,d,d+sides,s+sides);
          }
        }
      }
      for(let j=1;j<sides-1;j++){
        const k=m*sides;
        indices.push(0,j+1,j,k,k+j,k+j+1);
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices);
      g.computeVertexNormals();put(g,accent?lime:0x98a7ac);
    }
    if(label==='hull' && q.length===20){
      // Loft rounded casing sections through the ten editable station pairs.
      function shell(z0,z1,k,color){
        const whorl=p.morphology?.cue==='whorl'&&influence>0;
        const riseMap=[],vertices=[],indices=[], N=form?40:whorl?48:faceted>=.65?4:24;
        const divisions=form?8:whorl?6:p.lab.crown||influence>0?4:2;
        const smoothstep=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
        for(let row=0;row<=9*divisions;row++){
          const i=row/divisions,lo=Math.min(8,Math.floor(i)),t=i-lo;
          const station=(a,b)=>q[a].map((v,k)=>v+(q[b][k]-v)*t);
          const [ax,ay]=station(lo,lo+1),[bx,by]=station(19-lo,18-lo);
          for(let j=0;j<=N;j++){
            const f=j/N, dz=(z1-z0)*(.87+.13*Math.cos((f-.5)*Math.PI));
            const edge=(f-.5)*k, cap=1-Math.pow(Math.abs(2*f-1),7)*.14;
            const neutral=dz*cap,edgeValue=Math.abs(2*f-1),shape=morphology==='faceted'?(z1-z0)*(1-.76*edgeValue):morphology==='rounded'?(z1-z0)*(.38+.98*Math.sqrt(Math.max(0,1-edgeValue**2))):morphology==='slender'?(z1-z0)*(.38+.38*Math.sqrt(Math.max(0,1-edgeValue**2))):morphology==='arched'?(z1-z0)*(.55+(.48+.36*Math.exp(-((i-6)**2)/5))*Math.sqrt(Math.max(0,1-edgeValue**2))):morphology==='broad'?(z1-z0)*(.48+.34*Math.sqrt(Math.max(0,1-edgeValue**2))):morphology==='segmented'?neutral*(.82+.18*Math.cos(i*Math.PI/2)**2):neutral;
            const px=(ax+bx)/2+(ax-bx)*edge,py=(ay+by)/2+(ay-by)*edge;
            // Blend the casing continuously into the equipment-cover seat.
            // A hard change at a loft station produces a visible pointed ridge.
            const outside=seat.length?Math.max(0,left-px,px-right,back-py,py-front):18;
            const free=smoothstep(outside/18);
            const blend=influence*(z1>z0?free:1);
            // Spiral flutes displace the loft itself. Keep the deck seat flat
            // and taper the relief out before reaching the perimeter.
            const angle=Math.atan2(i-4.5,(f-.5)*9),radius=Math.hypot((i-4.5)/5,2*f-1);
            const flute=whorl?(z1-z0)*(.10+.08*Math.cos(angle*5-radius*13))*Math.sin(Math.PI*f):0;
            const endTaper=1-.34*(1-smoothstep(i))-.705*smoothstep((i-6)/3);
            let high=(neutral*(1-blend)+(shape+flute)*blend)*endTaper;
            // Vary the dorsal profile beyond the cover. Keep the central
            // equipment volume, deck seat and underside mounts unchanged.
            if(z1>z0&&Number.isFinite(p.lab.crown)){
              const crown=Math.max(-.5,Math.min(.7,p.lab.crown));
              const exposed=Math.max(0,Math.min(1,(-((ay+by)/2)-47)/26));
              const rise=Math.exp(-((i-7.15)**2)/1.65);
              high*=1+crown*exposed*rise*(1-.55*edgeValue**2)*free;
            }
            // Change the side shoulders outside the equipment seat. Blend
            // out at both ends and leave the belly and centreline untouched.
            if(z1>z0&&p.lab.sectionSize!==undefined){
              const side=Math.max(0,Math.min(1,(edgeValue-.55)/.45));
              const gain=side*side*(3-2*side)*Math.sin(Math.PI*i/9);
              high+=gain*(p.lab.sectionSize/100-1)*Math.min(high,24)*free;
            }
            if(whorl&&z1>z0){
              const shoulderLimit=12*free;
              if(high>32)high=32+(shoulderLimit>0?shoulderLimit*Math.tanh((high-32)/shoulderLimit):0);
            }
            // Keep the cover removal corridor clear and taper relief gently
            // into the existing surface. Raised forms remain distinct at 100%.
            const end=smoothstep(Math.min(i,9-i)/3);
            const shoulder=smoothstep(1-((edgeValue-.75)/.25)**2);
            const lift=form&&z1>z0?free*(7*relief(form,end,2*f-1)+
              3*shoulder*relief(form,i/9,(edgeValue-.75)*3)):0;
            riseMap.push(lift);
            vertices.push(px,py,z0+high+lift);
          }
        }
        const bottom=vertices.length/3;
        for(let i=0;i<bottom;i++) vertices.push(vertices[i*3],vertices[i*3+1],z0);
        const face=(a,b,c,d)=>indices.push(a,b,c,a,c,d);
        for(let i=0;i<bottom-1;i++){
          const next=i+N+1;
          if(i% (N+1)<N){
            if(next<bottom){
              face(i,i+1,next+1,next);
              face(i+bottom,next+bottom,next+bottom+1,i+bottom+1);
            }
            if(i<N)face(i,i+bottom,i+bottom+1,i+1);
            if(next>=bottom)face(i+1,i+1+bottom,i+bottom,i);
          }
          if(next<bottom){
            if(i%(N+1)===0)face(i,next,next+bottom,i+bottom);
            if(i%(N+1)===N)face(i,i+bottom,next+bottom,next);
          }
        }
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices);
        const solid=faceted>=.65?g.toNonIndexed():g;
        solid.computeVertexNormals();
        // Smooth only shading along the upper loft for naturally patterned
        // casings. Keep the editable silhouette, mesh vertices and side seats.
        if(z1>z0&&!form&&faceted<.65&&['turkey','plumage','crocodilian','scale'].includes(p.designIdentity?.family)){
          const normal=solid.attributes.normal,original=Float32Array.from(normal.array);
          for(let row=1;row<9*divisions;row++)for(let j=1;j<N;j++){
            const i=row*(N+1)+j,a=(i-N-1)*3,b=i*3,c=(i+N+1)*3;
            const v=[0,1,2].map(k=>original[a+k]*.2+original[b+k]*.6+original[c+k]*.2),len=Math.hypot(...v)||1;
            normal.setXYZ(i,v[0]/len,v[1]/len,v[2]/len);
          }
          normal.needsUpdate=true;
        }
        const mesh=put(solid,color);
        if(form&&z1>z0){
          const top=[];
          for(let i=0;i<indices.length;i+=3){
            const [a,b,c]=indices.slice(i,i+3);
            if(Math.max(a,b,c)<bottom)top.push(a,b,c);
          }
          mesh.userData.formStock=addedStock(vertices,top,riseMap);
        }
      }
      shell(-5,-28,.96,ink);
      slab(q,-6,4,graphite,1);
      shell(-2,30,1,colors?.[0]??(accent ? lime : ivory));
      for(let side of [1,-1]) {
        const [a,b]=q[side===1?5:14];
        const c=scale*Math.cos(rotation),s=scale*Math.sin(rotation);
        cyl(a-side*6*c-2*s,b-side*6*s+2*c,22,2.1*scale,1.6,ink,2.1*scale,8);
        const [u,v]=q[side===1?2:17];
        cyl(u-side*5*c,v-side*5*s,22,2.1*scale,1.5,ink,2.1*scale,8);
      }
    }
    if(label==='optic'&&q.length>2){
      slab(q,-30,28,graphite,2);
      const angle=rotation, k=scale;
      lens((d,r,h,c)=>{
        const glass=cyl(x+d*k*Math.sin(angle),y-d*k*Math.cos(angle),-13,r*k,h*k,c,r*k,36,.38);
        glass.rotation.set(Math.PI/2,0,angle,'ZXY');
      });
    }
  }
  return openings.filter(p=>!used.has(p.id));
}
