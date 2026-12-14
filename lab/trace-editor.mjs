import {cleanGuide,guidePath,simplify} from './photo-guide.mjs';
import {esc} from './studio-report.mjs';
import {tool,icon} from './layout.mjs';
import {isStudy,locateStudy} from './trace-study.mjs';
import {beginActivity} from './activity.mjs';

// The editor has no access to the source collection or to the drone. Save
// only returns coordinates belonging to this one generated frame.
export function editGuide(parent,study,changed){
  if(!isStudy(study))return;
  const dialog=document.createElement('dialog');
  dialog.id='pdTraceEditor';dialog.setAttribute('aria-labelledby','teTitle');
  const initial=cleanGuide(study.guide),controller=new AbortController();
  let lines=initial?.lines||[],candidate=initial,active=null,history=[],revision=0,pending=false;
  dialog.innerHTML=`<div class="te-head"><h2 id="teTitle">Edit trace</h2>${tool('teClose','close','Cancel trace')}</div>
    <div id="teDrawing">
    <p>AI-generated study · ${esc(study.subject)} · ${esc(study.feature)}</p>
    <div class="te-actions te-modes"><button id="teMove">Move point</button><button id="teDraw">Draw line</button>
      <button id="teReset">Reset</button></div>
    <div class="te-image"><div><img draggable="false" alt="${esc(study.subject)} study" src="${esc(study.image)}">
      <svg tabindex="0" aria-label="Edit the generated study" aria-describedby="teStatus" viewBox="0 0 1000 1000" preserveAspectRatio="none">
        <g></g><circle cx="500" cy="500" r="10" visibility="hidden"/></svg></div></div>
    <div class="te-names">
      <label>Feature <input id="teLabel" maxlength="58" placeholder="e.g. Slender abdomen"></label>
      <label>Design principle <input id="teRule" maxlength="58" placeholder="e.g. Extend the centreline"></label>
    </div>
    <div class="te-actions"><button id="teUndo">Undo</button><button id="teClear">Clear lines</button>
      <button id="teSuggest">${icon('cross')}Suggest trace</button>
      <button id="teSave" class="wb-primary">Save trace</button></div>
    <p id="teStatus" role="status"></p>
    <p class="wb-note">Draw on the generated study. Suggest trace sends this view to Gemini again.</p></div>`;
  parent.append(dialog);
  const get=id=>dialog.querySelector('#te'+id);
  const svg=dialog.querySelector('.te-image svg'),layer=svg.querySelector('g'),dot=svg.querySelector('circle');
  let move=!!initial,selected=null,drag=null;
  const hint='Drag to draw. With a keyboard, use the arrows, Space to add points and Enter to finish.';
  function showPoint(p){
    dot.setAttribute('visibility',p?'visible':'hidden');
    if(p){dot.setAttribute('cx',p[0]);dot.setAttribute('cy',p[1])}
  }
  function nearest(p){
    const b=svg.getBoundingClientRect();
    let best=22,result=null;
    lines.forEach((q,i)=>q.forEach(([x,y],j)=>{
      const d=Math.hypot((x-p[0])*b.width,(y-p[1])*b.height)/1000;
      if(d<best){best=d;result=[i,j]}
    }));
    return result;
  }
  function moved(p){
    const [i,j]=selected;
    return lines.map((q,k)=>i===k?q.map((v,l)=>l===j?p:v):q);
  }
  function commitPoint(p){
    const [i,j]=selected;
    if(lines[i][j].some((v,k)=>v!==p[k]))replace(moved(p));
    selected=[i,j];
    showPoint(p);
  }
  const updateNames=()=>{
    get('Label').value=candidate?.label||'';
    get('Rule').value=candidate?.rule||'';
  };
  updateNames();
  function names(){
    return {label:get('Label').value,rule:get('Rule').value};
  }
  const redraw=(message='')=>{
    const preview=drag?moved(drag):lines;
    layer.innerHTML=[...preview,...(active?[active]:[])].map(q=>`<path d="${guidePath(q)}"/>`).join('');
    if(!lines.length)move=false;
    get('Move').disabled=!lines.length||!!active;
    get('Move').setAttribute('aria-pressed',String(move));
    get('Draw').setAttribute('aria-pressed',String(!move));
    get('Reset').disabled=!history.length&&!active;
    svg.style.cursor=move?'grab':'crosshair';
    get('Clear').disabled=!lines.length;
    get('Undo').disabled=!history.length;
    get('Save').disabled=!!drag||!!active||!lines.length&&(!initial||!history.length);
    get('Save').textContent=lines.length||!initial?'Save trace':'Remove trace';
    get('Suggest').disabled=pending||!!active||!!drag;
    get('Status').textContent=message||(move?'Drag a point on the line. Use Space to select the next point and arrow keys to adjust it.':lines.length===8?'Eight lines saved in preview. Undo or clear to redraw.':hint);
  };
  function replace(next,guide=names()){
    selected=drag=null;showPoint(null);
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
    if(e.button!==0||!e.isPrimary||active||drag)return;
    if(move){
      selected=nearest(point(e));
      if(!selected){showPoint(null);redraw('Select a point closer to the line.');return}
      drag=lines[selected[0]][selected[1]];showPoint(drag);
    }else{
      if(lines.length===8)return;
      showPoint(null);active=[point(e)];
    }
    svg.setPointerCapture(e.pointerId);redraw();
  };
  svg.onpointermove=e=>{
    if(move){
      if(drag&&svg.hasPointerCapture(e.pointerId)){
        drag=point(e);showPoint(drag);redraw();
      }else if(!drag){
        const hit=nearest(point(e));
        showPoint(hit?lines[hit[0]][hit[1]]:null);
      }
      return;
    }
    if(!active||!svg.hasPointerCapture(e.pointerId))return;
    const p=point(e),last=active.at(-1);
    if(Math.hypot(p[0]-last[0],p[1]-last[1])<4)return;
    if(active.length===512)active=active.filter((_,i)=>!(i%2));
    active.push(p);redraw();
  };
  svg.onpointerup=e=>{
    if(drag&&svg.hasPointerCapture(e.pointerId)){
      const p=drag;drag=null;commitPoint(p);redraw();return;
    }
    if(!active||!svg.hasPointerCapture(e.pointerId))return;
    active.push(point(e));complete();
  };
  svg.onpointercancel=()=>{active=drag=null;showPoint(null);redraw()};
  let cursor=[500,500];
  svg.onkeydown=e=>{
    const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(!d&&![' ','Enter'].includes(e.key))return;
    e.preventDefault();
    if(drag)return;
    if(move){
      let [i,j]=selected||[0,0];
      if(!d&&selected){
        const dir=e.shiftKey?-1:1;
        j+=dir;
        if(j<0||j>=lines[i].length){
          i=(i+dir+lines.length)%lines.length;j=dir<0?lines[i].length-1:0;
        }
      }
      selected=[i,j];
      const p=lines[i][j];
      if(d)commitPoint(p.map((v,k)=>Math.max(0,Math.min(1000,v+d[k]*(e.shiftKey?10:2)))));
      else showPoint(p);
      redraw('Line '+(i+1)+', point '+(j+1)+' of '+lines[i].length+'. Use arrows to move, Space to select.');
      return;
    }
    if(d)cursor=cursor.map((v,i)=>Math.max(0,Math.min(1000,v+d[i]*(e.shiftKey?2:20))));
    if(e.key===' '&&lines.length<8){active??=[];if(active.length<96)active.push(cursor);redraw('Add points with Space. Press Enter to finish.')}
    if(e.key==='Enter')complete();
    showPoint(cursor);
  };
  function mode(value){
    move=value;selected=drag=null;showPoint(null);redraw();svg.focus({preventScroll:true});
  }
  get('Move').onclick=()=>mode(true);
  get('Draw').onclick=()=>mode(false);
  get('Reset').onclick=()=>{replace(initial?.lines||[],initial);mode(!!initial)};
  get('Undo').onclick=()=>{revision++;({lines,candidate}=history.pop());active=null;updateNames();mode(!!lines.length)};
  get('Clear').onclick=()=>{replace([]);redraw()};
  get('Suggest').onclick=async()=>{
    const ticket=++revision;pending=true;redraw('Checking the study for a visible edge…');
    const finish=beginActivity(get('Suggest'),get('Status'));
    let message;
    try{
      const guide=await locateStudy(study,controller.signal);
      if(!dialog.open||ticket!==revision||active||drag)return;
      if(guide){
        const typed=names();
        replace(guide.lines,{label:typed.label||guide.label,rule:typed.rule||guide.rule});
        move=true;
        message='Suggested trace. Check the alignment before saving. Undo returns to your previous lines.';
      }else message='No clear outline found. Try a closer view or trace the visible feature by hand.';
    }catch{message='The suggestion is unavailable. You can still draw on this study.'}
    finally{finish();pending=false;if(dialog.open)redraw(ticket===revision||ticket+1===revision?message:'')}
  };
  get('Save').onclick=()=>{
    const next=cleanGuide({...names(),lines});
    dialog.close();changed(next);
  };
  get('Close').onclick=()=>dialog.close();
  dialog.onclose=()=>{controller.abort();dialog.remove()};
  redraw();
  dialog.showModal();
}
