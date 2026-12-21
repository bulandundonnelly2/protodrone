import {formStock} from './form-language.mjs';
import {familyOf} from './saved-parts.mjs';
import {families,concepts,defaultsFor} from './concept-mix.mjs';
import {renderFrame} from './quad-options.mjs';
import {frameStock,sweepTest} from './test-lab.mjs';
import {gearNames} from './landing.mjs';
import {primaryModelled} from './quad-design.mjs';

function element(tag,text=''){
 const el=document.createElement(tag);
 el.textContent=text;
 return el;
}
export function compareConcepts({grid,tools,component,level,primary,review,build,dispose,T,select,density}){
 grid.replaceChildren();
 const rotate=tools.querySelector('input'),toggle=tools.querySelector('button'),renders=[];
 let baseline=false,queued=false;
 rotate.value=0;
 toggle.setAttribute('aria-pressed','false');toggle.textContent='Show baseline';
 rotate.oninput=()=>{
  if(queued)return;
  queued=true;requestAnimationFrame(()=>{queued=false;if(rotate.oninput)renders.forEach(draw=>draw())});
 };
 toggle.onclick=()=>{
  baseline=!baseline;
  toggle.setAttribute('aria-pressed',String(baseline));
  toggle.textContent=baseline?'Show concepts':'Show baseline';
  renders.forEach(draw=>draw());
 };
 for(const [name,spec] of Object.entries(concepts)){
  const model=component.current(name),reference=frameStock(model.baseline,1);
  let weights={...(component.mixes[name]||defaultsFor(name))};
  const card=element('article'),view=element('div'),facts=element('dl'),controls=element('div');
  const status=element('p'),pick=element('button','Preview '+spec.name),reset=element('button','Reset influence');
  status.setAttribute('role','status');
  const active=component.option===name;
  card.classList.toggle('chosen',active);
  card.append(element('h3',spec.name+(active?' · Selected':'')),view,status,controls,reset,facts,element('small',spec.note),pick);
  grid.append(card);
  const fields=[];
  const write=()=>{for(const [key,input,value] of fields){
   input.value=weights[key];value.textContent=input.disabled?'N/A':input.value+'%';
  }};
  for(const [key,label] of Object.entries(families)){
   const row=element('label',label),value=element('output'),input=element('input');
   input.type='range';input.min=0;input.max=100;input.step=5;
   input.setAttribute('aria-label',spec.name+' · '+label);
   input.oninput=()=>{value.textContent=input.value+'%';pick.disabled=true};
   input.onchange=()=>update({...weights,[key]:Number(input.value)});
   fields.push([key,input,value]);row.append(input,value);controls.append(row);
  }
  let accepted=null;
  const draw=()=>{
   if(!accepted)return;
   const group=new T.Group();
   try{
    build(group,baseline?model.baseline:accepted.paths);
    renderFrame(T,accepted.canvas,group,model.params,false,null,Number(rotate.value)*Math.PI/180);
    pick.disabled=baseline;controls.hidden=baseline;reset.hidden=baseline;
    facts.hidden=baseline;
    facts.style.display=baseline?'none':'';
    accepted.trace.hidden=baseline;
    status.textContent=baseline?'Unadapted frame · same equipment':accepted.status;
    status.style.color='#bcfa80';
   }finally{dispose(group)}
  };
  renders.push(draw);
  function update(next){
   const group=new T.Group();
   try{
    const result=review(model.at(level,next));
    if(!result.ok)throw Error(result.errors.join(' ')||'Review geometry.');
    if(!result.difference.meaningful||primary!=null&&!primaryModelled(result.paths,primary))
     throw Error('Keep the primary reference feature active.');
    build(group,result.paths);
    const hit=sweepTest(T,group,result.paths,model.params.clearance).conflicts[0];
    if(hit)throw Error('Rotor clearance conflict near '+hit.other+'.');
    const canvas=element('canvas');
    canvas.setAttribute('aria-label',spec.name+' 3D concept');
    renderFrame(T,canvas,group,model.params,false,null,Number(rotate.value)*Math.PI/180);
    const q=result.checks.quad,stock=frameStock(result.paths,1);
    view.replaceChildren(canvas);
    facts.replaceChildren();
    function row(label,value){
     facts.append(element('dt',label),element('dd',value));
    }
    function metric(label,n,unit){
     row(label,Number.isFinite(n)?n.toFixed(1)+' '+unit:'Unverified');
    }
    metric('Rotor to body',result.checks.bodyGap,'mm');
    metric('Body length',q.shellLength,'mm');
    metric('Frame stock',stock.volume/1000,'cm³');
    metric('Stock vs baseline',100*(stock.volume/reference.volume-1),'%');
    metric('Raised material',formStock(group).volume/1000,'cm³');
    metric('Frame mass estimate',density>0?stock.g*density:null,'g');
    metric('Blade plan area',q.bladeArea/100,'cm²');
    row('Landing gear',gearNames[q.landing]);
    metric('Ground stance',q.stance,'mm');
    metric('CG support margin',q.supportMargin,'mm');
    const rows=result.paths.find(p=>p.skeleton).designRationale||[];
    const trace=element('details');trace.append(element('summary','Changes and tests'));
    for(const {chain} of rows)trace.append(element('p',[chain[3],chain[4],chain[6],chain[7]].filter(Boolean).join(' · ')));
    view.append(trace);
    weights=next;
    status.textContent='Geometry passed · '+model.params.clearance+' mm sweep allowance';
    status.style.color='#bcfa80';
    accepted={paths:result.paths,canvas,trace,status:status.textContent};
    pick.disabled=false;
   }catch(e){
    status.textContent=(view.childElementCount?'Kept last valid settings. ':'Blocked. ')+e.message;
    status.style.color='#ff9187';pick.disabled=!view.childElementCount;
   }finally{write();dispose(group)}
  }
  const full=model.at(level),initial=model.baseline;
  for(const [key,input] of fields){
   const shape=paths=>JSON.stringify(paths.filter(p=>key==='gear'?p.skeleton:familyOf(p)===key||key==='deck'&&p.spatial).map(p=>key==='gear'?[p.flexure,p.partDesign]:[p.pts,p.lab,p.morphology,p.spatial,key!=='body'&&p.partDesign]));
   if(shape(full.paths)===shape(initial)){
    input.disabled=true;
    input.parentElement.title='No compatible change for this reference or manual setting.';
   }
  }
  reset.onclick=()=>update(defaultsFor(name));
  pick.onclick=()=>select(name,{...weights});
  update(weights);
 }
}
