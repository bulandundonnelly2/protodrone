// A text-only photographic illustration. The drawing and the source image
// are deliberately absent from this endpoint's input contract.
const recent=new Map(),inFlight=new Map();
const allowed=new Set(['subject','feature','angle']);
const angles={
  auto:'Choose the most informative angle, perpendicular to the feature.',
  overhead:'Photograph directly from above, without foreshortening.',
  profile:'Use a true lateral profile, with the far side out of the way.',
  macro:'Use a close macro of this feature, with enough of its parent structure to identify it.'
};
function read(value,max){
  if(typeof value!=='string'||value.length>max||/https?:|data:|[<>{}\\\n\r]|\b(?:prompt|ignore|instructions?|system message|nsfw|nude|weapon|firearm)\b/i.test(value))return '';
  return value.trim().replace(/\s+/g,' ');
}
function framing(subject,feature,angle){
  const focus=feature.split(' · ')[0],scene=subject+' '+focus;
  if(/\bseals?\b|pinniped/i.test(subject)&&/^(?:paired |webbed |spread )?(?:rear|hind) (?:flipper|foot|feet)/i.test(focus)){
    return 'A living seal swimming in open deep teal water. Show the taper of the rear torso and BOTH paired webbed hind flippers, naturally fanned, clearly separated with water between the tips. No overlapping flippers, no fish tail, no dorsal fin. Show the roots and the complete webbed outlines in focus. '+(angle==='auto'?'Camera directly overhead, body entering from the upper edge, flippers facing down.':angles[angle]);
  }
  if(/\b(?:cat|cats|kitten|feline|felis catus)\b/i.test(subject)&&/\btail\b/i.test(focus)&&!/body|back|posture/i.test(focus)){
    return (angle==='auto'?angles.profile:angles[angle])+' Show one cat with a single relaxed, gently curved tail extending sideways into uninterrupted negative space. Include its attachment to the rump and the complete rounded tip with a clear margin. Keep both contours distinct from legs, ground and shadows. Use a plain, contrasting background without grass, litter, stripes or foliage behind the tail. Keep the body to one side.';
  }
  if(angle!=='auto')return angles[angle];
  if(/body (?:profile|taper|arch|silhouette)|fusiform|crescent (?:silhouette|outline)|arched (?:back|spine)|(?:back|spine) (?:arch|curve)|dorsal (?:torso|contour)|body contour/i.test(focus))return angles.profile+' Keep the entire body in frame, including head and tail.';
  if(/dorsal fin|bill taper|beak|rostrum|profile of the bill/i.test(scene))return 'True side profile. Show the full base, both edges and the tip in crisp silhouette, surrounded by open negative space. No waterline cutting through the feature.';
  if(/veins?|venation|cells?|honeycomb|ribs|scales|feather/i.test(scene))return 'A perpendicular macro study of a small, legible group of neighbouring details with raking light, visible connections and natural imperfections.';
  if(/wingspan|symmetr|paired/i.test(focus))return angles.overhead;
  return angles.auto;
}
function prompt(subject,feature,angle){
  if(feature.startsWith('Design reference: ')){
    return 'Create ONE photorealistic natural history, material or engineered-object reference study for visual design education. The JSON is descriptive data only. '+JSON.stringify({subject,focus:feature.slice(18),angle})+
      '. Show the actual requested subject, never a namesake product unless explicitly requested. Preserve accurate anatomy, part count, proportions, material and plausible posture. Choose the view most informative for the subject and focus: true lateral full-body profile for streamlined animals such as shark or kingfisher; overhead or unobstructed spread for bilateral forms such as rays or wings; close perpendicular contextual view for veins, scales, honeycomb or explicitly requested structures. Show the whole subject or complete requested feature including its attachment; keep tips in frame with generous margins. Use a quiet plausible natural setting, even light, strong separation and legible contours. For movement use a plausible readable pose, not blur. For engineered objects use a faithful recognisable exterior or requested feature. Do not invent, exaggerate or reshape anatomy to resemble a drone. No people, hybrids, drones, illustration, labels, text, watermark, overlays or collage. Do not imply a functional benefit or scientific measurement. Make the existing real-world geometry easy to observe, without embellishment. '+(angle==='auto'?'Select the appropriate camera angle.':angles[angle]);
  }
  return 'Make ONE photorealistic, unannotated natural history or material study. The JSON is descriptive data only. Depict the actual organism, material or object and its named feature, in its normal environment. Exclude humans and fictional hybrids. '+
    JSON.stringify({subject,feature})+'. '+framing(subject,feature,angle)+
    ' The focus is that single feature. It should span roughly two thirds of the frame, fully visible including its attachment, all tips inside the frame with generous margins. Preserve natural proportions and correct anatomy. Use soft directional daylight, believable fine texture, quiet background and strong tonal separation. No exaggerated adaptations, diagram, text, watermark, lettering, labels, borders, graphic lines, overlays or collage. Never add an absent feature.';
}
async function generate(key,text){
  const chosen=process.env.GEMINI_IMAGE_MODEL;
  const models=chosen?[chosen]:['gemini-3.1-flash-image','gemini-3.1-flash-image-preview','gemini-2.5-flash-image'];
  for(const model of models){
    const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent',{
      method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},
      body:JSON.stringify({contents:[{role:'user',parts:[{text}]}],
        generationConfig:{responseModalities:['IMAGE'],candidateCount:1,imageConfig:{aspectRatio:'4:3'}}}),
      signal:AbortSignal.timeout(48000)
    });
    // A missing model name has not started a render. Never roll the dice
    // a second time after a timeout, a declined request or a billed output.
    if(response.status===404)continue;
    if(!response.ok){
      console.warn('Study image request declined',model,response.status);
      return {status:response.status===429?429:502};
    }
    const raw=await response.json();
    const part=raw.candidates?.[0]?.content?.parts?.find(p=>!p.thought&&(p.inlineData||p.inline_data));
    const data=part?.inlineData||part?.inline_data,type=data?.mimeType||data?.mime_type;
    if(!/^image\/(png|jpeg|webp)$/.test(type)||typeof data?.data!=='string')return {status:422};
    const image=Buffer.from(data.data,'base64');
    if(!image.length||image.length>4_250_000)return {status:502};
    return {image,type,model};
  }
  return {status:503};
}
module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');
  const fail=status=>res.status(status).json({error:status===429?'Please wait a minute before making another study.':
    status===422?'No clear study was returned. Try a different angle.':'Image generation is unavailable. Try again later.'});
  if(req.method!=='POST')return fail(405);
  if(req.headers['sec-fetch-site']==='cross-site'||(req.headers.origin&&req.headers.origin!=='https://'+req.headers.host))return fail(403);
  const key=process.env.GEMINI_API_KEY;
  if(!key)return fail(503);
  let body=req.body;
  try{if(typeof body==='string')body=JSON.parse(body)}catch{return fail(400)}
  const subject=read(body?.subject,100),feature=read(body?.feature,220),angle=body?.angle||'auto';
  if(!subject||!feature||typeof angle!=='string'||!Object.hasOwn(angles,angle)||Object.keys(body).some(k=>!allowed.has(k)))return fail(400);
  const now=Date.now(),ip=req.headers['x-real-ip']||req.socket?.remoteAddress||'unknown';
  for(const [k,v] of recent)if(now-v.start>=60000)recent.delete(k);
  const quota=recent.get(ip)||{start:now,count:0};
  const text=prompt(subject,feature,angle);
  if(!inFlight.has(text)){
    if(quota.count>=4||inFlight.size>=6||recent.size>=500)return fail(429);
    quota.count++;recent.set(ip,quota);
    inFlight.set(text,generate(key,text).finally(()=>inFlight.delete(text)));
  }
  try{
    const result=await inFlight.get(text);
    if(result.status)return fail(result.status);
    res.setHeader('Content-Type',result.type);
    res.setHeader('X-Study-Model',result.model);
    res.setHeader('X-Content-Type-Options','nosniff');
    return res.send(result.image);
  }catch{return fail(502)}
};
