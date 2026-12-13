import {cleanGuide,guideFor,guidePath,simplify,suggestedGuide,referenceQuery,traceReference} from './photo-guide.mjs';
import {esc,nameOf,credit} from './studio-report.mjs';
import {tool,icon} from './layout.mjs';

// This editor works in image space. Until Save, drawing, undo and suggestions
// touch neither the accepted curves nor the project's saved reference notes.
export function editGuide(parent,source,changed,find=false){
  const {study,trait,ref}=source;
  const dialog=document.createElement('dialog');
  dialog.id='pdTraceEditor';dialog.setAttribute('aria-labelledby','teTitle');
  const initial=guideFor(trait);
  let photo=traceReference(trait)||ref,searchId=0,searchController;
  let lines=initial?.lines||[],candidate=initial,active=null,history=[],revision=0,pending=false;
  dialog.innerHTML=`<div class="te-head"><h2 id="teTitle">Trace the feature</h2>${tool('teClose','close','Cancel trace')}</div>
    <div id="teSearch" hidden>
      <p>Find a view that shows the entire feature. Your original reference and sketch stay in place.</p>
      <form id="teForm"><input type="search" id="teQuery" required maxlength="120" aria-label="Subject and feature" placeholder="Subject and feature" value="${esc(referenceQuery(ref,trait))}">
        <button id="teFind" class="wb-primary">Find views</button></form>
      <p id="teResultsStatus" role="status"></p>
      <div id="teResults"></div>
      <p class="wb-note">Wikimedia Commons · ${study.traceReview?'Gemini reviews public previews. Use &amp; trace sends the selected public photo for a suggested outline.':'Local preview checks. Choose a photo to trace it by hand.'}</p>
      <div class="te-actions"><button id="teBack">Back to trace</button><button id="teUpload">Upload a clearer photo</button>
        <input id="teFile" type="file" accept="image/jpeg,image/png,image/webp" hidden></div>
    </div>
    <div id="teDrawing">
    <p>${esc(trait.feature||trait.quality)}</p>
    <div class="te-image"><div><img draggable="false" alt="${esc(nameOf(photo))}" src="${esc(photo.image)}">
      <svg tabindex="0" aria-label="Trace on the photo. Drag or use the arrow keys and Space to add points. Enter finishes a line." viewBox="0 0 1000 1000" preserveAspectRatio="none">
        <g></g><circle cx="500" cy="500" r="10" visibility="hidden"/></svg></div></div>
    <div class="te-names">
      <label>Feature <input id="teLabel" maxlength="58" placeholder="e.g. Slender abdomen"></label>
      <label>Design principle <input id="teRule" maxlength="58" placeholder="e.g. Extend the centreline"></label>
    </div>
    <div class="te-actions"><button id="teUndo">Undo</button><button id="teClear">Clear lines</button>
      <button id="teSwitch">Find clearer photo</button><button id="teOriginal" hidden>Original photo</button>
      <button id="teSuggest">${icon('cross')}Suggest trace</button>
      <button id="teSave" class="wb-primary">Save trace</button></div>
    <p id="teStatus" role="status"></p>
    <p id="teCredit" class="wb-note"></p>
    <p class="wb-note">Drawing stays on this device. “Suggest trace” sends this photo and feature description to Gemini.</p></div>`;
  parent.append(dialog);
  const get=id=>dialog.querySelector('#te'+id);
  const showCredit=()=>{
    get('Original').hidden=photo===ref;
    get('Credit').innerHTML=photo===ref?'':'Trace photo · '+credit(photo);
  };
  showCredit();
  const svg=dialog.querySelector('.te-image svg'),layer=svg.querySelector('g'),dot=svg.querySelector('circle');
  const hint='Drag over the feature. You can name it and describe the principle in your own words.';
  const updateNames=()=>{
    get('Label').value=candidate?.label||'';
    get('Rule').value=candidate?.rule||'';
  };
  updateNames();
  function names(){
    return {label:get('Label').value,rule:get('Rule').value};
  }
  const redraw=(message='')=>{
    layer.innerHTML=[...lines,...(active?[active]:[])].map(q=>`<path d="${guidePath(q)}"/>`).join('');
    get('Clear').disabled=!lines.length;
    get('Undo').disabled=!history.length;
    get('Save').disabled=!!active||!lines.length&&(!initial||!history.length);
    get('Save').textContent=lines.length||!initial?'Save trace':'Remove trace';
    get('Suggest').disabled=pending||!!active;
    get('Status').textContent=message||(lines.length===8?'Eight lines saved in preview. Undo or clear to redraw.':hint);
  };
  function replace(next,guide=names()){
    revision++;history.push({lines,candidate:names()});
    if(history.length>50)history.shift();
    lines=next;candidate=guide;active=null;updateNames();
  }
  function point(e){
    const b=svg.getBoundingClientRect(),clip=v=>Math.max(0,Math.min(1000,Math.round(v*1000)));
    return [clip((e.clientX-b.left)/b.width),clip((e.clientY-b.top)/b.height)];
  }
  function complete(){
    if(!active)return;
    let q=active;
    for(let t=1.5;q.length>96;t*=2)q=simplify(q,t);
    const guide=cleanGuide({lines:[q]});
    if(guide)replace([...lines,guide.lines[0]]);
    active=null;redraw(guide?'Line added. Draw another or save your trace.':'Drag a little further to make a line.');
  }
  svg.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary||active||lines.length===8)return;
    dot.setAttribute('visibility','hidden');
    svg.setPointerCapture(e.pointerId);
    active=[point(e)];redraw();
  };
  svg.onpointermove=e=>{
    if(!active||!svg.hasPointerCapture(e.pointerId))return;
    const p=point(e),last=active.at(-1);
    if(Math.hypot(p[0]-last[0],p[1]-last[1])<4)return;
    if(active.length===512)active=active.filter((_,i)=>!(i%2));
    active.push(p);redraw();
  };
  svg.onpointerup=e=>{
    if(!active||!svg.hasPointerCapture(e.pointerId))return;
    active.push(point(e));complete();
  };
  svg.onpointercancel=()=>{active=null;redraw()};
  let cursor=[500,500];
  svg.onkeydown=e=>{
    const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(!d&&![' ','Enter'].includes(e.key))return;
    e.preventDefault();
    if(d)cursor=cursor.map((v,i)=>Math.max(0,Math.min(1000,v+d[i]*(e.shiftKey?2:20))));
    if(e.key===' '&&lines.length<8){active??=[];if(active.length<96)active.push(cursor);redraw('Add points with Space. Press Enter to finish.')}
    if(e.key==='Enter')complete();
    dot.setAttribute('cx',cursor[0]);dot.setAttribute('cy',cursor[1]);dot.setAttribute('visibility','visible');
  };
  get('Undo').onclick=()=>{revision++;({lines,candidate}=history.pop());active=null;updateNames();redraw()};
  get('Clear').onclick=()=>{replace([]);redraw()};
  get('Suggest').onclick=async()=>{
    const ticket=++revision;pending=true;redraw('Locating this feature in the original photograph…');
    let message;
    try{
      const result=await study.suggestTrace(photo.image,trait,names().label.trim());
      if(!dialog.open||ticket!==revision||active)return;
      const guide=suggestedGuide(result.guide,trait);
      if(guide){
        const typed=names();
        replace(guide.lines,{label:typed.label||guide.label,rule:typed.rule||guide.rule});
        message='Suggested trace. Check the alignment before saving. Undo returns to your previous lines.';
      }else message='No clear outline found. Try a closer view or trace the visible feature by hand.';
    }catch{message='The suggestion is unavailable. You can still draw directly on this photo.'}
    finally{pending=false;if(dialog.open)redraw(ticket===revision||ticket+1===revision?message:'')}
  };
  get('Save').onclick=()=>{
    const next=cleanGuide({...names(),lines});
    if(next&&photo!==ref)next.reference=photo;
    // An empty override hides a suggested outline without deleting the source.
    source.saveTrace(next||{hidden:true});dialog.close();changed();
  };
  function cancelSearch(){
    searchController?.abort();searchController=null;
    searchId++;
  }
  function switchPanel(search){
    cancelSearch();
    get('Search').hidden=!search;get('Drawing').hidden=search;
    get('Title').textContent=search?'Find a clearer view':'Trace the feature';
    dialog.scrollTop=0;
    if(search)get('Query').focus();
  }
  function switchPhoto(next){
    revision++;pending=false;active=null;history=[];
    const returning=next===ref;
    photo=next;
    candidate=returning?suggestedGuide(trait.guide,trait):names();
    lines=candidate?.lines||[];
    const img=dialog.querySelector('.te-image img');
    img.src=photo.image;img.alt=nameOf(photo);
    dot.setAttribute('visibility','hidden');
    showCredit();updateNames();switchPanel(false);redraw();
  }
  async function choosePhoto(load,details,trace){
    cancelSearch();
    const id=searchId;
    get('ResultsStatus').textContent='Loading photograph…';
    try{
      const image=await study.encodePhoto(load);
      if(!dialog.open||id!==searchId)return;
      switchPhoto({...details,image});
      if(trace)get('Suggest').click();
    }catch{
      if(id===searchId)get('ResultsStatus').textContent='Could not load this view. Try another or upload a photo.';
    }
  }
  get('Query').oninput=()=>{
    cancelSearch();
    get('Results').replaceChildren();get('ResultsStatus').textContent='';
  };
  get('Form').onsubmit=async e=>{
    e.preventDefault();
    const term=get('Query').value.trim();
    if(!term)return;
    cancelSearch();
    searchController=new AbortController();
    const ticket=searchId,current=()=>dialog.open&&ticket===searchId;
    const status=get('ResultsStatus'),root=get('Results');
    root.replaceChildren();status.textContent='Finding clear views of “'+term+'”…';
    try{
      const views=await study.findTracePhotos(term,[ref.sourceUrl,photo.sourceUrl],current,searchController.signal);
      if(!current())return;
      status.textContent=!views.picks.length?'No clear matches. Try a shorter search or upload a different angle.':
        views.reviewed?'Choose a photo where you can follow the whole outline.':'Local picks · Check that the feature is visible.';
      for(const {url,tip,...details} of views.picks){
        const card=document.createElement('div');
        card.innerHTML=`<button><img src="${esc(url)}" alt="${esc(details.name)}"><span>${esc(tip)}</span>
          <strong>${views.reviewed?'Use &amp; trace':'Use photo'} ${icon('arrow')}</strong></button>
          <div class="wb-note">${credit(details)}</div>`;
        card.querySelector('button').onclick=()=>choosePhoto(url,details,views.reviewed);
        root.append(card);
      }
    }catch{if(current())status.textContent='Search unavailable. Upload a photo or try again.'}
  };
  get('Switch').onclick=()=>{
    switchPanel(true);
    if(!get('Results').children.length&&get('Query').value.trim()&&ref.sourceUrl)get('Form').requestSubmit();
  };
  get('Original').onclick=()=>switchPhoto(ref);
  get('Back').onclick=()=>switchPanel(false);
  get('Upload').onclick=()=>get('File').click();
  get('File').onchange=async()=>{
    const file=get('File').files[0];get('File').value='';
    if(!file)return;
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)){
      get('ResultsStatus').textContent='Choose a JPEG, PNG or WebP photograph.';return;
    }
    const url=URL.createObjectURL(file);
    try{await choosePhoto(url,{name:file.name,license:'User-supplied photograph'},false)}
    finally{URL.revokeObjectURL(url)}
  };
  get('Close').onclick=()=>dialog.close();
  dialog.onclose=()=>{cancelSearch();dialog.remove()};
  redraw(initial?'Check the lines against the photograph. Clear lines to start over.':hint);
  dialog.showModal();
  if(find)get('Switch').click();
}
