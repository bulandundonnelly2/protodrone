import {cleanGuide,suggestedGuide} from './photo-guide.mjs';

const kind='gemini-study';
const clean=(s,max)=>typeof s==='string'?s.replace(/\s+/g,' ').trim().slice(0,max):'';
const angles=['auto','overhead','profile','macro'];
const labels={owl:'Comb on the leading edge of a primary wing feather',dragonfly:'Wing veins and cross-veins',
  honeycomb:'Shared walls of adjacent hexagonal cells',kingfisher:'Full tapered profile of the bill'};

// Keep the generator independent of the proposed design. Do not substitute
// a file name, a project title or an analysis of the engineering proposal.
export function studySpec(ctx,n){
  const t=ctx.trait;
  const manual=t?.quality==='Photo contour'||t?.quality==='Studio sketch';
  const subject=clean(n.key?n.name:ctx.ref?.english||ctx.ref?.scientific,100);
  const detail=manual?'':clean(t?.feature,220);
  const label=clean(labels[n.key]||t?.traceLabel||t?.guide?.label||(t?.kind==='Visual character'&&!manual?t.quality:''),80);
  let feature=clean([label,detail&&(!label||!detail.toLowerCase().includes(label.toLowerCase()))?detail:''].filter(Boolean).join(' · '),220);
  // An arched back or body taper can mention the feet in passing. Only a
  // trait about the feet themselves should change the framing to show them.
  const focus=label||detail;
  if(/\bseals?\b|pinniped/i.test(subject)&&/flipper|hind (?:foot|feet)/i.test(focus)&&
    !/fore[ -]?flipper|front flipper|pectoral/i.test(feature)&&!/body|spine|head|posture/i.test(focus)){
    feature='Paired hind flippers · outer edges of both naturally spread webbed feet, from base to tips';
  }
  const key=n.key?'lab/'+n.key:JSON.stringify([t?.referenceId,t?.key,subject,feature]);
  return {key,subject,feature,angle:'auto'};
}
export function isStudy(v){
  return v?.kind===kind&&typeof v.model==='string'&&/^gemini-[a-z0-9.-]{1,90}$/i.test(v.model)&&
    typeof v.image==='string'&&v.image.length<=1800000&&/^data:image\/jpeg;base64,[a-zA-Z\d+/=]+$/.test(v.image)&&
    typeof v.subject==='string'&&!!v.subject&&v.subject.length<=100&&
    typeof v.feature==='string'&&!!v.feature&&v.feature.length<=220&&
    angles.includes(v.angle)&&Number.isFinite(v.aspect)&&v.aspect>=.4&&v.aspect<=2.5;
}
export function readStudies(list){
  if(!Array.isArray(list))return [];
  return list.slice(-24).filter(v=>isStudy(v)&&typeof v.key==='string'&&v.key.length<=2000)
    .map(({key,subject,feature,angle,model,image,aspect,guide,edited})=>
      ({kind,key,subject,feature,angle,model,image,aspect,guide:cleanGuide(guide),edited:edited===true}));
}
export function storeStudy(book,study){
  if(!isStudy(study))return;
  book.studies=[...(book.studies||[]).filter(v=>v.key!==study.key),study].slice(-24);
}
export async function generateStudy(spec,signal){
  const {subject,feature,angle}=spec;
  const res=await fetch('/api/study',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({subject,feature,angle}),signal,cache:'no-store'});
  if(!res.ok){
    const message=({400:'Use a short subject and a visible feature.',429:'Study limit reached. Please try again in a minute.',
      422:'No clear image was returned. Choose another angle.',503:'The image model is unavailable. Please try again later.'})[res.status];
    throw Error(message||'Gemini could not create this view. Please try again.');
  }
  const model=res.headers.get('x-study-model'),blob=await res.blob();
  if(!/^image\/(jpeg|webp|png)$/.test(blob.type)||blob.size>4250000)throw Error('This image could not be read.');
  const im=new Image(),url=URL.createObjectURL(blob);
  try{
    im.src=url;await im.decode();
    const k=Math.min(1,1200/Math.max(im.naturalWidth,im.naturalHeight));
    const canvas=document.createElement('canvas');
    canvas.width=Math.round(im.naturalWidth*k);canvas.height=Math.round(im.naturalHeight*k);
    if(Math.min(canvas.width,canvas.height)<360)throw Error('This view is too small. Try another angle.');
    canvas.getContext('2d').drawImage(im,0,0,canvas.width,canvas.height);
    const study={...spec,kind,image:canvas.toDataURL('image/jpeg',.91),model,aspect:canvas.width/canvas.height,guide:null,edited:false};
    if(!isStudy(study))throw Error('The generated view could not be verified.');
    return study;
  }finally{URL.revokeObjectURL(url)}
}
export async function locateStudy(study,signal){
  if(!isStudy(study))throw Error('Generate a study first.');
  const res=await fetch('/api/analyse',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({mode:'trace',source:kind,topic:[study.subject,study.feature].join(' · ').slice(0,220),image:study.image}),
    signal,cache:'no-store'});
  if(!res.ok)throw Error('The trace is unavailable. Retry or draw on the study.');
  const guide=suggestedGuide((await res.json()).guide,study);
  if(!guide||!guide.lines.some(line=>line.length>=4))return null;
  // Gently register the suggested stroke to a nearby contrast boundary in
  // the generated pixels. Do not fit to a drone shape or invent a new line.
  const img=new Image();img.src=study.image;await img.decode();
  const canvas=document.createElement('canvas');
  canvas.width=640;canvas.height=Math.round(640/study.aspect);
  const ctx=canvas.getContext('2d');
  ctx.drawImage(img,0,0,canvas.width,canvas.height);
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
  const lines=guide.lines.map(line=>snapLine(line,pixels)).filter(Boolean);
  return suggestedGuide({...guide,lines},study);
}

// Sample along each normal on both sides of the estimate. A displacement
// penalty keeps nearby texture from displacing a well-supported boundary.
export function snapLine(line,{width:w,height:h,data}){
  const pos=([x,y])=>[x*w/1000,y*h/1000];
  const pix=(x,y)=>4*(Math.max(0,Math.min(h-1,Math.round(y)))*w+Math.max(0,Math.min(w-1,Math.round(x))));
  const points=[];
  for(let i=1;i<line.length;i++){
    const [x,y]=pos(line[i-1]),[u,v]=pos(line[i]);
    const count=Math.min(8,Math.max(1,Math.round(Math.hypot(x-u,y-v)/10)));
    for(let j=0;j<count;j++)points.push([x+(u-x)*j/count,y+(v-y)*j/count]);
  }
  points.push(pos(line.at(-1)));
  const q=points.length>96?Array.from({length:96},(_,i)=>points[Math.round(i*(points.length-1)/95)]):points;
  let supported=0;
  const offsets=q.map(([x,y],i)=>{
    const [a,b]=q[Math.max(i-1,0)],[u,v]=q[Math.min(i+1,q.length-1)];
    const len=Math.hypot(a-u,b-v)||1,nx=(b-v)/len,ny=(u-a)/len;
    let best=0,score=0;
    for(let d=-11;d<=11;d++){
      let gradient=0;
      for(const t of [-2,0,2]){
        const l=pix(x+(d-2)*nx+t*ny,y+(d-2)*ny-t*nx);
        const r=pix(x+(d+2)*nx+t*ny,y+(d+2)*ny-t*nx);
        for(let k=0;k<3;k++)gradient+=Math.abs(data[l+k]-data[r+k]);
      }
      const value=gradient/9-1.6*Math.abs(d);
      if(value>score){score=value;best=d}
    }
    if(score>10)supported++;
    return score>10?[nx*best,ny*best]:[0,0];
  });
  if(supported<q.length*.35)return null;
  return q.map((p,i)=>p.map((v,k)=>{
    const avg=(offsets[Math.max(0,i-1)][k]+offsets[i][k]*2+offsets[Math.min(i+1,q.length-1)][k])/4;
    return Math.min(1000,Math.max(0,Math.round((v+avg)*1000/(k?h:w))));
  }));
}
