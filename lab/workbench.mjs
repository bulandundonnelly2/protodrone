import {icon,tool} from './layout.mjs';
import {editGuide} from './trace-editor.mjs';
import {sideProfile,profileDiagram,traceFocus} from './photo-guide.mjs';
import {preview} from './viewer.mjs';
import {buildAirframe} from './model.mjs';
import {esc,planView} from './studio-report.mjs';
import {download} from './analysis.mjs';
import {analyse,explode} from './design-checks.mjs';
import {trial,studyControls,metrics,variantName,resultsCSV,geometryKey} from './experiments.mjs';
import {narrative,leaders,photo,principle,tracePlan,linkedIds} from './transfer.mjs';
import {fmt,checksPanel,checkRows,annotatedPlan,findings} from './check-panel.mjs';

const $=key=>document.getElementById('wb'+key);
const press=(b,on)=>b.setAttribute('aria-pressed',String(on));
const pages=['Trace','Checks','Experiment','Present'];
const steps=['Observe','Abstract','Apply'];
const template=`
  <div class="wb-head">
    <strong>${icon('leaf')}<span>Biomimicry</span></strong>
    <div class="wb-tabs" role="group" aria-label="Study tools">${pages.map((v,i)=>`<button data-tab="${v}"><small>0${i+1}</small> ${v}</button>`).join('')}</div>
    ${tool('wbClose','close','Close study')}
  </div>
  <div class="wb-body">
    <section id="wbText"></section>
    <section class="wb-scene" aria-label="Geometry preview">
      <div class="wb-top">
        <span id="wbMode" class="wb-eyebrow"></span>
        <div class="wb-tools">
          <button id="wbBase" aria-pressed="false">${icon('layers')}<span>Compare A</span></button>
          <button id="wbThree">3D</button><button id="wbPlan">Plan</button>
          <button id="wbIsolate">Detail</button>
          <button id="wbExplode">Explode</button>
          ${tool('wbReset','reset','Reset view')}
        </div>
      </div>
      <div class="wb-object">
        <canvas id="wbModel" tabindex="0" aria-label="Orbit your design with a drag or arrow keys. Home resets."></canvas>
        <svg id="wbLeaders" aria-hidden="true"></svg>
        <div id="wbDrawing"></div>
        <div id="wbZoom">${tool('wbIn','plus','Zoom in')}${tool('wbOut','minus','Zoom out')}</div>
      </div>
      <div class="wb-caption"><span id="wbCaption"></span><button id="wbFlags"></button></div>
      <div id="wbStats"></div>
      <div class="wb-actions">
        <div id="wbAdjust">
          <div class="wb-control"><select id="wbSelect" aria-label="Select adaptation or component"></select>
          <label for="wbRange" id="wbLabel"></label><output for="wbRange" id="wbValue"></output></div>
          <input id="wbRange" type="range">
        </div>
        <button id="wbUndo" title="Reset all preview changes">Reset edits</button>
        <button id="wbUse" class="wb-primary"></button>
      </div>
      <div id="wbFeedback" role="status"></div>
    </section>
  </div>`;

function traceText(n){
  const tools=n.custom?`<div class="wb-source-actions">
      ${n.canEdit?'<button id="wbFind">'+icon('cross')+'Find clearer photo</button>':''}
      ${n.canEdit?'<button id="wbDraw">'+icon('pen')+(n.guide?'Edit trace':'Trace photo')+'</button>':''}
      <button id="wbLinks">Reference &amp; links ${icon('link')}</button>
    </div>`:'';
  return `<div class="wb-story${n.custom?' wb-own-story':''}">
    <div class="wb-eyebrow">${icon('cross')} <span id="wbPhase"></span></div>
    <div id="wbImage"></div>
    <div class="wb-copy"><div id="wbSourceHint" class="wb-guide-hint" hidden></div><h2 id="wbHeading"></h2><p id="wbLine"></p>
      ${tools}<div class="wb-credit" id="wbCredit">${n.credit}</div></div>
    </div>
    <div class="wb-timeline">
      <div class="wb-steps" role="group" aria-label="Biological translation">
      ${steps.map((s,i)=>`<button data-step="${i}"><small>0${i+1}</small>${s}</button>`).join('')}</div>
      <button id="wbPlay">Play ${icon('arrow')}</button>
    </div>`;
}
function comparisonTable(a,b){
  return `<table><thead><tr><th>Geometry</th><th>A</th><th>B</th><th>Change</th></tr></thead>
    <tbody>${b.map(([label,v,unit])=>{
      const initial=a.find(m=>m[0]===label&&m[2]===unit)?.[1],diff=initial==null||v==null?null:v-initial;
      return `<tr><th>${label} <small>${unit}</small></th><td>${fmt(initial)}</td><td>${fmt(v)}</td><td>${diff>.005?'+':''}${fmt(diff)}${unit==='%'&&diff!=null?' pp':''}</td></tr>`;
    }).join('')}</tbody></table>`;
}
function notebook(n){
  return `<details id="wbLog"><summary id="wbLogTitle"></summary>
    <p data-test-method>${esc(n.test)}</p>
    <form id="wbForm">
      <label>Measurement<input name="metric" required maxlength="80" placeholder="e.g. Tip deflection"></label>
      <div class="wb-fields"><label>Reading<input required type="number" step="any" name="reading"></label>
        <label>Unit<input required maxlength="18" name="unit" placeholder="mm"></label></div>
      <label>Test conditions<input required name="conditions" maxlength="250" placeholder="Sample, load, method, uncertainty…"></label>
      <button class="wb-primary" id="wbRecord">Log measurement for B</button>
    </form>
    <div id="wbEntries"></div>
    <button id="wbCSV">${icon('download')} Export CSV</button>
    <p class="wb-note">The latest 80 user readings travel with the saved Studio project. Export CSV to keep a separate copy.</p>
  </details>`;
}
function experimentText(n){
  return `<div class="wb-eyebrow">03 / Controlled comparison</div>
    <h2 id="wbExperimentTitle"></h2>
    <p id="wbVariants"></p>
    <div id="wbTable"></div>
    <div class="wb-choices"><button id="wbSetA">Set current B as A</button><button id="wbResetA">Reset A</button></div>
    <div id="wbSweep"></div>
    <p id="wbAssumptions" class="wb-note"></p>
    ${notebook(n)}
    <details><summary>How to test this</summary><p data-test-method>${esc(n.test)}</p><p id="wbDecision">${esc(n.decision||n.limit)}</p></details>`;
}
function presentationText(n,ctx){
  return `<div class="wb-hero">${photo(n)}</div>
    <div class="wb-eyebrow">${esc(n.name)} · ${esc(n.feature)}</div>
    <h2>${esc(n.part)}</h2><p>${esc(n.observation)}</p>
    <h3>Design translation</h3><p>${esc(n.transfer)}</p>
    <h3>What remains unproven</h3><p>${esc(n.limit)}</p>
    <h3>Next test</h3><p data-test-method>${esc(n.test)}</p>
    <div id="wbEvidence"></div>
    <div class="wb-credit">${n.credit}</div>
    <button id="wbResearch">${icon('papers')} ${ctx.study?'Reference & links':'Research & evidence'} ${icon('link')}</button>`;
}

export function workbench(host,fill){
  const dialog=document.createElement('dialog');
  dialog.id='pdBench';dialog.setAttribute('aria-label','Biomimicry study');
  dialog.innerHTML=template;
  host.append(dialog);
  let viewer,T,loading,ctx,source,n,controls,c,values,original,anchor,tab,phase,playing,entryFocus;
  let version,stats,base,comparisonA,currentB,rowKey,mode,viewA,frame,token=0;
  const picks=selector=>[...dialog.querySelectorAll(selector)];
  const dirty=()=>controls.some(control=>values[control.key]!==original[control.key]);
  const controlValues=()=>Object.fromEntries(controls.map(x=>[x.key,x.value]));
  const currentName=()=>variantName(controls,values);
  function fitPhoto(){
    const plate=dialog.querySelector('.wb-plate');
    if(!plate||!ctx)return;
    const img=plate.querySelector('img'),host=plate.parentElement;
    if(!img.naturalWidth)return;
    const w=host.clientWidth,h=host.clientHeight;
    n.aspect=img.naturalWidth/img.naturalHeight;
    const k=(n.custom?Math.min:Math.max)(w/img.naturalWidth,h/img.naturalHeight);
    const width=k*img.naturalWidth,height=k*img.naturalHeight;
    const [x,y]=n.pin||[.5,.5];
    const left=n.custom?(w-width)/2:Math.min(0,Math.max(w-width,w*.55-width*x));
    const top=n.custom?(h-height)/2:Math.min(0,Math.max(h-height,h*.36-height*y));
    Object.assign(plate.style,{inset:'auto',margin:0,width:width+'px',height:height+'px',left:left+'px',top:top+'px'});
  }
  dialog.addEventListener('load',fitPhoto,true);
  const photoSize=new ResizeObserver(fitPhoto);
  photoSize.observe($('Text'));
  function build(values){
    const v=trial(ctx,controls,values);
    if(!ctx.study&&T){
      const group=new T.Group();
      buildAirframe(T,group,v.paths);
      v.group=group;
      v.dispose=()=>{for(const m of group.children){m.geometry.dispose();m.material.dispose()}};
    }
    return v;
  }
  function resetAnchor(){
    anchor={...values};
    if(c){
      if(ctx.study)anchor[c.key]=c.trait?0:100;
      else delete anchor[c.key];
    }
    makeAnchor();
  }
  function makeAnchor(){
    viewer?.release();base?.dispose?.();
    base=build(anchor);
    comparisonA=metrics(ctx,base,c);
    viewA=false;
  }
  function update(){
    cancelAnimationFrame(frame);frame=null;
    viewer?.release();version?.dispose?.();
    version=build(values);
    refresh();
  }
  function schedule(){
    if(!frame)frame=requestAnimationFrame(update);
  }
  function refresh(){
    stats=analyse(version,ctx.book);
    // A trait without editable offsets may still have manually linked curves.
    // Never borrow a slider or measurements from a different trait.
    const links=tab==='Trace'&&ctx.study?linkedIds(source,version):null;
    const unrelated=links&&(c?.trait?c.trait!==source.trait:!c||![...c.ids].some(id=>links.has(id)));
    currentB=metrics(ctx,version,unrelated?{ids:links}:c,stats);
    const changed=dirty();
    $('Undo').hidden=!changed||tab==='Present';
    $('Use').innerHTML=(ctx.study?(changed?'Apply to sketch':'Return to Studio'):(changed?'Apply to Lab':'Edit in Studio'))+icon('arrow');
    $('Use').title=ctx.study?'Return to the editable project':'Use this geometry with the current study';
    $('Base').hidden=tab==='Checks'||!c||!!unrelated;
    $('Use').disabled=viewA;
    $('Select').hidden=controls.length<2||tab==='Trace';
    $('Adjust').hidden=!c||!!unrelated;
    $('Feedback').textContent=tab==='Present'?'Concept study · Geometry and user observations only. Flight performance is unverified.':
      changed?'Preview only · Apply to keep these edits. Closing discards the geometry preview.':
      ctx.study?'Working from the accepted sketch. Geometry changes are reversible in Studio.':'All geometry remains editable in Design Studio.';
    if(c){
      $('Range').value=values[c.key];fill($('Range'));$('Value').textContent=values[c.key]+c.unit;
    }
    if(tab==='Trace')showPhase();
    if(tab==='Checks')showChecks();
    if(tab==='Present')showEvidence();
    render();
  }
  function selectControl(i){
    c=controls[i];
    source=ctx.study?(c?.trait&&tab!=='Trace'?ctx.context(c.trait):ctx):{...ctx,state:{...ctx.state,focus:c.key}};
    n=narrative(source);
    $('Adjust').hidden=!c;
    if(!c)return;
    $('Select').value=i;
    $('Select').hidden=controls.length===1;
    $('Label').textContent=c.label;
    Object.assign($('Range'),{min:c.min,max:c.max,step:c.step,value:values[c.key]});
    fill($('Range'));
  }
  function showPhase(){
    const ids=linkedIds(source,version,true);
    $('Phase').textContent=[n.feature,n.custom?'Design principle':n.rule,n.custom?'Linked geometry':n.part][phase];
    $('Heading').textContent=[n.name,n.rule,n.part][phase];
    const hint=$('SourceHint');
    hint.hidden=!n.custom;
    if(n.custom){
      hint.textContent=[n.guide?n.origin:n.issue?'Check the photo':n.canEdit?'Trace this feature on the photo':n.pin?'Marked observation':'Observation',
        n.guide?'Simplified photo trace':'Sketch abstraction',ids.size+' linked · plan view'][phase];
      if($('Draw'))$('Draw').hidden=phase!==0;
      if($('Find')){
        $('Find').hidden=phase!==0;
        $('Find').classList.toggle('wb-primary',!n.guide);
        $('Find').parentElement.classList.toggle('wb-traced',!!n.guide);
      }
    }
    $('Line').textContent=[n.issue?n.issue+' Use a photo with a clear edge or trace the feature by hand.':n.observation,n.transfer,n.proposal||n.limit][phase];
    const image=$('Image');
    if(image.dataset.step!==String(phase)||phase===1){
      image.innerHTML=phase===0?photo(n):phase===1?principle(n,version,ids):'';
      image.dataset.step=phase;
      if(phase===0)fitPhoto();
    }
    for(const b of picks('[data-step]'))press(b,+b.dataset.step===phase);
  }
  function stop(){
    clearInterval(playing);playing=null;
    $('Image')?.classList.remove('wb-playing');
    if($('Play'))$('Play').innerHTML='Play '+icon('arrow');
  }
  function step(i){
    phase=i;mode=i===2&&!n.custom?'detail':'three';viewA=false;
    viewer?.reset();showPhase();render(true);
  }
  function play(){
    if(playing){stop();return}
    delete $('Image').dataset.step;
    step(0);$('Play').textContent='Pause';
    const focus=n.custom&&n.guide&&traceFocus(n.guide);
    if(focus){
      const image=$('Image');
      image.style.setProperty('--wb-zoom',focus.scale);
      image.style.setProperty('--wb-origin',focus.origin.map(v=>v*100+'%').join(' '));
      image.classList.add('wb-playing');
    }
    playing=setInterval(()=>{step(phase+1);if(phase===2)stop()},3400);
  }
  function showChecks(){
    const rows=findings(stats,ctx.book);
    if(!rowKey)rowKey=stats.warnings[0]?.key||rows.find(r=>r.ids.length)?.key||'mass';
    $('Findings').innerHTML=checkRows(rows,rowKey);
  }
  function inputCheck(input){
    if(!input.validity.valid)return;
    const book=ctx.book,v=input.valueAsNumber;
    if(input.id==='wbScale'){
      book.scale=v||null;
      comparisonA=metrics(ctx,base,c);
    }else if(input.id==='wbMinimum')book.minimum=v;
    else if(input.hasAttribute('data-mass')){
      const g=stats.groups[+input.dataset.mass];
      if(v)book.masses[g.key]=v;else delete book.masses[g.key];
      mode='plan';rowKey='mass';
    }else return;
    refresh();
  }
  function showTable(){
    $('ExperimentTitle').textContent=c?.part||n.part;
    $('Variants').textContent='A · '+variantName(controls,anchor)+'   /   B · '+currentName();
    $('Table').innerHTML=comparisonTable(comparisonA,currentB);
    $('SetA').disabled=viewA||!c;
    $('Record').disabled=viewA;
    $('Record').textContent=viewA?'Show B to log its measurement':'Log measurement for B';
    const stock=ctx.state?.stock;
    $('Assumptions').textContent=ctx.study?
      'After editing, compare the plan extents of selected curves. '+(ctx.book.scale?ctx.book.scale+' mm per unit.':'u = sketch units. Set the scale in Checks.')+' Other controls stay fixed when you switch the variable.':
      (['dragonfly','honeycomb'].includes(c.key)?'Flat stock estimate · '+stock.thickness+' mm × '+stock.density+' g/cm³. The web is the shortest gap around a cut-out. ':'')+
      'The sweep holds other adaptations fixed. '+(c.key==='owl'?'Blade metrics describe one blade. ':'')+'Geometry alone cannot establish performance.';
    for(const b of picks('[data-sample]'))press(b,Number(b.dataset.sample)===values[c.key]);
  }
  function sweep(){
    const el=$('Sweep');
    if(ctx.study||!c){el.innerHTML='';return}
    const count=Math.round((c.max-c.min)/c.step),size=Math.min(count,7);
    const series=Array.from({length:size+1},(_,i)=>{
      const value=+(c.min+c.step*Math.round(i*count/size)).toFixed(4);
      const data=trial(ctx,controls,{...values,[c.key]:value});
      const m=metrics(ctx,data,c);
      return {value,metric:m[m.length===4?2:0]};
    });
    const nums=series.map(s=>s.metric[1]),lo=Math.min(...nums),hi=Math.max(...nums);
    const [label,,unit]=series[0].metric;
    el.innerHTML=`<div class="wb-plotlabel"><span>${label} · ${unit}</span><span>${fmt(lo)} – ${fmt(hi)}</span></div>
      <div class="wb-plot">${series.map(({value,metric})=>{
        const caption=c.label+' '+value+c.unit+' · '+fmt(metric[1])+' '+unit;
        return `<button data-sample="${value}" title="${esc(caption)}" aria-label="${esc(caption)}"><i style="bottom:${15+(metric[1]-lo)/(hi-lo||1)*67}%"></i>${value}</button>`;
      }).join('')}</div>`;
  }
  function reading(r){
    return `<div class="wb-reading"><b>${esc(r.metric)} · ${esc(r.reading)} ${esc(r.unit)}</b>
      <small>${esc(r.variant)} · ${esc(r.date)}</small><p>${esc(r.conditions)}</p></div>`;
  }
  function listReadings(){
    const {results}=ctx.book;
    $('LogTitle').textContent='Record test results · '+results.length;
    $('Entries').innerHTML=results.slice().reverse().map(reading).join('');
    $('CSV').disabled=!results.length;
  }
  function record(e){
    e.preventDefault();
    if(viewA)return;
    if(frame)update();
    const fields=Object.fromEntries(new FormData(e.target));
    if(Object.values(fields).some(v=>!v.trim()))return;
    const settings=ctx.study?{mmPerUnit:ctx.book.scale,minimumWebMM:ctx.book.minimum}:
      {inputs:ctx.state.inputs,stock:ctx.state.stock,mmPerUnit:1,minimumWebMM:ctx.book.minimum};
    ctx.book.results.push({...fields,date:new Date().toISOString().slice(0,10),variant:currentName().slice(0,400),
      design:ctx.study?.title||n.name,geometry:geometryKey(version.paths),settings:JSON.stringify(settings)});
    if(ctx.book.results.length>80)ctx.book.results.shift();
    listReadings();e.target.elements.reading.value='';
  }
  function showEvidence(){
    const signature=geometryKey(version.paths);
    const matches=ctx.book.results.filter(r=>r.geometry===signature);
    $('Evidence').innerHTML=matches.length?'<h3>User readings · matching geometry</h3>'+matches.slice(-3).map(reading).join(''):'';
  }
  function render(reveal=false){
    const v=viewA?base:version;
    const row=tab==='Checks'?findings(stats,ctx.book).find(r=>r.key===rowKey):null;
    const section=mode==='detail';
    let ids=linkedIds(source,v,section);
    if(row)ids=new Set(row.ids);
    else if(tab==='Experiment'&&c)ids=ctx.study?c.ids:new Set(v.paths.filter(p=>
      p.lab.trait===c.key||c.key==='kingfisher'&&p.lab.kind==='optic').map(p=>p.id));
    const canShow=!!(viewer&&v.group?.children.some(m=>m.isMesh));
    const hasSolid=canShow&&v.group.children.some(m=>m.userData.sourceIds?.some(id=>ids.has(id)));
    const showApplication=tab==='Trace'&&n.custom&&phase===2;
    const hasCurves=v.paths.some(p=>ids.has(p.id));
    const plan=mode==='plan'||!canShow||(section||showApplication)&&hasCurves&&!hasSolid;
    const isolated=section&&hasCurves;
    $('Model').hidden=$('Zoom').hidden=plan;
    $('Drawing').hidden=!plan;
    $('Leaders').replaceChildren();
    if(plan){
      viewer?.release();
      $('Drawing').innerHTML=row?annotatedPlan(v,stats,ids,row):planView(v,ids,{detail:isolated});
    }else{
      const parts=mode==='explode'?(viewA?analyse(v,ctx.book).groups:stats.groups):null;
      const shifts=parts?explode(parts):null;
      const overlay=parts?(...args)=>leaders($('Leaders'),parts,...args):null;
      viewer.setStudio(v.group,ids,isolated,true,ctx.study?ctx.study.showParts:true,{shifts,overlay,warning:row?.warn});
    }
    $('Mode').textContent=tab==='Checks'?'Plan checks':tab==='Present'?n.name+' / '+n.part:tab==='Trace'?'Editable geometry':'Variant '+(viewA?'A':'B');
    press($('Three'),!plan&&mode==='three');press($('Plan'),plan&&!isolated);
    press($('Explode'),mode==='explode'&&!plan);press($('Isolate'),isolated);press($('Base'),viewA);
    $('Three').disabled=$('Explode').disabled=!canShow;
    $('Isolate').hidden=!!row;$('Isolate').disabled=!hasCurves;
    $('Explode').hidden=!!row||stats.groups.length<2;
    $('Reset').hidden=plan;
    $('Base').querySelector('span').textContent=viewA?'Show B':'Compare A';
    $('Caption').textContent=row?row.title+' · '+row.value:
      (viewA?'A · '+variantName(controls,anchor):tab==='Trace'?ids.size+' linked '+(ids.size===1?'path':'paths')+' · '+(plan?'Plan view':isolated?'Component detail':'Drag to rotate'):'B · '+currentName());
    const issues=stats.warnings.length;
    $('Flags').hidden=viewA||tab==='Checks';
    $('Flags').dataset.warn=!!issues;
    $('Flags').innerHTML=(issues?issues+' to review':'Design checks')+icon('link');
    $('Use').disabled=viewA;
    const display=viewA?comparisonA:currentB;
    $('Stats').innerHTML=display.slice(0,4).map(([title,value,unit])=>{
      const before=$('Base').hidden?null:comparisonA.find(m=>m[0]===title&&m[2]===unit)?.[1];
      const delta=before!=null&&value!=null?value-before:null;
      const change=viewA||delta==null||Math.abs(delta)<.005?'':(delta>0?'+':'')+fmt(delta)+(unit==='%'?' pp':'');
      return `<div><small>${title}</small><b>${fmt(value)} <em>${unit}</em></b><span title="Change from A">${change}</span></div>`;
    }).join('');
    if(tab==='Experiment')showTable();
    if(tab==='Present')$('Evidence').hidden=viewA;
    if(tab==='Trace'&&phase===2){
      const diagram=$('Image');
      if(n.custom&&ids.size){
        const profile=sideProfile(v,ids);
        diagram.innerHTML=profile?profileDiagram(profile,reveal===true):planView(v,ids,{reveal:reveal===true});
        $('SourceHint').textContent=viewA&&!hasCurves?'A · Linked details removed':profile?'Side profile · solid model':ids.size+' linked · plan view';
        $('Heading').textContent=profile?n.feature:n.part;
        $('Line').textContent=profile?'The green curve follows the crest of the raised feature. The dashed line shows where it joins the body.':
          viewA&&!hasCurves?'Compare this outline with B to see the details added for this feature.':n.proposal;
      }else diagram.innerHTML=tracePlan(v,linkedIds(source,v,true));
    }
  }
  function page(next){
    if(frame)update();
    stop();tab=next;viewA=false;phase=0;rowKey=null;
    const text=$('Text');
    if(text.querySelector('#wbImage'))photoSize.unobserve($('Image'));
    if(ctx.study){
      const active=tab==='Trace'?ctx:c?.trait?ctx.context(c.trait):ctx;
      if(tab==='Trace'&&c!==controls[0]){selectControl(0);resetAnchor()}
      source=active;n=narrative(source);
    }
    dialog.dataset.tab=tab;
    mode=tab==='Checks'?'plan':'three';
    for(const b of picks('[data-tab]'))press(b,b.dataset.tab===tab);
    const el=$('Text');
    if(tab==='Trace'){
      el.innerHTML=traceText(n);
      photoSize.observe($('Image'));
      $('Play').onclick=play;
      const edit=find=>{
        stop();
        editGuide(dialog,source,()=>{
          source=ctx.context(source.trait);n=narrative(source);
          $('Credit').innerHTML=n.credit;
          $('Draw').innerHTML=icon('pen')+(n.guide?'Edit trace':'Trace photo');
          delete $('Image').dataset.step;
          showPhase();
        },find);
      };
      if($('Draw'))$('Draw').onclick=()=>edit(false);
      if($('Find'))$('Find').onclick=()=>edit(true);
      if($('Links'))$('Links').onclick=()=>{
        const inspect=source.research;
        close();inspect();
      };
    }else if(tab==='Checks'){
      el.innerHTML=checksPanel(stats,ctx.book);
      $('Scale').disabled=!ctx.study;
    }else if(tab==='Experiment'){
      el.innerHTML=experimentText(n);
      $('SetA').onclick=()=>{anchor={...values};makeAnchor();refresh()};
      $('ResetA').onclick=()=>{resetAnchor();refresh()};
      $('Form').onsubmit=record;
      $('CSV').onclick=()=>download(resultsCSV(ctx.book.results),'text/csv;charset=utf-8','ProtoDrone-tests.csv');
      listReadings();sweep();
    }else{
      el.innerHTML=presentationText(n,ctx);
      $('Research').onclick=()=>{const open=source.research,key=n.key;close();open(key)};
    }
    el.scrollTop=dialog.scrollTop=0;
    refresh();
  }
  function cleanup(){
    if(!ctx)return;
    token++;stop();cancelAnimationFrame(frame);frame=null;
    dialog.querySelector('#pdTraceEditor')?.close();
    if($('Image'))photoSize.unobserve($('Image'));
    viewer?.release();version?.dispose?.();base?.dispose?.();
    const refreshParent=ctx.refresh;
    version=base=ctx=source=n=c=controls=stats=null;
    $('Text').replaceChildren();$('Drawing').replaceChildren();
    refreshParent?.();
    entryFocus?.focus({preventScroll:true});
  }
  function close(cancel=false){
    const onExit=cancel===true&&ctx?.onExit;
    dialog.close();cleanup();if(onExit)onExit();
  }
  dialog.oncancel=e=>{e.preventDefault();close(true)};
  dialog.addEventListener('click',e=>{
    const btn=e.target.closest('button');
    if(!btn)return;
    const data=btn.dataset;
    if(data.tab)page(data.tab);
    if(data.step){stop();step(+data.step)}
    if(data.row){
      rowKey=data.row;mode='plan';
      if(rowKey==='mass')$('Masses').open=true;
      showChecks();render();
      dialog.querySelector('[data-row="'+rowKey+'"]').focus({preventScroll:true});
    }
    if(data.sample){
      values[c.key]=+data.sample;viewA=false;update();
    }
  });
  $('Text').oninput=e=>{if(tab==='Checks')inputCheck(e.target)};
  $('Close').onclick=()=>close(true);
  $('Use').onclick=()=>{
    if(frame)update();
    const apply=ctx.apply,changed=dirty(),v=version.paths,params=values;
    close();apply(params,v,changed);
  };
  $('Select').onchange=()=>{
    if(frame)update();
    selectControl(+$('Select').value);resetAnchor();
    if(tab==='Experiment'){
      sweep();
      for(const el of picks('[data-test-method]'))el.textContent=n.test;
      $('Decision').textContent=n.decision||n.limit;
    }
    if(tab==='Trace')mode='three';
    refresh();
  };
  $('Range').oninput=e=>{
    stop();const input=e.target;
    values[c.key]=+input.value;viewA=false;fill(input);
    $('Value').textContent=input.value+c.unit;schedule();
  };
  $('Undo').onclick=()=>{values={...original};resetAnchor();update();if(tab==='Experiment')sweep()};
  $('Flags').onclick=()=>page('Checks');
  $('Base').onclick=()=>{stop();viewA=!viewA;render()};
  for(const [key,name] of Object.entries({Three:'three',Plan:'plan',Isolate:'detail',Explode:'explode'})){
    $(key).onclick=()=>{stop();mode=mode===name?'three':name;viewer?.reset();render()};
  }
  $('In').onclick=()=>viewer?.magnify(1.25);
  $('Out').onclick=()=>viewer?.magnify(.8);
  $('Reset').onclick=()=>viewer?.reset();
  window.addEventListener('hashchange',()=>{if(dialog.open)close()});
  function open(context,which='Trace'){
    if(dialog.open)return;
    const ticket=++token;
    entryFocus=document.activeElement;
    ctx=context;tab=which;controls=studyControls(ctx);
    values=controlValues();original={...values};
    $('Select').innerHTML=controls.map((v,i)=>`<option value="${i}">${esc(v.part)}</option>`).join('');
    selectControl(0);resetAnchor();version=build(values);
    stats=analyse(version,ctx.book);
    dialog.showModal();viewer?.reset();page(which);
    if(!loading)loading=Promise.all([import('../assets/vendor/three.module.min.js'),preview($('Model'),()=>{
      viewer=null;if(ctx)render();
    })]).then(([three,model])=>{T=three;viewer=model}).catch(()=>{viewer=null});
    if(!viewer)loading.then(()=>{
      if(ticket!==token||!ctx||!viewer)return;
      makeAnchor();update();
    });
  }
  return {open,close};
}
