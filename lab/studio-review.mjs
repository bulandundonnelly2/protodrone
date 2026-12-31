import {hasSurfaceEvidence,surfaceKind,surfaceCategory} from './surface-study.mjs';
import {hasParts} from './component-detail.mjs';
import {icon,tool} from './layout.mjs';
import {comparison,pathIds,reindex} from './comparison.mjs';
import {nameOf,esc,credit,planView,engineering,description,testFor,exportReport} from './studio-report.mjs';
import {studies} from './studies.mjs';
import {guidePoint,featureTitle,traceReference} from './photo-guide.mjs';

const $=id=>document.getElementById('pd'+id);
const press=(button,on)=>button.setAttribute('aria-pressed',String(on));
// A different card activates its links; a repeated click toggles only the overlay.
export const traitHighlightOnClick=(sameTrait,highlighted)=>sameTrait?!highlighted:true;
const section=(classes,html)=>{
  const e=document.createElement('section');e.className=classes;e.innerHTML=html;return e;
};
const countPaths=n=>n+' path'+(n===1?'':'s');
const safeMark=m=>m&&[m.x,m.y].every(v=>Number.isFinite(v)&&v>=0&&v<=1);
function knownStudy(t){
  const s=studies[String(t.referenceId||'').replace(/^lab-/,'')];
  return s?.part===t.quality?s:null;
}
function sourcePoint(trait){
  if(safeMark(trait.markedObservation))return trait.markedObservation;
  const a=knownStudy(trait)?.anchor;
  return a?{x:a[0],y:a[1]}:traceReference(trait)?null:guidePoint(trait);
}

export function unlinkedReference(candidates,refs){
 const source=candidates.find(t=>refs.get(t.referenceId)?.image);
 return source?{referenceId:source.referenceId,quality:'Baseline only',feature:'No reference geometry applied',translation:'This design has no visible parts linked to this reference. A frame-only sketch, a manual override or later edits can leave it unlinked. Preview a supported change or return to the Studio.'}:
  {quality:'Studio design',feature:'Studio design',translation:'Inspect the accepted design in the plan or 3D view.'};
}
// Prefer the geometry that survived generation over the earlier AI hypothesis.
export function modelledTrait(t,paths){
 const hull=paths.find(p=>p.skeleton);
 const row=hull?.designRationale?.find(r=>!r.secondary&&r.key===t.key);
 if(!row?.chain||!paths.some(p=>p.inspirationKeys?.includes(t.key)))return t;
 const [, , ,component,change]=row.chain;
 if(!component||!change)return t;
 const landing=component==='Landing gear',joint=landing&&hull.partDesign?.landing==='hinge';
 const title=joint?'Jointed landing legs':component;
 const translation=joint?'Thick upper links taper to four knee pivots. Slender lower struts angle back to the feet. Only the deployed shape is modelled.':change+'.';
 return {...t,modelComponent:component,modelTitle:title,translation};
}

// IndexedDB keeps the source photograph with the trait across project changes.
export async function vaultStore(entry){
 const db=await new Promise((resolve,reject)=>{
  const req=indexedDB.open('protodrone-traits',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('traits',{keyPath:'id'});
  req.onerror=()=>reject(req.error);req.onsuccess=()=>resolve(req.result);
 });
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction('traits',entry?'readwrite':'readonly'),store=tx.objectStore('traits');
  if(entry)store.put(entry);
  const read=store.getAll();
  tx.oncomplete=()=>resolve(read.result);tx.onabort=()=>reject(tx.error);
 })}finally{db.close()}
}
function vaultUI(library,study){
 const head=library.querySelector('.pd-libhead');
 const make=(tag,txt,cls)=>{const el=document.createElement(tag);el.className=cls||'';el.textContent=txt;return el};
 const btn=(txt,title,fn)=>{const b=make('button',txt);b.type='button';b.title=title;b.setAttribute('aria-label',title);b.onclick=fn;return b};
 const status=make('div','','vtStatus');status.setAttribute('role','status');
 const open=btn('Trait vault','Open trait vault',show);
 const undo=btn('Undo','Undo last trait change',()=>edit(null,'undo'));undo.hidden=!study.traitVault.undo;
 const dialog=make('dialog','','vtDialog');dialog.setAttribute('aria-label','Trait vault');
 const close=btn('Close','Close trait vault',()=>dialog.close());
 const intro=make('p','Saved in this browser’s Adaptation bank. Choose a trait to add to the current design.');
 const list=make('div','','vtList'),message=make('p','');message.setAttribute('role','status');
 dialog.append(close,make('h2','Trait vault'),intro,list,message);library.append(dialog);
 head.insertBefore(open,head.lastElementChild);head.insertBefore(undo,head.lastElementChild);head.after(status);
 const css=make('style',`
 #pdLab .pd-own-library .pd-libhead{flex-wrap:wrap;gap:6px 12px}
 #pdLab .vtCard{position:relative;flex:1 0 clamp(210px,18vw,360px);max-width:440px;display:flex;scroll-snap-align:start}
 #pdLab .vtCard .pd-trait{flex:1 1 auto;width:100%;padding:38px 12px 9px;min-height:99px}
 #pdLab .vtActions{position:absolute;right:7px;top:6px;display:flex;gap:5px}
 #pdLab .vtActions button{display:grid;place-items:center;padding:0;background:#081413e8;border:1px solid #ffffff65;border-radius:7px;width:29px;height:29px;font:600 19px system-ui;color:white}
 #pdLab .vtActions button:first-child,#pdLab .vtOpen,#pdLab .vtUndo{color:var(--green)}
 #pdLab .vtActions button:hover{border-color:var(--green);background:#234437}
 #pdLab .vtOpen,#pdLab .vtUndo,#pdLab .vtDialog button{border:1px solid #48645a;border-radius:7px;padding:6px 10px;font-size:13px}
 #pdLab .vtStatus{font-size:12px;color:var(--green);overflow-wrap:anywhere}
 #pdLab .vtStatus:empty,#pdLab .vtUndo[hidden]{display:none}
 #pdLab .vtDialog{margin:auto;padding:22px;color:#e4f1eb;background:#101e1b;border:1px solid #415c51;border-radius:14px;width:min(520px,92vw);max-height:80dvh;overflow:auto}
 #pdLab .vtDialog::backdrop{background:#0009}
 #pdLab .vtDialog>button{float:right}
 #pdLab .vtDialog p{font-size:14px;margin:12px 0;color:#b8ccc0}
 #pdLab .vtRow{display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid #395047}
 #pdLab .vtRow img{width:60px;height:56px;object-fit:cover;border-radius:6px}
 #pdLab .vtRow span{flex:1;font-size:14px;overflow-wrap:anywhere}
 #pdLab .vtRow small{display:block;margin-top:4px;color:#a0b6ac}
 #pdLab .vtRow button{color:var(--green)}
 #pdLab .vtDialog p:last-child{position:sticky;bottom:0;background:#101e1b;color:#c6f184}
 `);library.append(css);open.className='vtOpen';undo.className='vtUndo';
 let busy=false,entries=[];
 const title=t=>t.modelTitle||t.quality||t.feature;
 const current=t=>study.traitVault.item(t.key,title(t));
 function render(){
  open.textContent='Trait vault'+(entries.length?' · '+entries.length:'');
  list.replaceChildren();
  if(!entries.length)list.append(make('p','Use + on a design trait to save it here.'));
  for(const entry of entries){
   const row=make('div','','vtRow'),label=make('span',entry.label);
   if(entry.ref?.image){const img=make('img','');img.alt='';img.src=entry.ref.image;row.append(img)}
   label.append(make('small',[entry.q.source,entry.q.feature||entry.q.description].filter(Boolean).join(' · ')));
   const here=study.traits.some(t=>current(t)?.id===entry.id);
   const add=btn(here?'In design':'+ Add','Add '+entry.label+' to this design',()=>edit(entry,'add'));add.disabled=here;
   row.append(label,add);list.append(row);
  }
  for(const b of library.querySelectorAll('[data-vault-save]')){
   const saved=entries.some(e=>e.id===b.dataset.vaultSave);b.textContent=saved?'✓':'+';
   b.title=saved?'Saved in trait vault':'Save to Adaptation bank';
  }
 }
 async function read(){try{entries=await vaultStore();render()}catch{message.textContent='Browser storage is unavailable. Enable site storage to use the vault.'}}
 function show(){message.textContent='';dialog.showModal();read()}
 async function edit(entry,action){
  if(busy)return;busy=true;
  const out=dialog.open?message:status;out.textContent='Checking design…';
  try{await study.traitVault.edit(entry,action)}
  catch(e){out.textContent=e.message||'Cannot apply this trait.'}
  finally{busy=false}
 }
 status.textContent=study.traitVault.notice||'';read();
 return (card,t)=>{
  const wrap=make('div','','vtCard'),controls=make('div','','vtActions');
  const entry=current(t);
  const plus=btn('+','Save '+title(t)+' to Adaptation bank',async()=>{
   if(!entry)return;
   try{entries=await vaultStore(entry);window.dispatchEvent(new CustomEvent('traits-saved',{detail:entries}));render();status.textContent='Saved '+title(t)+' to the Adaptation bank in this browser.'}
   catch{status.textContent='Unable to save. Check available browser storage.'}
  });
  if(entry)plus.dataset.vaultSave=entry.id;else plus.disabled=true;
  controls.append(plus,btn('−','Remove '+title(t)+' from this design',()=>edit(t.key,'remove')));
  wrap.append(card,controls);return wrap;
 };
}

export function studioReview(study,{studio,redraw,fill}){
  const source=section('pd-source pd-own-source',`
    <img id="pdOwnPhoto" alt="">
    <div class="pd-sourceTop"><span class="pd-kicker">${icon('cross')}Studio reference</span>
      <button id="pdOwnFull" title="Inspect reference and mark a feature"><span>Mark feature</span>${icon('expand')}</button></div>
    <button id="pdOwnPoint" class="pd-own-dot" aria-label="Inspect the marked feature" hidden><i></i><span></span></button>
    <div class="pd-bio">
      <div class="pd-taxon"><h1 id="pdOwnName"></h1><i id="pdOwnLatin"></i></div>
      <p id="pdOwnFeature"></p>
      <button id="pdConnect">${icon('papers')}Reference & links ${icon('link')}</button>
    </div>`);
  const build=section('pd-build pd-own-build',`
    <div class="pd-titleline"><h2 id="pdOwnTitle"></h2>
      <button id="pdOwnReview">${icon('graph')}Engineering review ${icon('link')}</button></div>
    <p id="pdOwnProposal"></p>
    <div class="pd-controls">
      <div class="pd-param" id="pdOwnControl">
        <label for="pdInfluence"><span id="pdInfluenceLabel"></span><output id="pdPercent" for="pdInfluence"></output></label>
        <input type="range" id="pdInfluence" min="0" max="100" step="1" value="100">
      </div>
      <button id="pdRecoverReference" hidden>Preview bamboo arms</button>
      <button id="pdReturn" class="pd-primary">Return to studio ${icon('arrow')}</button>
    </div>
    <div id="pdOwnMessage" role="status"></div>`);
  const library=section('pd-library pd-own-library',`
    <div class="pd-libhead">
      <h2>Design traits</h2>
      <div id="pdBrowse" hidden>
        ${tool('pdPrevTrait','arrow','Previous trait')}${tool('pdNextTrait','arrow','Next trait')}
      </div>
      <button id="pdTint" aria-pressed="true">${icon('cross')} Highlight links</button>
      <button id="pdExamples">Explore nature ${icon('arrow')}</button>
    </div>
    <div class="pd-traits" role="group" aria-label="Reference features"></div>`);
  const kicker=document.querySelector('.pd-viewbar .pd-kicker').lastChild;
  const defaultKicker=kicker.textContent;
  let components=study.showParts;
  const partsButton=document.createElement('button');
  partsButton.id='pdParts';partsButton.title='Switch between the editable components and the underlying form';
  partsButton.innerHTML=icon('box')+'Components';
  partsButton.hidden=true;
  partsButton.onclick=()=>{components=!components;study.setParts(components);redraw()};
  $('Hint').before(partsButton);
  const comparisonModel=comparison(study.original,study.metadata.accepted);
  const dialog=$('Reader'),page=$('Page'),download=$('Download'),defaultDownload=download.onclick;
  let trait,ref,pending,percent=100,tint=true,assumedWidth=null,activeView;
  const cache=new Map();
  function version(value){
    if(!cache.has(value)){
      const paths=comparisonModel.at(value);
      const result=study.build(paths,reindex(study.recipe,study.original,paths));
      const solidIds=new Set(result.group?.children.filter(m=>!m.userData.fitting).flatMap(m=>m.userData.sourceIds||[])||[]);
      cache.set(value,{...result,paths,solidIds,percent:value});
    }
    return cache.get(value);
  }
  const accepted=version(100);
  const gallery=library.querySelector('.pd-traits');
  // The review describes the accepted design, not the AI's candidate list.
  const candidates=study.traits.map(t=>modelledTrait(t,accepted.paths));
  const neutral=unlinkedReference(candidates,study.refs);
  function wedgeLinked(t){
    return accepted.paths.some(p=>p.spatial?.profile==='wedge'&&p.inspirationKeys?.includes(t.key));
  }
  // A linked hull is not proof of a rendered finish. Match the exact trait
  // to its finish recipe and check that the actual mesh has material evidence.
  function finishSpecs(t,view=accepted){
    return view.paths.flatMap(p=>(p.finishAdaptations||[p.finishAdaptation]).filter(s=>s?.keys?.includes(t.key)&&Number(s.strength)>0).map(s=>({id:p.id,s})));
  }
  function finishIntent(t){
    if(wedgeLinked(t)||accepted.paths.some(p=>p.skeleton&&p.designRationale?.some?.(row=>row?.key===t.key&&!row.secondary)))return false;
    return finishSpecs(t).length>0||!!surfaceKind(t)||/surface relief|surface texture|topography|phyllotaxis/i.test([t.quality,t.feature].join(' '));
  }
  function renderedFinish(t){
    return finishSpecs(t).some(({id,s})=>accepted.group?.children.some(m=>m.userData.sourceIds?.includes(id)&&hasSurfaceEvidence(m,s)));
  }
  function refreshAppliedTraits(){
    const liveIds=new Set(accepted.paths.map(p=>p.id));
    const hasModel=!!accepted.group?.children.length;
    study.traits=candidates.filter(t=>t.key&&(finishIntent(t)?renderedFinish(t):[...pathIds(t)].some(id=>liveIds.has(id)&&(!hasModel||accepted.solidIds.has(id)))));
    library.hidden=!study.traits.length&&!study.traitVault;
  }
  refreshAppliedTraits();
  const decorate=study.traitVault?vaultUI(library,study):null;
  function cards(){
    gallery.replaceChildren();
    for(const t of study.traits){
      const item=study.refs.get(t.referenceId),n=[...pathIds(t)].filter(id=>accepted.paths.some(p=>p.id===id)&&(!accepted.group?.children.length||accepted.solidIds.has(id))).length;
      const b=document.createElement('button');b.className='pd-trait';
      b.innerHTML=(item?.image?'<img src="'+esc(item.image)+'" alt="">':'')+
        '<span><strong>'+esc(t.modelTitle||t.quality)+'</strong><small>'+esc(item?nameOf(item):'Sketch')+' · '+countPaths(n)+'</small></span>';
      b.title=[t.quality,t.feature].filter(Boolean).join(' · ');
      b.onclick=()=>{
        const same=t===trait;tint=traitHighlightOnClick(same,tint);
        if(same){redraw();return}
        choose(t);if(matchMedia('(max-width:740px)').matches)source.scrollIntoView({block:'start'});
      };
      press(b,false);gallery.append(decorate?decorate(b,t):b);
    }
  }
  function mark(){
    const photo=$('OwnPhoto'),button=$('OwnPoint'),pin=sourcePoint(trait);
    button.hidden=true;
    $('OwnFull').firstElementChild.textContent=pin||!trait.key?'Inspect photo':'Mark feature';
    const pos=pin?Math.max(.12,Math.min(.88,pin.x)):.5;
    photo.style.objectPosition=pos*100+'% 50%';
    if(!pin||!photo.naturalWidth||!photo.clientWidth)return;
    const w=photo.clientWidth,h=photo.clientHeight,k=Math.max(w/photo.naturalWidth,h/photo.naturalHeight);
    const x=w*pos+(pin.x-pos)*photo.naturalWidth*k,y=h/2+(pin.y-.5)*photo.naturalHeight*k;
    if(x<15||x>w-15||y<75||y>source.querySelector('.pd-bio').offsetTop+20)return;
    button.style.left=x+'px';button.style.top=y+'px';
    button.classList.toggle('left',x<w/2);button.hidden=false;
  }
  function browse(){
    $('Browse').hidden=gallery.scrollWidth<=gallery.clientWidth+1;
    $('PrevTrait').disabled=trait===study.traits[0];
    $('NextTrait').disabled=trait===study.traits.at(-1);
  }
  const resize=new ResizeObserver(()=>{mark();browse()});
  function syncTraitCards(highlighted){
    for(const [i,b] of [...gallery.querySelectorAll('.pd-trait')].entries()){
      const current=study.traits[i]===trait;
      press(b,current&&highlighted);
      if(current)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current');
    }
  }
  function choose(t){
    if(t!==trait)tint=true;
    trait=t;ref=study.refs.get(t.referenceId);
    const photo=$('OwnPhoto');
    if(ref?.image){if(photo.getAttribute('src')!==ref.image)photo.src=ref.image}
    else photo.removeAttribute('src');
    photo.hidden=!ref?.image;photo.alt=nameOf(ref);$('OwnFull').hidden=!ref?.image;
    $('OwnName').textContent=ref?.image?nameOf(ref):'Studio design';
    $('OwnName').classList.toggle('long',t.key&&nameOf(ref).length>18);
    $('OwnLatin').textContent=ref?.scientific&&ref.scientific!==nameOf(ref)?ref.scientific:'';
    $('OwnPoint').lastElementChild.textContent=featureTitle(t);
    $('OwnTitle').textContent=t.modelTitle||(finishIntent(t)?t.quality:t.feature||t.quality);
    $('OwnFeature').textContent=t.feature||t.notes?.observation||'Inspect the source before linking a feature.';
    $('OwnProposal').textContent=accepted.paths.some(p=>p.lab?.section==='tube'&&p.inspirationKeys?.includes(t.key))?'Four hollow arms with internal diaphragms. The raised bands mark the nodes. Compare mass and deflection under the same load.':wedgeLinked(t)?'Raised wedges follow the editable surfaces. Acoustic performance is unverified.':t.translation||'Use the plan to check the shape and inspect its proportions in Engineering review.';
    $('Connect').hidden=!t.key;
    $('OwnControl').hidden=!t.key||!comparisonModel.enabled;
    syncTraitCards(tint&&!finishIntent(t)&&pathIds(t).size>0);
    mark();browse();redraw({reset:true});
  }

  function draw({showPlan,detail,base,viewer,lost}){
    const target=base?0:percent;
    const view=version(target),ids=pathIds(trait);
    activeView=view;
    const gear=trait.modelComponent==='Landing gear';
    const matched=view.paths.filter(p=>ids.has(p.id)),solids=matched.filter(p=>view.solidIds.has(p.id));
    detail=detail&&matched.length>0;
    const canOrbit=!lost&&!!viewer&&!!view.group?.children.length;
    const two=showPlan||!canOrbit||(detail&&!solids.length);
    const finish=finishIntent(trait),highlighted=!finish&&tint;
    partsButton.hidden=two||gear||!hasParts(view.group);
    press(partsButton,components);
    if(two){
      viewer?.release();
      $('Blueprint').innerHTML=planView(view,ids,{detail,gear,highlight:highlighted});
    }else {
      const feature=String(trait.feature||'').toLowerCase(),end=/teardrop|torso/.test(feature)?'rear':/bill|beak|nose/.test(feature)?'nose':null;
      const regionIds=new Set(matched.filter(p=>p.lab?.kind==='hull'||p.surfaceRole==='body').map(p=>p.id));
      viewer.setStudio(view.group,ids,detail,highlighted,components||gear,{gear,region:!finish&&end&&regionIds.size?{end,ids:regionIds}:null});
    }
    $('Model').hidden=two;$('Blueprint').hidden=!two;
    document.querySelector('.pd-zoom').hidden=two;
    for(const [k,v] of cache)if(k!==100&&k!==0&&k!==target){v.dispose?.();cache.delete(k)}
    press($('3d'),!two&&!detail);press($('Plan'),two&&!detail);
    press($('Detail'),detail);press($('Baseline'),base);
    $('3d').disabled=!canOrbit;$('Detail').disabled=!matched.length;
    $('Detail').title=matched.length?'Isolate the linked geometry':'Use Reference & links to link a path';
    $('Baseline').disabled=!comparisonModel.enabled;
    $('Baseline').title=comparisonModel.explanation;
    $('Tint').disabled=finish||!matched.length;
    $('Tint').title=finish?'Actual material shown without green highlighting':highlighted?'Hide green link highlight':'Show green link highlight';
    press($('Tint'),highlighted&&matched.length>0);
    syncTraitCards(highlighted&&matched.length>0);
    $('Hint').innerHTML=two?(lost?'Plan · WebGL unavailable':detail?'Linked curves':'Top view'):icon('orbit')+'Drag to rotate';
    const status=base?'Baseline':target<100?'Preview · '+target+'%':study.metadata.stage;
    const summary=gear&&matched.length?'Landing gear · '+(base?'baseline':'inspect underneath'):matched.length?countPaths(matched.length)+' linked'+(view.group?' · '+solids.length+' in model':''):
      ids.size?'Feature absent in preview':ref?.image?'Baseline only':'Accepted design';
    $('Caption').textContent=status+' · '+summary;
    $('Influence').value=target;$('Percent').textContent=target+'%';
    $('Influence').disabled=base;fill($('Influence'));
    $('OwnMessage').textContent=base?'Baseline preview. Select Baseline again to restore your comparison.':
      target<100?'Preview only. Return to studio keeps your accepted design.':
      finish?(two?'Switch to 3D to inspect the actual surface finish.':'Actual surface finish shown. Relief maps simulate depth under lighting, not physical geometry. Rotate to inspect; green highlighting is disabled.'):
      matched.length&&!solids.length&&view.group?'Sketch geometry only. Use Detail to see the linked curves.':'';
  }

  function inspect(mode){
    if(mode==='engineering')flush();
    dialog.dataset.section=mode==='help'?'help':'studio';
    dialog.querySelector('.pd-tabs').hidden=true;
    $('ReadLabel').textContent='Studio review · '+study.title;
    $('ReadTitle').textContent=({help:'Review a Studio design',engineering:'Engineering review',links:trait.quality})[mode];
    download.hidden=mode!=='engineering';
    if(mode==='help'){
      page.innerHTML='<div class="pd-help"><h3>Study your design</h3><p>Components shows the fittings generated from your sketch parts. Turn it off to see the underlying sculpt used for measurements. Choose a trait to see its source and highlight linked geometry. Click the same trait again, or switch off Highlight links, to inspect the design without the green overlay.</p><h3>Trace a decision</h3><p>Reference & links lets you mark a feature on the photograph and link it to a curve. Your marks and manual links are stored with the Studio project.</p><h3>Compare the shape</h3><p>'+esc(comparisonModel.explanation)+'</p><p>Engineering review compares the whole model, even when Detail is active. Return to studio keeps your original geometry. Save project there to keep your work.</p></div>';
    }else if(mode==='links')showLinks();
    else showEngineering();
    page.scrollTop=0;
    dialog.showModal();$('Close').focus({preventScroll:true});
  }

  function showEngineering(){
    const baseline=comparisonModel.enabled?version(0):accepted;
    const view=activeView===baseline&&comparisonModel.enabled?version(percent||100):activeView;
    const report=()=>engineering(study,comparisonModel,baseline,view,accepted,trait,assumedWidth);
    const r=report();
    page.innerHTML=r.intro+r.diagrams+
      (r.calibratable?'<label class="pd-width">Assumed Studio width (mm)<input type="number" id="pdWidth" min="0.1" max="100000" step="any" placeholder="Unscaled"></label>':'')+
      '<div id="pdMeasurements">'+r.metrics+r.note+'</div>'+r.warning+
      '<details><summary>Method and limitations</summary>'+r.details+'</details>'+
      '<section>'+r.test+'<label for="pdTestNotes">Test plan and acceptance criteria</label><textarea id="pdTestNotes" maxlength="1500" rows="4" placeholder="What would justify keeping this feature?"></textarea><p>These notes also appear in the Studio’s Functional Lens. Save the project there to keep them.</p></section>';
    if($('Width')){
      $('Width').value=assumedWidth??'';
      $('Width').oninput=()=>{
        assumedWidth=$('Width').validity.valid?+$('Width').value||null:null;
        const next=report();$('Measurements').innerHTML=next.metrics+next.note;
      };
    }
    $('TestNotes').value=study.notes;
    $('TestNotes').oninput=()=>{study.notes=$('TestNotes').value;study.writeNotes(study.notes)};
    download.onclick=()=>exportReport(study,report(),trait);
  }

  function showLinks(){
    const curated=knownStudy(trait);
    const literature=curated?'<div class="pd-links">'+curated.papers.map(([label,doi])=>'<a target="_blank" rel="noopener noreferrer" href="https://doi.org/'+esc(doi)+'">'+esc(label)+' ↗</a>').join('')+'</div>':'';
    page.innerHTML='<div class="pd-research"><div>'+
      (ref?.image?'<div class="pd-photo-wrap"><img id="pdMarkPhoto" alt="'+esc(nameOf(ref))+'" src="'+esc(ref.image)+'"><i id="pdPhotoDot" hidden></i></div><figcaption>'+credit(ref)+'</figcaption>':'<p>No photograph is attached to this drawing.</p>')+
      (ref?.image&&trait.key?'<p>Click the feature in this photo to mark it.</p><button id="pdUnmark">Remove my mark</button>':'')+
      '</div><div><span class="pd-mono">'+esc(trait.kind||'Manual drawing')+'</span>'+description(trait)+literature+
      '<h3>How to check it</h3><p>'+esc(testFor(trait))+'</p></div></div>'+
      (trait.key?'<section><h3>Link the feature to your design</h3><p>Choose curves on the accepted plan to add or remove your links. Lime shows generated links, blue shows yours. A link records a design choice. It cannot establish performance.</p><div class="pd-technical" id="pdPickPlan"></div><div class="pd-linkbar"><span id="pdLinkCount" role="status"></span><button class="pd-primary" id="pdSaveLinks">Save links</button></div></section>':'');
    if(!trait.key)return;
    if($('MarkPhoto')){
      const photo=$('MarkPhoto');
      const show=()=>{
        const pin=sourcePoint(trait),dot=$('PhotoDot');
        dot.hidden=!pin;
        if(pin){dot.style.left=pin.x*100+'%';dot.style.top=pin.y*100+'%'}
        $('Unmark').hidden=!safeMark(trait.markedObservation);
      };
      const set=m=>{trait.markedObservation=m;study.mark(trait.key,m);show();mark()};
      photo.onclick=e=>{
        const b=photo.getBoundingClientRect();
        set({x:(e.clientX-b.left)/b.width,y:(e.clientY-b.top)/b.height});
      };
      $('Unmark').onclick=()=>set(null);show();
    }
    const chosen=new Set(trait.manualPathIds),plan=$('PickPlan');
    plan.innerHTML=planView(accepted,new Set(trait.aiPathIds),{pick:true});
    const refresh=()=>{
      for(const path of plan.querySelectorAll('[data-curve]')){
        const linked=chosen.has(+path.dataset.curve);
        path.classList.toggle('picked',linked);
        path.setAttribute('aria-pressed',String(linked));
      }
      $('LinkCount').textContent=countPaths(chosen.size)+' selected manually';
    };
    for(const path of plan.querySelectorAll('[data-curve]')){
      path.setAttribute('role','button');path.setAttribute('tabindex','0');
      path.setAttribute('aria-label','Link path '+path.dataset.curve);
      path.onclick=()=>{const id=+path.dataset.curve;if(chosen.has(id))chosen.delete(id);else chosen.add(id);refresh()};
      path.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();path.onclick()}};
    }
    refresh();
    $('SaveLinks').onclick=()=>{
      study.link(trait.key,chosen);trait.manualPathIds=[...chosen];
      refreshAppliedTraits();cards();
      if(!study.traits.includes(trait))choose(study.traits[0]||neutral);
      redraw({planOnly:true});dialog.close();
    };
  }
  function flush(){
    if(!pending)return;
    clearTimeout(pending);pending=0;redraw();
  }
  function start(){
    kicker.textContent=study.title==='Untitled study'?'Studio design':study.title;
    $('OwnPhoto').onload=mark;resize.observe(source);resize.observe(gallery);
    for(const [button,step] of [['PrevTrait',-1],['NextTrait',1]]){
      $(button).onclick=()=>{
        const next=study.traits.indexOf(trait)+step;
        if(!study.traits[next])return;
        choose(study.traits[next]);
        const card=gallery.children[next];
        gallery.scrollLeft+=card.getBoundingClientRect().left-gallery.getBoundingClientRect().left;
      };
    }
    $('OwnFull').onclick=$('OwnPoint').onclick=$('Connect').onclick=()=>inspect('links');
    $('OwnReview').onclick=()=>inspect('engineering');
    const recover=$('RecoverReference');
    const recovery=!study.traits.length&&study.previewReference?.(neutral.referenceId,true);
    recover.hidden=!recovery;
    if(recovery)recover.textContent=recovery;
    recover.onclick=()=>{studio.openStudio(false);study.previewReference(neutral.referenceId,false)};
    $('Return').onclick=()=>studio.openStudio(false);
    $('Examples').onclick=()=>location.hash='lab';
    $('Tint').onclick=()=>{tint=!tint;redraw()};
    $('OwnControl').hidden=!comparisonModel.enabled;
    $('InfluenceLabel').textContent=comparisonModel.label+' · preview';
    $('Influence').title=comparisonModel.explanation;
    $('Influence').oninput=()=>{
      percent=+$('Influence').value;
      $('Percent').textContent=percent+'%';fill($('Influence'));
      clearTimeout(pending);pending=setTimeout(flush,90);
    };
    $('Influence').onchange=flush;
    const linked=t=>pathIds(t).size;
    const solid=t=>[...pathIds(t)].some(id=>accepted.solidIds.has(id));
    const focus=study.traits.find(t=>t.modelComponent&&t.key===study.lensKey&&solid(t))||
      study.traits.find(t=>t.modelComponent&&solid(t))||
      study.traits.find(t=>t.key===study.lensKey&&linked(t))||
      study.traits.find(solid)||study.traits.find(linked)||study.traits[0]||neutral;
    cards();choose(focus);
    // The Studio may still be visible during the hash change. Wait for the
    // first lab layout before bringing the active reference into the strip.
    requestAnimationFrame(()=>{
      if(!gallery.isConnected)return;
      const card=gallery.querySelector('[aria-current=true]');
      if(card)gallery.scrollLeft+=card.getBoundingClientRect().left-gallery.getBoundingClientRect().left;
    });
  }
  function destroy(){
    partsButton.remove();kicker.textContent=defaultKicker;
    clearTimeout(pending);resize.disconnect();download.onclick=defaultDownload;
    if(dialog.open)dialog.close();page.replaceChildren();
    for(const view of cache.values())view.dispose?.();
    source.remove();build.remove();library.remove();
  }
  function context(t=trait){
    return {study,trait:t,ref:study.refs.get(t.referenceId),curated:knownStudy(t),pin:sourcePoint(t),
      comparison:comparisonModel,accepted,context,
      research(){if(t!==trait)choose(t);inspect('links')}};
  }
  return {start,source,build,library,mark,draw,destroy,inspect,context};
}
