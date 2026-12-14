import {registerGuide} from './trace-contour.mjs';
export {snapLine} from './trace-contour.mjs';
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
// Reuse only explicitly AI-labelled, embedded primary references; never a real photo or upload.
export async function reusePrimaryStudy(ref,spec){
  if(!ref||!/^AI-generated reference \(Gemini\)$/i.test(ref.license||'')||
    typeof ref.image!=='string'||!/^data:image\/jpeg;base64,[a-zA-Z\d+/=]+$/.test(ref.image)||
    ref.image.length>1800000||!spec.subject||!spec.feature)return null;
  try{
    const img=new Image();img.src=ref.image;await img.decode();
    const study={...spec,kind,model:'gemini-reference',image:ref.image,aspect:img.naturalWidth/img.naturalHeight,guide:null,edited:false,reused:true};
    return isStudy(study)?study:null;
  }catch{return null}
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
    .map(({key,subject,feature,angle,model,image,aspect,guide,edited,revision,issue,reused})=>
      ({kind,key,subject,feature,angle,model,image,aspect,guide:cleanGuide(guide),edited:edited===true,
        ...(reused===true?{reused:true}:{}),
        ...(Number.isSafeInteger(revision)&&revision>0?{revision}:{}),
        ...(['unsuitable','uncertain'].includes(issue)?{issue}:{})}));
}
export function storeStudy(book,study){
  if(!isStudy(study))return;
  book.studies=[...(book.studies||[]).filter(v=>v.key!==study.key),study].slice(-24);
}
// One subscriber per open Trace stage. Multiple consumers of the same
// committed view share its pending render, never across different projects.
const inFlight=new WeakMap();
export function requestStudy(book,spec,signal){
  if(signal.aborted)return Promise.reject(signal.reason);
  const id=JSON.stringify([spec.key,spec.subject,spec.feature,spec.angle]);
  let entry=inFlight.get(book);
  if(entry&&entry.id!==id){entry.controller.abort();entry=null}
  if(!entry||entry.controller.signal.aborted){
    const controller=new AbortController();
    entry={id,controller,users:0};
    inFlight.set(book,entry);
    entry.promise=generateStudy(spec,controller.signal).then(study=>{
      controller.signal.throwIfAborted();
      return study;
    }).finally(()=>{
      if(inFlight.get(book)===entry)inFlight.delete(book);
    });
  }
  entry.users++;
  return new Promise((resolve,reject)=>{
    const leave=()=>{
      reject(signal.reason);
      if(!--entry.users)entry.controller.abort();
    };
    signal.addEventListener('abort',leave,{once:true});
    entry.promise.then(resolve,reject).finally(()=>signal.removeEventListener('abort',leave));
  });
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
  if(!res.ok){
    const messages={429:'Trace service is busy. Retry in a minute or draw on this image.',400:'This image could not be submitted for tracing. Change view or draw manually.'};
    throw Error(messages[res.status]||'Automatic tracing is temporarily unavailable. Retry on this image or draw manually.');
  }
  const result=await res.json();
  if(result.reason==='unsuitable'){
    const error=Error('This view does not clearly show the requested feature. Choose a different angle.');
    error.issue='unsuitable';
    throw error;
  }
  const guide=suggestedGuide(result.guide,study);
  if(!guide||!guide.lines.some(line=>line.length>=4))return null;
  const img=new Image();img.src=study.image;await img.decode();
  signal?.throwIfAborted();
  const canvas=document.createElement('canvas');
  canvas.width=Math.round(768*Math.min(1,study.aspect));
  canvas.height=Math.round(canvas.width/study.aspect);
  const ctx=canvas.getContext('2d');
  ctx.drawImage(img,0,0,canvas.width,canvas.height);
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
  return suggestedGuide(registerGuide(guide,study,pixels),study);
}
