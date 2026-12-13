import {cleanGuide,guideFor,guidePath,simplify} from './photo-guide.mjs';
import {esc,nameOf} from './studio-report.mjs';
import {tool,icon} from './layout.mjs';

// This editor works in image space. Until Save, drawing, undo and suggestions
// touch neither the accepted curves nor the project's saved reference notes.
export function editGuide(parent,source,changed){
  const {study,trait,ref}=source;
  const dialog=document.createElement('dialog');
  dialog.id='pdTraceEditor';dialog.setAttribute('aria-labelledby','teTitle');
  const initial=guideFor(trait);
  let lines=initial?.lines||[],candidate=initial,active=null,history=[],revision=0,pending=false;
  dialog.innerHTML=`<div class="te-head"><h2 id="teTitle">Trace the feature</h2>${tool('teClose','close','Cancel trace')}</div>
    <p>${esc(trait.feature||trait.quality)}</p>
    <div class="te-image"><div><img draggable="false" alt="${esc(nameOf(ref))}" src="${esc(ref.image)}">
      <svg tabindex="0" aria-label="Trace on the photo. Drag or use the arrow keys and Space to add points. Enter finishes a line." viewBox="0 0 1000 1000" preserveAspectRatio="none">
        <g></g><circle cx="500" cy="500" r="10" visibility="hidden"/></svg></div></div>
    <div class="te-names">
      <label>Feature <input id="teLabel" maxlength="58" placeholder="e.g. Slender abdomen"></label>
      <label>Design principle <input id="teRule" maxlength="58" placeholder="e.g. Extend the centreline"></label>
    </div>
    <div class="te-actions"><button id="teUndo">Undo</button><button id="teClear">Clear lines</button>
      <button id="teSuggest">${icon('cross')}Suggest trace</button>
      <button id="teSave" class="wb-primary">Save trace</button></div>
    <p id="teStatus" role="status"></p>
    <p class="wb-note">Drawing stays on this device. Only “Suggest trace” sends this photo and feature description to the external analysis service.</p>`;
  parent.append(dialog);
  const get=id=>dialog.querySelector('#te'+id);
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
      const result=await study.suggestTrace(ref.image,trait,names().label.trim());
      if(!dialog.open||ticket!==revision||active)return;
      const guide=cleanGuide(result.guide);
      if(guide){
        const typed=names();
        replace(guide.lines,{label:typed.label||guide.label,rule:typed.rule||guide.rule});
        message='Suggested trace. Check the alignment before saving. Undo returns to your previous lines.';
      }else message='No clear location found. Drag along the feature to trace it yourself.';
    }catch{message='The suggestion is unavailable. You can still draw directly on this photo.'}
    finally{pending=false;if(dialog.open)redraw(ticket===revision||ticket+1===revision?message:'')}
  };
  get('Save').onclick=()=>{
    const next=cleanGuide({...names(),lines});
    // An empty override hides a suggested outline without deleting the source.
    source.saveTrace(next||{hidden:true});dialog.close();changed();
  };
  get('Close').onclick=()=>dialog.close();
  dialog.onclose=()=>dialog.remove();
  redraw(initial?'Check the lines against the photograph. Clear lines to start over.':hint);
  dialog.showModal();
}
