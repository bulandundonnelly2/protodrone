// Score the thumbnails that actually loaded. These are contrast and sharpness
// checks, not a claim that a particular feature is present.
export function previewStats(rgba,size=64){
  const lum=new Float32Array(size*size),hist=new Uint32Array(256);
  for(let i=0;i<lum.length;i++){
    const p=i*4;
    lum[i]=Math.round(.299*rgba[p]+.587*rgba[p+1]+.114*rgba[p+2]);
    hist[lum[i]]++;
  }
  function percentile(q){
    let n=lum.length*q;
    for(let i=0;i<256;i++)if((n-=hist[i])<=0)return i;
    return 255;
  }
  const range=percentile(.96)-percentile(.04);
  let edges=0,centre=0;
  for(let y=1;y<size-1;y++)for(let x=1;x<size-1;x++){
    const i=y*size+x;
    if(Math.hypot(lum[i-1]-lum[i+1],lum[i-size]-lum[i+size])<Math.max(20,range*.22))continue;
    edges++;
    if(x>size*.14&&x<size*.86&&y>size*.14&&y<size*.86)centre++;
  }
  const density=edges/lum.length;
  return {lum,usable:range>=18&&density>=.012,
    score:Math.min(range/45,3)+Math.min(density*24,3)+centre/(edges||1)*3-Math.max(0,density-.45)*10};
}
export function distinctViews(candidates){
  const chosen=[];
  for(const entry of [...candidates].sort((a,b)=>b.rank-a.rank)){
    if(!entry.stats.usable)continue;
    const pixels=entry.stats.lum;
    const duplicate=chosen.some(other=>{
      const previous=other.stats.lum;
      let distance=0;
      for(let i=0;i<pixels.length;i++)distance+=Math.abs(pixels[i]-previous[i]);
      return distance/pixels.length<8;
    });
    if(!duplicate)chosen.push(entry);
  }
  return chosen;
}

// The unqualified Commons term "seal" also retrieves official emblems.
// Keep explicit searches (including a particular species or object) intact.
export function photoTerms(query,specific){
  if(/^seals?$/i.test(query))return ['harbour seal','grey seal'];
  if(/^sharks?$/i.test(query))return ['shark fish underwater','shark fish side profile'];
  return specific?[query,specific]:[query];
}

async function sample(item,signal){
  if(signal?.aborted)return null;
  const im=new Image();
  im.crossOrigin='anonymous';im.src=item.i.thumburl||item.i.url;
  const stop=()=>im.removeAttribute('src');
  signal?.addEventListener('abort',stop,{once:true});
  let timer;
  try{
    await Promise.race([im.decode(),new Promise((_,fail)=>{timer=setTimeout(fail,4500)})]);
    if(signal?.aborted)return null;
    if(Math.max(im.naturalWidth,im.naturalHeight)<220)return null;
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=64;
    const ctx=canvas.getContext('2d');
    ctx.drawImage(im,0,0,64,64);
    const stats=previewStats(ctx.getImageData(0,0,64,64).data);
    return {im,item,stats,rank:item.score+stats.score};
  }catch{stop();return null}
  finally{clearTimeout(timer);signal?.removeEventListener('abort',stop)}
}

export async function bestPhotos(items,{query,focus,objective,review,isCurrent,analyse,signal,onLocal}){
  const tiles=distinctViews((await Promise.all(items.filter(item=>subjectMatches(item,query)).slice(0,12).map(item=>sample(item,signal)))).filter(Boolean));
  if(!isCurrent()||!tiles.length)return {picks:[],reviewed:false};
  // Use conservative title matching only if visual review fails; never override an explicit rejection.
  const fallback=()=>tiles.filter(({item})=>strongTitleMatch(item,query)).slice(0,2).map(({item})=>item);
  onLocal?.();
  if(!isCurrent())return;
  const sheet=document.createElement('canvas');sheet.width=1120;sheet.height=840;
  const ctx=sheet.getContext('2d');ctx.fillStyle='#161d1b';ctx.fillRect(0,0,sheet.width,sheet.height);
  tiles.forEach(({im},j)=>{
    const x=j%4*280,y=Math.floor(j/4)*280,k=Math.min(276/im.naturalWidth,248/im.naturalHeight);
    ctx.drawImage(im,x+140-im.naturalWidth*k/2,y+125-im.naturalHeight*k/2,im.naturalWidth*k,im.naturalHeight*k);
    ctx.font='bold 20px sans-serif';ctx.fillStyle='white';ctx.fillText(String(j+1),x+127,y+272);
  });
  try{
    const data=await analyse({mode:'curate',topic:query,objective,lens:focus,
      titles:tiles.map(v=>v.item.name.slice(0,140)),image:sheet.toDataURL('image/jpeg',.88)},signal);
    if(!isCurrent())return;
    // An explicit empty review means the visible evidence was insufficient.
    // A service failure may offer clearly labelled metadata-matched photographs.
    const picks=[],seen=new Set();
    for(const {id,tip} of data.picks||[]){
      if(!Number.isInteger(id)||!tiles[id-1]||seen.has(id)||!tip?.trim())continue;
      seen.add(id);picks.push({...tiles[id-1].item,tip});
      if(picks.length===2)break;
    }
    return {picks,reviewed:true};
  }catch{if(isCurrent())return {picks:fallback(),reviewed:false,unavailable:true}}
}
// "Dolphin dorsal fin" must match the subject, not just "dorsal fin".
// Keep feature-only searches and technical names (e.g. named trains) valid.
export function subjectMatches(item,query){
  const words=s=>s.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
  const detail=/^(?:the|in|of|on|and|a|an|view|front|side|top|down|photo|photograph|close|up|macro|detail|profile|silhouette|contour|dorsal|ventral|fin|flipper|wing|vein|venation|structure|pattern|edge|leading|trailing|notch|tail|feather|scales?|skin|beak|texture|flight|flying|surface|lateral|upper|lower|full|length|curved|outline|shape|tip|spine|body|swept|vertical|horizontal)s?$/;
  const terms=words(query);
  const title=String(item.name||'');
  // Disambiguate natural subjects without blocking explicitly requested artifacts.
  const vehicle=/\b(?:byd|pickup|pick-up|truck|suv|automobile|car|vehicle|motorcycle|dealership)\b/i;
  if(terms.some(t=>/^sharks?$/.test(t))&&!vehicle.test(query)&&vehicle.test(title))return false;
  if(terms.some(t=>/^seals?$/.test(t))&&!/\b(?:wax|stamp|emblem|official|logo|mechanical|rubber|oil)\b/i.test(query)&&/\b(?:wax|stamp|emblem|official|logo|coat of arms|mechanical|rubber|oil seal)\b/i.test(title))return false;
  if(!terms.some(t=>detail.test(t))||/shinkansen|bullet train|新幹線/i.test(query))return true;
  const subjects=terms.filter(t=>!detail.test(t)&&t.length>1);
  if(!subjects.length)return true;
  const name=words(item.name);
  const matches=terms=>subjects.some(s=>terms.some(w=>s===w||s+'s'===w||s===w+'s'));
  if(matches(name))return true;
  // Do not let a different named subject through just because it shares the
  // requested anatomy. Allow descriptions for non-descriptive file names.
  if(name.some(t=>detail.test(t)&&terms.includes(t)))return false;
  return matches(words(String(item.i.extmetadata?.ImageDescription?.value||'').slice(0,1200)));
}

// This is not image recognition: use exact subject words and exclude obvious mismatches.
export function strongTitleMatch(item,query){
 if(!subjectMatches(item,query))return false;
 const title=String(item.name||'').toLowerCase();
 if(/\b(?:logo|poster|stamp|postcard|diagram|drawing|illustration|statue|toy|model|screenshot|painting|icon|vector|mascot|merchandise|tattoo|costume|advertisement|brand)\b/i.test(title))return false;
 const tokens=s=>s.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
 const detail=/^(?:the|of|in|on|and|a|an|view|side|top|front|profile|photo|photograph|macro|close|up|detail|silhouette|flight|flying|swimming|hovering|soaring)$/;
 const subject=tokens(query).filter(w=>w.length>1&&!detail.test(w));
 if(!subject.length)return false;
 const name=tokens(title);
 return subject.every(w=>name.some(n=>n===w||n===w+'s'||n+'s'===w));
}
