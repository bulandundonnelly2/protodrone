import {icon} from './layout.mjs';
import {esc,credit,planView} from './studio-report.mjs';
import {editGuide} from './trace-editor.mjs';
import {studySpec,generateStudy,locateStudy,storeStudy,isStudy} from './trace-study.mjs';
import {alignContour,liftContour,placeContour,studyArt} from './trace-geometry.mjs';
import {sideProfile,profileDiagram,traceReference} from './photo-guide.mjs';

const motion=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches;
const steps=['Observe','Abstract','Apply'];
function evidence(source,n){
  const original=source.ref,alternate=traceReference(source.trait);
  const item=(image,label,caption)=>image?`<figure><img loading="lazy" src="${esc(image)}" alt="${esc(label)}"><figcaption>${caption}</figcaption></figure>`:'';
  return `<details id="wbSources"><summary>${icon('papers')} Original photos &amp; research</summary>
    ${item(original?.image||n.photo,n.name,original?credit(original):n.credit)}
    ${alternate?item(alternate.image,alternate.name,credit(alternate)):''}
    <p>${esc(n.observation)}</p>
    ${n.evidence&&n.evidence!==n.observation?'<p>'+esc(n.evidence)+'</p>':''}
    <p>${esc(n.limit)}</p>
    <button id="wbLinks">${source.study?'Reference &amp; links':'Research &amp; evidence'} ${icon('link')}</button>
    </details>`;
}
function markup(source,n){
  return `<div class="wb-story wb-own-story ts-story">
    <div class="ts-top"><span class="wb-eyebrow">${icon('cross')} <span id="wbPhase"></span></span>
      <span class="ts-badge">Gemini · AI study</span></div>
    <div class="ts-frame">
      <div id="wbImage"></div>
      <div id="wbWait" role="status"></div>
    </div>
    <div class="wb-copy"><div id="wbSourceHint" class="wb-guide-hint"></div><h2 id="wbHeading"></h2><p id="wbLine"></p>
      <div class="wb-source-actions">
        <button id="wbDraw" hidden></button><button id="wbRetry" hidden></button>
        <button id="wbChange" aria-expanded="false" aria-controls="wbBrief">Change view</button>
      </div>
      <form id="wbBrief" hidden>
        <label>Subject<input name="subject" required maxlength="100" placeholder="Grey seal"></label>
        <label>Visible feature<input name="feature" required maxlength="220" placeholder="Paired hind flippers"></label>
        <label>Camera angle<select name="angle">
          <option value="auto">Best angle</option><option value="overhead">Overhead</option>
          <option value="profile">Side profile</option><option value="macro">Close-up</option>
        </select></label>
        <small>Gemini receives only these fields. A new study replaces this feature’s image and lines.</small>
        <button class="wb-primary">Generate study ${icon('arrow')}</button>
      </form>
      ${evidence(source,n)}
    </div>
    </div>
    <div class="wb-timeline">
      <div class="wb-steps" role="group" aria-label="Biological translation">
      ${steps.map((s,i)=>`<button data-step="${i}"><small>0${i+1}</small>${s}</button>`).join('')}</div>
      <button id="wbPlay">Play ${icon('arrow')}</button>
    </div>`;
}

// Every step operates on a single generated frame. The evidence drawer
// never supplies a fallback image or any coordinates to this component.
export function traceStage(root,source,n,book,onPhase,inspect,fitPhoto){
  root.innerHTML=markup(source,n);
  const $=key=>root.querySelector('#wb'+key),image=$('Image'),form=$('Brief'),play=$('Play');
  const buttons=[...root.querySelectorAll('[data-step]')];
  const spec=studySpec(source,n);
  let current=book.studies?.find(s=>s.key===spec.key&&isStudy(s));
  let phase=0,timer=null,pending=null,disposed=false,error='',attempt=spec;
  function stop(){
    clearInterval(timer);timer=null;
    play.innerHTML='Play '+icon('arrow');
  }
  function brief(open){
    form.hidden=!open;
    $('Change').textContent=open?'Cancel':'Change view';
    $('Change').setAttribute('aria-expanded',String(open));
    if(!open)return;
    const values=current||attempt;
    for(const name of ['subject','feature','angle'])form.elements[name].value=values[name];
    form.elements.subject.readOnly=!!spec.subject;
    form.elements[!spec.subject?'subject':!spec.feature?'feature':'angle'].focus({preventScroll:true});
    form.scrollIntoView({block:'nearest'});
  }
  function controls(){
    const ready=!!current?.guide&&!pending;
    play.disabled=!ready;
    buttons.forEach((b,i)=>{
      b.disabled=!!pending||!current||i>0&&!ready;
      b.setAttribute('aria-pressed',String(i===phase));
    });
    $('Draw').hidden=!current||!!pending||phase!==0;
    $('Draw').innerHTML=icon('pen')+(current?.guide?'Edit trace':'Draw trace');
    $('Change').hidden=!!pending||phase!==0;
    $('Retry').hidden=!!pending||phase!==0||!error;
    $('Retry').textContent=current&&attempt===current?'Retry trace':'Try again';
  }
  function showFrame(){
    image.innerHTML=current?studyArt(current):'';
    if(current){
      image.querySelector('img').alt='AI-generated study of '+current.subject+' · '+current.feature;
      fitPhoto();
    }
  }
  function observe(){
    image.dataset.step='0';
    const subject=current?.subject||attempt.subject;
    $('Phase').textContent=current?.guide?.label||((current||attempt).feature.split(' · ')[0])||'Feature study';
    $('Heading').textContent=subject||'Choose a feature';
    $('SourceHint').textContent=pending?'Creating AI study':!current?'AI study':current.edited?'AI-generated · edited trace':'AI-generated study';
    $('Line').textContent=error||(!current?'Describe the subject and the detail you want to see.':
      current.guide?'Follow the highlighted edge. Play to compare it with your editable design.':'Draw a line on this study or choose another view.');
    $('Line').classList.toggle('ts-error',!!error);
    controls();
  }
  function go(i){
    if(disposed||pending||!current||i>0&&!current.guide)return;
    brief(false);$('Sources').open=false;
    if(i===0||phase===2&&i===1)showFrame();
    phase=i;image.dataset.step=String(i);
    $('Line').classList.remove('ts-error');
    if(!i)observe();
    if(i===1){
      $('Phase').textContent='Design principle';
      const rule=[current.guide.rule,source.trait?.traceRule,n.rule].find(r=>r&&(current.edited&&r===current.guide.rule||r.length<58));
      $('Heading').textContent=rule?rule[0].toUpperCase()+rule.slice(1):'Follow the contour';
      $('SourceHint').textContent='Outline from AI study';
      $('Line').textContent=n.transfer;
      liftContour(image,current,motion());
    }
    if(i===2)$('Phase').textContent='Design translation';
    controls();onPhase(i);
  }
  function apply(view,ids,base,reveal){
    if(disposed||phase!==2||!current?.guide)return;
    const eligible=new Set(view.paths.filter(p=>ids.has(p.id)&&p.formIntent?.type!=='construction'&&p.lab?.kind!=='sweep').map(p=>p.id));
    const fit=alignContour(current,view,eligible);
    const profile=fit?.profile||sideProfile(view,eligible);
    const target=fit?new Set([fit.id]):eligible;
    const diagram=profile?profileDiagram(profile,reveal):eligible.size?
      planView(view,target,{reveal,detail:!n.custom&&!fit}):'';
    image.innerHTML=diagram||'<div class="wb-no-photo">'+(base?'Feature absent in A':'No linked geometry')+'</div>';
    const svg=image.querySelector('svg');
    $('Heading').textContent=n.part||current.guide.label;
    if(fit&&svg){
      placeContour(svg,fit,current,reveal&&motion());
      $('SourceHint').textContent='Shape comparison · '+(profile?'Side profile':'Plan view')+' · Path '+fit.id;
      $('Line').textContent='The dashed outline comes from the AI study. The solid green curve is your design. The gap shows where the shapes differ.';
      return target;
    }
    if(!eligible.size){
      $('SourceHint').textContent=base?'Comparison A':'No editable link';
      $('Line').textContent=base?'Return to B to see the added detail.':'Use Reference & links under Original photos & research to choose a curve that represents this feature.';
    }else{
      $('SourceHint').textContent=profile?'Side profile · solid model':eligible.size+' linked · plan view';
      if(n.custom)$('SourceHint').textContent+=' · Different outlines';
      $('Line').textContent=n.custom?'The linked curves share the idea, with a different outline. '+n.transfer:n.transfer;
    }
  }
  function loading(message){
    $('Wait').hidden=!message;
    $('Wait').classList.toggle('ts-small',!!current);
    $('Wait').textContent=message;
    $('Wait').classList.toggle('ts-busy',!!pending);
    image.setAttribute('aria-busy',String(!!pending));
  }
  async function create(next,onlyTrace=false){
    if(disposed||pending)return;
    stop();brief(false);phase=0;error='';attempt=next;
    const controller=pending=new AbortController(),{signal}=controller;
    const deadline=setTimeout(()=>controller.abort(),85000);
    observe();loading(onlyTrace?'Finding the visible edge…':'Composing one realistic view…');
    $('Line').textContent='Gemini uses the subject, feature and camera angle. Your original photos and sketch stay in the project.';
    try{
      if(!onlyTrace){
        const result=await generateStudy(next,signal);
        if(disposed||signal.aborted)return;
        current=result;attempt=current;showFrame();
        loading('Checking the feature and locating its edges…');
      }
      const guide=await locateStudy(current,signal);
      if(disposed||signal.aborted)return;
      if(guide){
        current.guide=guide;current.edited=false;
      }else error='No clear outline was found. Check the study, choose another angle or draw the edge yourself.';
    }catch(e){
      if(disposed)return;
      error=signal.aborted?'The study timed out. Please try again.':e.message;
    }finally{
      clearTimeout(deadline);
      if(!disposed){
        if(signal.aborted)error='The study timed out. Please try again.';
        pending=null;
        if(current)storeStudy(book,current);
        loading(current?'':'Study unavailable');
        showFrame();observe();
      }
    }
  }
  function startPlayback(){
    if(!current?.guide||pending)return;
    go(0);play.textContent='Stop';
    timer=setInterval(()=>{go(phase+1);if(phase===2)stop()},3400);
  }
  play.onclick=()=>timer?stop():startPlayback();
  buttons.forEach((b,i)=>b.onclick=()=>{stop();go(i)});
  $('Change').onclick=()=>{stop();brief(form.hidden)};
  $('Retry').onclick=()=>create(attempt,attempt===current);
  $('Sources').ontoggle=()=>{if($('Sources').open){stop();$('Sources').scrollIntoView({block:'nearest'})}};
  $('Links').onclick=inspect;
  $('Draw').onclick=()=>{
    stop();
    editGuide(root.closest('dialog'),current,guide=>{
      if(disposed)return;
      current.guide=guide;current.edited=true;error='';
      storeStudy(book,current);go(0);
    });
  };
  form.onsubmit=e=>{
    e.preventDefault();
    const {subject,feature,angle}=form.elements;
    if(!subject.value.trim()||!feature.value.trim())return;
    create({key:spec.key,subject:subject.value.trim(),feature:feature.value.trim(),angle:angle.value});
  };
  if(current){showFrame();loading('');observe()}
  else if(spec.subject&&spec.feature)create(spec);
  else{observe();loading('Name the subject and feature');brief(true)}
  return {stop,apply,dispose(){disposed=true;stop();pending?.abort()}};
}
