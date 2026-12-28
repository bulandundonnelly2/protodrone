import {workbench} from './workbench.mjs';
import {beginActivity} from './activity.mjs';
import {readBook,analyse} from './design-checks.mjs';
import {labPlan} from './experiments.mjs';
import {studies} from './studies.mjs';
import {layout, icon} from './layout.mjs';
import {aircraft, keys, measures, parameters} from './geometry.mjs';
import {defaults, limits, hover, stockLimits, stockDefaults} from './engineering.mjs';
import {preview, plan} from './viewer.mjs';
import {reader} from './reader.mjs';
import {studioReview} from './studio-review.mjs';

const $=id=>document.getElementById('pd'+id);
const pressed=(el,on)=>el.setAttribute('aria-pressed',String(on));
const within=(v,[min,max,step])=>Number.isFinite(v)&&v>=min&&v<=max&&Math.abs((v-min)/step-Math.round((v-min)/step))<1e-6;
export function fill(el){
  el.style.setProperty('--fill',100*(el.value-el.min)/(el.max-el.min)+'%');
}

export function start(studio){
  $('Lab').innerHTML=layout(document.querySelector('header .brand svg').outerHTML);
  const state={book:readBook({scale:1}),stock:{...stockDefaults},focus:keys[0],pins:[],values:Object.fromEntries(keys.map(k=>[k,parameters[k].value])),inputs:{...defaults}};
  const range=$('Range'), img=$('Specimen'), canvas=$('Model');
  let viewer, lost=false, showPlan=false, detail=false, base=false, current, enlarged=false, tint=true;
  let custom=null,projectBook=readBook(),pendingPage=null;
  const bench=workbench($('Lab'),fill,()=>studio.openStudio(false));
  function badge(button,stats){
    const count=stats.warnings.length;
    button.dataset.warn=!!count;
    button.textContent=count?count+' to review':'Design checks';
    button.title=count?'Inspect flagged plan geometry':'Check plan geometry, dimensions and component masses';
  }
  let studioFrame;
  function liveChecks(paths,sample){
    cancelAnimationFrame(studioFrame);
    const button=document.getElementById('studioChecks');
    if(button.hidden)return;
    studioFrame=requestAnimationFrame(()=>{
      if(button.hidden||document.body.classList.contains('pd-home'))return;
      const stats=analyse({paths,samples:paths.map(sample)},projectBook);
      badge(button,stats);
      const flagged=new Set(stats.warnings.flatMap(w=>w.ids));
      for(const node of document.querySelectorAll('#art g[data-id]')){
        node.classList.toggle('pd-flag',flagged.has(+node.dataset.id));
      }
    });
  }
  function show(page,fromStudio=false){
    if(custom){
      const context=custom.context();
      bench.open({...context,book:projectBook,onExit:fromStudio?()=>studio.openStudio(false):null,
        refresh:()=>badge($('Checks'),analyse(context.accepted,projectBook)),
        apply:(values,paths,changed)=>{
          if(changed)context.study.apply(paths);
          studio.openStudio(false);
        }},page);
    }else{
      bench.open({...current,book:state.book,research:key=>{if(key!==state.focus)choose(key);open('evidence')},
        refresh:()=>badge($('Checks'),analyse(labPlan(current.geometry),state.book)),
        apply:(values,paths,changed)=>{
          Object.assign(state.values,values);base=false;draw();
          if(!changed)$('Edit').click();
        }},page);
    }
  }
  function links(source,build){
    const action=(page,title,name)=>{
      const b=document.createElement('button');b.className='pd-work';
      if(page==='Trace')b.title='Create or reopen a Gemini study using the subject and feature text';
      b.dataset.work=page;b.innerHTML=icon(name)+title;b.onclick=()=>show(page);
      return b;
    };
    source.querySelector('.pd-bio').append(action('Trace','Trace adaptation','arrow'));
    build.querySelector('.pd-titleline button').before(action('Experiment','Experiment','layers'));
  }
  links(document.querySelector('.pd-source'),document.querySelector('.pd-build'));
  $('Bridge').onclick=()=>show('Trace');
  $('Present').onclick=()=>show('Present');
  $('Checks').onclick=()=>show('Checks');
  const active=()=>[...new Set([state.focus,...state.pins])];
  function studyData(){
    const traits=Object.fromEntries(active().map(k=>[k,state.values[k]]));
    const geometry=aircraft(state.inputs,traits), original=aircraft(state.inputs,{});
    return {state,traits,geometry,original,measures:measures(geometry),baseline:measures(original),
      aero:hover(state.inputs),definitions:active().map(key=>({key,study:studies[key]}))};
  }
  function draw(rebuild=true){
    if(custom){
      custom.draw({showPlan,detail,base,viewer,lost});
      return;
    }
    if(rebuild){
      current=studyData();
      badge($('Checks'),analyse(labPlan(current.geometry),state.book));
    }
    $('Checks').hidden=base;
    const paths=base?current.original:current.geometry;

    const two=showPlan||lost;
    const kind=studies[state.focus].detail;
    const part=paths.find(p=>p.lab.kind===kind);
    const subset=detail?[part,...paths.filter(p=>p.lab.kind==='opening'&&p.lab.part===part.lab.part)]:paths;
    canvas.hidden=two;
    $('Blueprint').hidden=!two&&!!viewer;
    const highlighted=tint&&!base;
    if(two||!viewer)$('Blueprint').innerHTML=plan(subset,{highlight:highlighted});
    else viewer.set(subset,detail,highlighted);
    pressed($('LabTint'),highlighted);$('LabTint').disabled=base;
    $('LabTint').title=base?'Switch off Baseline to inspect adapted geometry':highlighted?'Hide green link highlight':'Show green link highlight';
    for(const b of document.querySelectorAll('[data-pick]')){
      const focused=b.dataset.pick===state.focus;
      pressed(b,focused&&highlighted);
      if(focused)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current');
    }
    document.querySelector('.pd-zoom').hidden=two||!viewer;
    pressed($('3d'),!two&&!detail);pressed($('Plan'),two&&!detail);pressed($('Detail'),detail);pressed($('Baseline'),base);
    $('3d').disabled=lost;
    $('Hint').innerHTML=two?(lost?'Plan · WebGL unavailable':'Top view · mm'):icon('orbit')+'Drag to rotate';
    const count=active().length;
    const [name,val,unit]=current.measures[state.focus][0],initial=current.baseline[state.focus][0][1];
    $('Caption').textContent=(base?'Baseline · ':'')+name+'  '+initial.toFixed(1)+(base?'':' → '+val.toFixed(1))+' '+unit;
    $('Edit').disabled=base;
    $('Edit').title=base?'Switch off Baseline first':'Open this concept as editable sketch paths';
    $('Value').textContent=state.values[state.focus]+parameters[state.focus].unit;
    range.value=state.values[state.focus];fill(range);
    for(const b of document.querySelectorAll('[data-pin]')){
      const k=b.dataset.pin,on=state.pins.includes(k);
      pressed(b,on);
      b.innerHTML=icon(on?'check':'plus');
      b.title=(on?'Unpin ':'Pin ')+studies[k].part.toLowerCase()+(on?'':' to combine with other studies');
      b.setAttribute('aria-label',b.title);
    }
    $('Mix').textContent=state.pins.length?state.pins.length+' pinned · '+count+' active':'Use + to combine adaptations';
    $('Clear').hidden=!state.pins.length;
  }
  function mark(){
    if(custom){custom.mark();return}
    if(!img.naturalWidth||!img.clientWidth)return;
    const s=studies[state.focus], [u,v]=s.anchor, [px,py]=s.position.split(' ').map(n=>parseFloat(n)/100);
    const w=img.clientWidth,h=img.clientHeight, scale=Math.max(w/img.naturalWidth,h/img.naturalHeight);
    const x=px*w+(u-px)*img.naturalWidth*scale, y=py*h+(v-py)*img.naturalHeight*scale;
    const point=$('Point');
    point.hidden=x<20||x>w-20||y<85||y>h-170;
    point.style.left=x+'px';point.style.top=y+'px';point.classList.toggle('left',x<w/2);
  }
  function choose(key){
    if(key!==state.focus||base)tint=true;
    state.focus=key;base=false;viewer?.reset();
    const s=studies[key], p=parameters[key];
    img.src=s.photo;img.alt=s.alt;img.style.setProperty('--align',s.position);
    $('Name').textContent=s.name;$('Latin').textContent=s.latin;
    $('Point').lastElementChild.textContent=s.feature;
    $('Observation').textContent=s.observation;$('Proposal').textContent=s.proposal;
    $('Title').textContent=s.part;$('Parameter').textContent=p.label;
    Object.assign(range,{min:p.min,max:p.max,step:p.step});
    $('Message').textContent='';
    draw();mark();
  }
  function restore(saved){
    if(!keys.includes(saved.focus))return;
    state.book=readBook({...projectBook,scale:1});
    state.notes=typeof saved.notes==='string'?saved.notes.slice(0,1500):'';
    state.pins=keys.filter(k=>Array.isArray(saved.pins)&&saved.pins.includes(k));
    for(const k of keys){
      const p=parameters[k], v=saved.values?.[k];
      state.values[k]=within(v,[p.min,p.max,p.step])?v:p.value;
    }
    for(const k in stockDefaults){
      const v=saved.stock?.[k];
      state.stock[k]=within(v,stockLimits[k])?v:stockDefaults[k];
    }
    for(const k in defaults){
      const v=saved.inputs?.[k];
      state.inputs[k]=within(v,limits[k])?v:defaults[k];
    }
    choose(saved.focus);
  }
  img.onload=mark;new ResizeObserver(mark).observe(img);
  range.oninput=()=>{state.values[state.focus]=+range.value;base=false;draw()};
  $('Clear').onclick=()=>{state.pins=[];base=false;draw()};
  for(const b of document.querySelectorAll('[data-pin]'))b.onclick=()=>{
    const key=b.dataset.pin, i=state.pins.indexOf(key);
    if(i===-1)state.pins.push(key);else state.pins.splice(i,1);
    base=false;draw();
  };
  $('LabTint').onclick=()=>{tint=!tint;draw(false)};
  for(const b of document.querySelectorAll('[data-pick]'))b.onclick=()=>{
    if(b.dataset.pick===state.focus&&!base){tint=!tint;draw(false);return}
    choose(b.dataset.pick);
    if(matchMedia('(max-width:740px)').matches)img.parentElement.scrollIntoView({block:'start'});
  };
  $('3d').onclick=()=>{showPlan=detail=false;viewer?.reset();draw(false)};
  $('Detail').onclick=()=>{detail=true;showPlan=false;viewer?.reset();draw(false)};
  $('Plan').onclick=()=>{showPlan=true;detail=false;draw(false)};
  $('Baseline').onclick=()=>{base=!base;if(custom)detail=false;draw(false)};
  $('ZoomIn').onclick=()=>viewer?.magnify(1.22);
  $('ZoomOut').onclick=()=>viewer?.magnify(.82);
  $('Reset').onclick=()=>viewer?.reset();
  const expand=()=>{
    enlarged=!enlarged;$('View').classList.toggle('enlarged',enlarged);
    const title=enlarged?'Close enlarged view':'Enlarge drone view';
    $('Expand').setAttribute('aria-label',title);$('Expand').title=title;
    $('Expand').innerHTML=icon(enlarged?'close':'expand');
    for(const node of document.querySelectorAll('.pd-nav,.pd-source,.pd-library,.pd-build'))node.inert=enlarged;
    $('Expand').focus({preventScroll:true});
  };
  $('Expand').onclick=expand;
  document.addEventListener('keydown',e=>{if(enlarged&&e.key==='Escape')expand()});
  $('Studio').onclick=()=>studio.openStudio(false);
  $('Tour').onclick=studio.takeTour;
  window.addEventListener('hashchange',()=>{if(enlarged)expand()});
  $('Custom').onclick=()=>studio.openStudio(true);
  $('Open').onclick=studio.openFile;
  $('Open').setAttribute('aria-label','Open project');
  $('Edit').onclick=async()=>{
    const {definitions,geometry,aero}=current;
    const application=definitions.map(({key,study})=>study.part+' · '+parameters[key].label+' '+state.values[key]+parameters[key].unit).join(' / ')+
      '. Initial study only. '+state.inputs.mass+' g, '+state.inputs.diameter+' in, '+state.inputs.rpm+' rpm. '+
      (aero.ideal?'Ideal induced hover power '+aero.ideal.toFixed(1)+' W.':'Rotor discs touch or overlap.')+
      ' Manual edits require a new engineering review.';
    $('Lab').inert=true;
    $('Message').textContent='Preparing editable curves…';
    const finish=beginActivity($('Edit'),$('Message'));
    try{await studio.openLabStudy({geometry,definitions,state:structuredClone(state),application});$('Message').textContent=''}
    catch(e){$('Message').textContent=e.message}
    finally{finish();$('Lab').inert=false}
  };
  const open=reader({state,data:()=>current,changed:()=>{base=false;draw()},fill});
  $('Full').onclick=$('Point').onclick=()=>open('photo');
  $('Help').onclick=()=>custom?custom.inspect('help'):open('help');
  $('Evidence').onclick=()=>open('evidence');
  $('Review').onclick=()=>open('geometry');
  choose(state.focus);
  function fallback(){lost=true;draw(false)}
  const ready=beginActivity($('3d'));
  preview(canvas,fallback).then(v=>{viewer=v;draw(false)}).catch(fallback).finally(ready);
  const library=document.querySelector('.pd-library'),source=document.querySelector('.pd-source'),build=document.querySelector('.pd-build');
  const backToReview=$('ResumeReview');
  backToReview.onclick=()=>location.hash='review';
  let prior;
  function review(study){
    if(enlarged)expand();
    prior={showPlan,detail,base};
    base=detail=false;showPlan=study.metadata.stage==='Sketch';
    viewer?.reset();
    const controller=studioReview(study,{
      fill,studio,
      redraw({reset=false,planOnly=false}={}){
        if(!custom)return;
        if(reset){base=detail=false;viewer?.reset()}
        if(planOnly){showPlan=true;detail=base=false}
        draw(false);
      }
    });
    custom=controller;
    $('Lab').classList.add('pd-reviewing');
    source.hidden=build.hidden=library.hidden=true;
    source.after(custom.source);build.after(custom.build);library.after(custom.library);
    custom.start();
    links(custom.source,custom.build);
    $('Checks').hidden=false;
    badge($('Checks'),analyse(custom.context().accepted,projectBook));
    if(pendingPage){
      const page=pendingPage;pendingPage=null;
      requestAnimationFrame(()=>{if(custom===controller)show(page,true)});
    }
  }
  function endReview(){
    if(!custom)return;
    if(enlarged)expand();
    viewer?.release();
    custom.destroy();custom=null;
    $('Lab').classList.remove('pd-reviewing');
    source.hidden=build.hidden=library.hidden=false;
    $('Detail').disabled=$('Baseline').disabled=false;
    $('Baseline').title='Switch between the original airframe and your design';
    $('Detail').title='Isolate the adapted component';
    ({showPlan,detail,base}=prior);
    viewer?.reset();draw(false);
  }
  return {restore,review,endReview,liveChecks,book:()=>projectBook,
    loadBook(data,lab){
      // A project can finish opening before the workspace hash has changed.
      // Retire the previous study before exposing the incoming book.
      if(custom){bench.close();endReview()}
      projectBook=readBook(data??(lab?{scale:1}:null));
    },
    checks:()=>{pendingPage='Checks';location.hash='review'},
    reviewing:()=>!!custom,study:k=>keys.includes(k)?studies[k]:null,
    resize:()=>{backToReview.hidden=!studio.canReview();mark();viewer?.render()}};

}
