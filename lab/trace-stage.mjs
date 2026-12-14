import {icon} from './layout.mjs';
import {setWorking} from './activity.mjs';
import {esc,credit,planView} from './studio-report.mjs';
import {editGuide} from './trace-editor.mjs';
import {studySpec,requestStudy,locateStudy,storeStudy,isStudy,reusePrimaryStudy} from './trace-study.mjs';
import {alignContour,placeContour,studyArt} from './trace-geometry.mjs';
import {sideProfile,profileDiagram,traceReference} from './photo-guide.mjs';

import {tracePlayback} from './trace-playback.mjs';
const steps=['Observe','Trace','Abstract','Apply'];
function evidence(source,n){
  const original=source.ref,alternate=traceReference(source.trait);
  const item=(image,label,caption)=>image?`<figure><img loading="lazy" src="${esc(image)}" alt="${esc(label)}"><figcaption>${caption}</figcaption></figure>`:'';
  return `<details id="wbSources"><summary>${icon('papers')} Reference images &amp; research</summary>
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
      <div id="wbImage" data-step="0"></div>
      <div id="wbComparison" hidden></div>
      <div id="wbWait" role="status"></div>
    </div>
    <div class="wb-copy"><div id="wbSourceHint" class="wb-guide-hint"></div><h2 id="wbHeading"></h2><p id="wbLine" aria-live="polite"></p>
      <div class="wb-source-actions">
        <button id="wbBack" hidden>Back to Studio</button>
        <button id="wbKeep" hidden>Keep previous view</button>
        <button id="wbCompare" hidden aria-pressed="false">Compare outlines</button><button id="wbGeometry" hidden aria-pressed="true">Geometry guides: on</button>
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
        <small>Only these fields go into image generation. Your current trace stays saved until a new one is ready.</small>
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
export function traceStage(root,source,n,book,onPhase,inspect,fitPhoto,back){
  root.innerHTML=markup(source,n);
  const $=key=>root.querySelector('#wb'+key),image=$('Image'),form=$('Brief'),play=$('Play');
  const buttons=[...root.querySelectorAll('.wb-steps button[data-step]')];
  const spec=studySpec(source,n);
  let saved=book.studies?.find(s=>s.key===spec.key&&isStudy(s));
  let current=saved,attempt=spec,pending,player,disposed=false,started,showGeometry=true;
  const sources=$('Sources'),comparison=$('Comparison'),compare=$('Compare');
  const active=()=>!disposed&&!pending&&!!player;
  const text=(hint,title,line)=>{
    $('SourceHint').textContent=hint;
    $('Heading').textContent=title;
    $('Line').textContent=line;
  };
  function mark(event,extra={}){
    // Local QA only. No photographs, coordinates or prompts leave the page.
    const detail={event,feature:(current||attempt).feature.split(' · ')[0],
      revision:current?.revision||0,ms:Math.round(performance.now()-started),...extra};
    root.dispatchEvent(new CustomEvent('protodrone:trace',{bubbles:true,detail}));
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
  function controls(step=0,label='Play'){
    play.disabled=!active()||sources.open||!form.hidden;
    play.textContent=label;
    buttons.forEach((b,i)=>{
      b.disabled=!active()||sources.open||!form.hidden;
      b.setAttribute('aria-pressed',String(i===step));
    });
    $('Geometry').hidden=!!pending||!current?.guide;
    $('Draw').hidden=!!pending||!current||current.issue==='unsuitable';
    $('Draw').innerHTML=icon('pen')+(current?.guide?'Edit trace':'Draw trace');
    $('Change').hidden=!!pending;
    $('Keep').hidden=!!pending||!saved||current===saved;
    $('Retry').hidden=!!pending||!!player||current?.issue==='unsuitable'||(!current&&!attempt.feature);
    $('Retry').textContent=current?'Retry trace':'Try again';
  }
  function setComparison(show=false){
    compare.setAttribute('aria-pressed',String(show));
    compare.textContent=show?'Show study outline':'Compare outlines';
    comparison.hidden=!show;
    image.hidden=show;
    if(!show)fitPhoto();
  }
  function reset(){
    player?.dispose();player=null;
    compare.hidden=true;setComparison(false);comparison.replaceChildren();
    onPhase(0);
    image.dataset.step='0';
    $('Line').classList.remove('ts-error');
    $('Back').hidden=true;
    $('Retry').hidden=true;
    brief(false);
  }
  function loading(message){
    $('Wait').hidden=!message;
    $('Wait').textContent=message;
    $('Wait').classList.toggle('ts-busy',!!pending);
    image.setAttribute('aria-busy',String(!!pending));
  }
  function observe(){
    const item=current||attempt,feature=item.feature.split(' · ')[0];
    $('Phase').textContent=feature||'Feature study';
    text(current?.edited?'AI study · Edited trace':current?.reused?'Original AI inspiration · same image':'AI-generated study',item.subject||'Choose a feature',
      current?.guide?'Look for the highlighted feature.':'');
  }
  function enter(step,links=false){
    setComparison(false);compare.hidden=true;
    const {guide,subject}=current;
    if(step<3)onPhase(step===2?1:0);
    if(step===0){
      observe();
      $('Line').textContent='Look closely at the '+(guide.label||current.feature.split(' · ')[0]).toLowerCase()+'.';
    }
    if(step===1){
      $('Phase').textContent=guide.label||current.feature.split(' · ')[0];
      text(current.edited?'Edited trace':'Study outline',subject,
        (guide.lines.length===1?'Follow the highlighted edge.':'Follow the separate edges of the feature.')+' Dashed guides show illustrative image-plane geometry, not measured anatomy.');
    }
    if(step===2){
      const rule=[guide.rule,source.trait?.traceRule,n.rule].find(r=>r&&r.length<58);
      $('Phase').textContent='Design principle';
      text('Outline from AI study',rule?rule[0].toUpperCase()+rule.slice(1):'Follow the contour',n.transfer);
    }
    if(step===3){
      $('Phase').textContent='Design translation';
      if(links){
        text('Sketch curves',n.part||guide.label,'Follow the linked curves in your sketch.');
        return onPhase(2,true);
      }
      onPhase(2);
      mark('model-reveal');
    }
  }
  function apply(view,ids,base){
    if(disposed||!current?.guide)return;
    setComparison(false);comparison.replaceChildren();compare.hidden=true;
    const title=n.part||current.guide.label;
    if(!ids.size){
      text(base?'Comparison A':'No editable link',title,base?'Feature absent in A. Return to B to see the added detail.':
        'No sketch curve is linked to this feature yet. Choose Reference & links in Original photos & research.');
      return;
    }
    const fit=alignContour(current,view,ids);
    const profile=fit?.profile||(!fit&&sideProfile(view,ids));
    if(fit||profile){
      comparison.innerHTML=profile?profileDiagram(profile,false):planView(view,new Set([fit.id]),{detail:true});
      if(fit)placeContour(comparison.querySelector('svg'),fit);
      compare.hidden=false;
    }
    if(fit){
      text('Shape comparison · Path '+fit.id,title,'Compare outlines to see the dashed study edge against your solid green curve.');
    }else{
      text(ids.size+' linked '+(ids.size===1?'curve':'curves'),title,
        n.custom?'The curves share a design idea with a different outline. '+n.transfer:n.transfer);
    }
  }
  function attachGuide(auto){
    // Keep the painted image in place while attaching its vectors.
    image.querySelector('.pd-guide')?.remove();
    const tmp=document.createElement('template');
    tmp.innerHTML=studyArt(current);
    image.querySelector('.wb-plate').append(tmp.content.querySelector('.pd-guide'));
    image.classList.toggle('ts-hide-geometry',!showGeometry);
    player=tracePlayback(image,current,enter,controls,mark);
    player.start(auto&&!sources.open);
  }
  function issue(message){
    $('Line').classList.add('ts-error');
    $('Line').textContent=message;
    $('Back').hidden=false;
    controls();
  }
  const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  async function prepare(next,mode='generate'){
    if(disposed||pending)return;
    started=performance.now();attempt=next;
    const controller=pending=new AbortController(),{signal}=controller;
    const live=()=>!disposed&&controller===pending&&!signal.aborted;
    reset();
    const fresh=mode==='generate'||mode==='reuse',cached=mode==='cached';
    current=fresh?null:next;
    image.replaceChildren();
    const name=next.subject,feature=next.feature.split(' · ')[0];
    const side=/\b(cat|kitten|feline)\b/i.test(name)&&/tail/i.test(feature)&&['auto','profile'].includes(next.angle);
    const message=side?'Creating a side view of the cat’s tail…':'Creating one view of the '+feature.toLowerCase()+'…';
    observe();loading(mode==='reuse'?'Opening the original inspiration…':fresh?message:'Opening your study…');controls();
    $('SourceHint').textContent=fresh?'Preparing AI study':'AI-generated study';
    $('Line').textContent='Reference images and research are available below.';
    const deadline=setTimeout(()=>controller.abort(),85000);
    const slow=setTimeout(()=>{
      if(!live())return;
      $('Line').textContent=current?'Still checking the outline…':'Still preparing your study…';
      $('Back').hidden=false;
    },8000);
    let error='',painted=false;
    try{
      const reused=mode==='reuse'?await reusePrimaryStudy(source.ref,next):null;
      const candidate=reused||(fresh?await requestStudy(book,next,signal):next);
      if(!live())return;
      current=fresh?{...candidate,revision:(saved?.revision||0)+1}:candidate;
      image.innerHTML=studyArt({...current,guide:null});
      const img=image.querySelector('img');
      img.alt='AI-generated study of '+current.subject+' · '+current.feature;
      await img.decode();
      if(!live())return;
      fitPhoto();loading('');observe();
      setWorking(!cached,$('Line'));
      $('Line').textContent=cached?'Look closely at the visible feature.':'Finding the visible edge…';
      await paint();
      if(!live())return;
      painted=true;mark('image-visible');
      if(!cached){
        // Stash a first image so an interrupted analysis can resume without another render.
        if(!saved){storeStudy(book,current);saved=current}
        const guide=await locateStudy(current,signal);
        if(!live())return;
        if(guide){
          const {issue:previousIssue,...study}=current;
          current={...study,guide,edited:false};
          storeStudy(book,current);saved=current;mark('guide-ready');
        }else{
          current={...current,issue:'uncertain'};
        }
      }
    }catch(e){
      if(disposed)return;
      if(!painted){current=null;image.replaceChildren()}
      if(current)current={...current,issue:e.issue==='unsuitable'?'unsuitable':'uncertain'};
      error=e.message;
    }finally{
      clearTimeout(deadline);clearTimeout(slow);
      if(!disposed&&controller===pending){
        pending=null;
        setWorking(false,$('Line'));
        if(signal.aborted)error='The study timed out. Please try again.';
        if(!painted){current=null;image.replaceChildren()}
        loading(current?'':'Study unavailable');
        $('Back').hidden=true;
        observe();
        if(current?.guide&&!error)attachGuide(true);
        else{
          if(current?.issue==='unsuitable')error='The requested feature is missing or obscured. Choose another view.';
          if(current&&saved?.image===current.image&&!saved.guide){
            storeStudy(book,current);saved=current;
          }
          mark(current?'guide-rejected':'image-failed',{reason:signal.aborted?'timeout':current?.issue||'unavailable'});
          issue(error||'No reliable outline found. Retry on this image, draw the edge or change the view.');
        }
      }
    }
  }
  function stop(){player?.pause()}
  play.onclick=()=>player?.toggle();
  buttons.forEach((button,i)=>button.onclick=()=>player?.jump(i));
  $('Change').onclick=()=>{stop();brief(form.hidden);controlsFromState()};
  $('Retry').onclick=()=>current?prepare(current,'trace'):prepare(attempt);
  $('Keep').onclick=()=>prepare(saved,'cached');
  $('Back').onclick=back;
  compare.onclick=()=>setComparison(comparison.hidden);
  $('Geometry').onclick=()=>{showGeometry=!showGeometry;image.classList.toggle('ts-hide-geometry',!showGeometry);$('Geometry').setAttribute('aria-pressed',String(showGeometry));$('Geometry').textContent='Geometry guides: '+(showGeometry?'on':'off')};
  function controlsFromState(){
    const selected=buttons.findIndex(b=>b.getAttribute('aria-pressed')==='true');
    controls(Math.max(0,selected),play.textContent);
  }
  sources.ontoggle=()=>{
    if(disposed)return;
    if(sources.open){stop();sources.scrollIntoView({block:'nearest'})}
    controlsFromState();
  };
  $('Links').onclick=inspect;
  $('Draw').onclick=()=>{
    stop();
    const original=current;
    editGuide(root.closest('dialog'),current,guide=>{
      if(disposed||original!==current)return;
      reset();
      current={...current,guide,edited:true,revision:current.revision||1};
      delete current.issue;
      storeStudy(book,current);saved=current;
      if(guide){attachGuide(false);player.jump(1)}
      else{
        image.querySelector('.pd-guide')?.remove();
        image.querySelector('img').style.opacity='1';
        observe();issue('Trace removed. Draw again or retry on this image.');
      }
    });
  };
  form.onsubmit=e=>{
    e.preventDefault();
    const {subject,feature,angle}=form.elements;
    if(!subject.value.trim()||!feature.value.trim())return;
    prepare({key:spec.key,subject:subject.value.trim(),feature:feature.value.trim(),angle:angle.value});
  };
  if(current)prepare(current,current.guide||current.issue||current.edited?'cached':'trace');
  else if(spec.subject&&spec.feature)prepare(spec,'reuse');
  else{observe();loading('Name the subject and feature');brief(true);controls()}
  return {stop,apply,dispose(){disposed=true;player?.dispose();pending?.abort()}};
}
