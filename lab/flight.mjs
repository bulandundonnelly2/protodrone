import {readQuadBudget} from './test-panel.mjs';
import {estimate,verificationNotice} from './flight-model.mjs';
import {makeView} from './flight-view.mjs';

const key='protodrone.flight.v1',fmt=v=>v==null?'Unavailable':typeof v==='number'?Number(v.toPrecision(3)).toLocaleString('en-GB',{maximumSignificantDigits:3}):String(v);
const scope=verificationNotice+' No measured aerodynamic coefficients, structural stress solver or flight controller model.';
const hints=['Illustrative airflow · nose to tail','Illustrative exposure colours · not surface pressure','Illustrative load trend · not stress analysis','Illustrative side gust · no dynamics prediction','Illustrative energy discharge · assumed power','Illustrative load ramp · not a rated payload'];
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function budgetRows(b){
 return [['Plain frame · calculated',fmt(b.plainFrame),'g'],['Frame · calculated',fmt(b.frame),'g'],['Relief · calculated',fmt(b.relief),'g'],['Equipment subtotal',fmt(b.equipment),'g'],['Design Checks mass',b.mass,'g'],
 ['Construction',b.kind,''],['Material density',b.density,'g/cm³'],['Shell share',b.shell,'%'],['Core infill',b.infill,'%'],
 ...b.components.map(([g,x,y],i)=>[['Motor set ×4 (each)','Battery','Body and cover','Electronics','Landing gear','Camera','Other'][i]+' · '+b.componentOrigins[i],g,'g'+(i?' at '+x+', '+y+' mm':'')]),
 ['Drive reference',b.drive||'Assumed or entered',''],['Pack reference',b.pack?'Tattu 4S 100C 3000 mAh 14.8 V':'Assumed or entered',''],...b.sources.map(url=>['Manufacturer',url,''])];
}
function rows(r){
 return [['Verification','ASSUMED & NOT VERIFIED',''],['Model version',r.version??'Legacy',''],['Design',r.title,''],['Recorded',r.date,''],['Aircraft',r.g.fixed?'Fixed wing':'Quadcopter',''],
 ['Span',r.g.span,'m'],['Front projection',r.g.front,'m²'],['Side projection',r.g.side,'m²'],
 ...r.fields.map(([id,label,unit])=>[label+(r.origins?' · '+r.origins[id]:''),r.inputs[id]??'Unverified',unit]),
 ...(r.budget?budgetRows(r.budget):[]),
 ...r.results.map(([label,v,u])=>[label+' · '+(v==null?'Unavailable':/endurance/i.test(label)&&r.ok===null?'Conditional estimate · unverified':'Estimate · unverified'),v??'Unavailable',u]),
 ['Interpretation',r.note,''],['Assumptions',r.method,''],['Limitations',scope,''],...(r.version<4||!r.version?[['Legacy warning','Saved using an older model. Re-run for the revised analytical method.','']]:[])];
}
function report(r){
 return '<!doctype html><meta charset="utf-8"><title>PROTODRONE | Flight report</title><style>body{max-width:780px;margin:30px auto;font:14px system-ui;color:#19302b}table{border-collapse:collapse;width:100%}td{border-bottom:1px solid #ddd;padding:5px}td:first-child{width:32%}img{width:100%;max-height:300px;object-fit:contain;background:#102522;print-color-adjust:exact}@media print{button{display:none}body{font-size:11px;margin:0}td{padding:3px}}</style><button onclick="window.print()">Print / Save PDF</button><h2>PROTODRONE / Virtual Testing Lab</h2><p style="background:#fff5da;color:#694600;padding:12px;font-weight:650;border:1px solid #dba349">'+escape(verificationNotice)+'</p><img alt="Simulation snapshot" src="'+escape(r.image)+'"><p>'+escape(r.caption)+'</p><table>'+rows(r).map(row=>'<tr>'+row.map(v=>'<td>'+escape(v)+'</td>').join('')+'</tr>').join('')+'</table>';
}
export async function openFlightLab(opts){
 const {fixed,wing,download,title}=opts;
 const dialog=document.createElement('dialog');dialog.id='flightLab';dialog.setAttribute('aria-label','Virtual Testing Lab');
 const root=document.createElement('div');
 dialog.append(root);
 const ui=root.attachShadow({mode:'open'}),$=id=>ui.getElementById(id);
 dialog.style.cssText='width:min(1250px,96vw);max-width:96vw;max-height:94dvh;overflow:auto;padding:0;margin:auto;background:#0d1c1b;color:#e6f4ef;border:1px solid #38534c;border-radius:16px';
 ui.innerHTML=`<style>
 *{box-sizing:border-box}section{font:14px/1.45 system-ui;padding:20px}header,footer,.row{display:flex;align-items:center;gap:9px;flex-wrap:wrap}header{justify-content:space-between;margin-bottom:12px}h2,p{margin:0}h2{font-size:23px;letter-spacing:-.6px}small,summary,label,p{color:#a5bbb6;font-size:12px}b{color:#c6f184;font:600 11px monospace;letter-spacing:1px}
 button,input,select{color:inherit;background:#162a28;border:1px solid #34504a;border-radius:7px;font:inherit;padding:8px 11px;cursor:pointer;max-width:100%}button:hover,button[aria-pressed=true]{border-color:#c6f184;color:#c6f184}button:disabled{opacity:.45;cursor:default}.primary,.primary:hover{background:#c6f184;color:#132322;font-weight:650}
 main{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:18px}.stage{position:relative;overflow:hidden;border:1px solid #34504a;border-radius:12px;background:radial-gradient(ellipse,#21464075,transparent 70%),linear-gradient(#32555042 1px,transparent 1px),linear-gradient(90deg,#32555042 1px,transparent 1px),#0a1819;background-size:auto,38px 38px,38px 38px,auto}
 canvas{width:100%;height:clamp(300px,45vh,520px);display:block;cursor:grab;touch-action:none}#legend,#pause,#drag{position:absolute;left:14px;top:14px;pointer-events:none;font:12px monospace;color:#a1ede3}#pause{left:auto;right:12px;pointer-events:auto;cursor:pointer}#drag{top:auto;bottom:12px;color:#99b6ac}
 #cards{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin:10px 0}#cards button{text-align:left;min-width:0}strong{display:block;font-size:19px;font-weight:550}
 form,.fields{display:grid;grid-template-columns:1fr 1fr;gap:9px}input{display:block;min-width:0;width:100%;margin-top:4px;font-size:15px;cursor:text}label{min-width:0}aside>*{margin-bottom:12px}form button{grid-column:1/-1}summary{cursor:pointer;color:#c6f184}#note{padding:11px;border-left:2px solid #b5eb89;background:#172c28;color:#def0e7}
 footer{border-top:1px solid #304541;padding-top:14px;margin-top:16px}#status{color:#ffce93;margin-top:8px}#saved{display:grid;gap:7px;margin-top:12px}article{border-top:1px solid #38534c;padding:10px 0;overflow-wrap:anywhere}article img{width:170px;vertical-align:middle;background:#142724}#title{overflow-wrap:anywhere}#extra{margin:9px 0}select{max-width:160px}
 @media(max-width:800px){main{grid-template-columns:1fr}section{padding:12px}#cards button{padding:7px;font-size:11px}strong{font-size:14px}#legend{max-width:65%}canvas{height:310px}}
 .disclaimer{padding:12px 14px;background:#352b1c;border:1px solid #ac803e;border-radius:9px;margin:0 0 16px;color:#ffdb9e;font-size:13px;line-height:1.5}.disclaimer strong{font-size:13px;letter-spacing:.6px;color:#ffdc9d;margin-bottom:4px}#cards small{color:#ffdb9e}#budget{color:#bfe4d8}#issue{color:#ffbc80}#issue:empty,#budget:empty{display:none}
 #confirm{display:block;margin:8px 0}#weighed{display:inline;width:auto;vertical-align:middle}label small{display:block;font-size:11px;color:#a9d6c8}#cards small{display:block}
 [hidden]{display:none!important}
 #test{min-height:44px;font-size:16px}#steps{display:grid;grid-template-columns:repeat(6,1fr);gap:5px;margin:15px 0}
 #steps span{border-top:3px solid #34504a;padding-top:8px;color:#a5bbb6;font-size:12px}
 #steps .done{border-color:#8bc9bd}#steps .now{color:#c6f184;border-color:#c6f184}
 #progress{height:4px;background:#c6f184;position:absolute;bottom:0;left:0;width:0}
 #skip{position:absolute;bottom:12px;right:12px}#legend{color:#c6f184;letter-spacing:.3px}
 @media(max-width:540px){#steps{grid-template-columns:repeat(3,1fr)}#drag{max-width:48%}}
 </style><section><header><div><b>PROTODRONE / 06</b><h2>Virtual Testing Lab</h2><p id="title"></p></div><div class="row"><button id="checks">Design checks · equipment</button><button id="close">Back to design ×</button></div></header>
 <div class="disclaimer" role="note"><strong>ASSUMED &amp; NOT VERIFIED</strong>These are simplified estimates, not physical test data or validated simulations. Visuals are illustrative. Do not use results to approve flight, safety or engineering performance.</div>
 <main><div><div class="stage"><canvas id="view" aria-label="Animated model, drag to rotate"></canvas><span id="legend">Measuring geometry…</span><button id="pause" hidden>Ⅱ Pause</button><span id="drag">Drag to orbit</span><button id="skip" hidden>Skip to results</button><div id="progress"></div></div><div id="steps"></div><div id="cards"></div><p id="detail"></p></div>
 <aside><b>TEST CONDITIONS</b><p id="geometry"></p><p id="budget"></p><p role="alert" id="issue"></p><form id="form"><button class="primary" id="test" disabled>Start test</button></form><label id="confirm"><input type="checkbox" id="weighed"> Base mass measured on a scale</label><p id="defaults"></p><p id="note" role="status"></p><p id="extra"></p><details><summary>Model assumptions</summary><p id="method"></p></details><p id="scope"></p></aside></main>
 <footer><button id="save" class="primary" disabled>Save run</button><button id="history">Saved runs</button><select id="format" aria-label="Export format"><option value="html">Printable report</option><option>CSV</option><option>JSON</option></select><button id="export" disabled>Export ↓</button><small>Saved in this browser</small></footer><p id="status" role="status"></p><div id="saved"></div></section>`;
 document.body.append(dialog);
 let view,run,mode=0,history=false;
 dialog.onclose=()=>{view?.destroy();opts.release?.();dialog.remove()};
 dialog.addEventListener('keydown',e=>e.stopPropagation());
 $('close').onclick=()=>dialog.close();
 $('checks').disabled=true;
 $('title').textContent=title+'  /  '+(opts.supported===false?'Experimental / uncalibrated concept':fixed?'Fixed wing':'Four-rotor model');
 $('scope').textContent=scope;
 dialog.showModal();
 try{view=await makeView(opts,$('view'))}catch(e){dialog.close();throw e}
 if(!dialog.open){view.destroy();return}
 const g=view.g;
 if(opts.supported===false){
  $('geometry').textContent='Visual preview only. This configuration has no supported analytical flight model, or physical scale/geometry is not established.';
  $('issue').textContent='Performance estimates unavailable. Use a generated conventional fixed wing or a quad with four recognised motor stations.';
  for(const id of ['checks','form','confirm','defaults','note','extra','method','steps','cards','pause','skip','save','history','format','export'])$(id).hidden=true;
  $('legend').textContent='PREVIEW ONLY · NOT VERIFIED';$('drag').textContent='Drag to orbit';$('detail').textContent='No numerical flight results are calculated for this concept.';return;
 }
 const fields=[
 ['speed','Airspeed','m/s',fixed?16:8,fixed?1:0,100],
 ['rho','Air density','kg/m³',1.225,.1,2],
 ['efficiency','Effective efficiency','%',fixed?65:58,1,100],
 ['aux','Electronics','W',5,0,1000],
 ['gust','Side gust','m/s',6,0,80],
 ['sideCd','Side drag coefficient','',1,.001,3],
 ['mass','Base mass','g',opts.mass||(fixed?480:850),1,100000],
 ['payload','Payload','g',0,0,50000],
 ['usable','Usable energy','Wh',36,.01,5000],
 ['thrust',fixed?'Continuous thrust at airspeed':'Total continuous thrust','N',fixed?'':(opts.thrust*4||''),.01,5000],
 ['reserve','Thrust held in reserve','%',20,0,95],
 ['cd',fixed?'Zero-lift Cd':'Drag coefficient','',fixed?.045:.95,.001,3],
 fixed?['area','Wing area','cm²',wing?.wingArea?+(wing.wingArea/100).toFixed(2):640,1,100000]:['diameter','Prop diameter','in',opts.diameter||5,.1,100],
 ...(fixed?[['cl','Maximum CL','',1.2,.1,4],['oswald','Span efficiency','',.8,.1,1]]:[])];
 let budget=null,invalid=false;
 const origins={},markers={},field=id=>$('form').elements.namedItem(id);
 function source(id,value){origins[id]=value;markers[id].textContent=value}
 for(const [id,label,unit,v,min,max] of fields){
  const el=document.createElement('label');el.textContent=label+(unit?' · '+unit:'');
  const input=document.createElement('input');Object.assign(input,{name:id,type:'number',min,max,step:'any',required:id!=='thrust',value:v});
  if(id==='thrust')input.placeholder='Unknown';
  markers[id]=document.createElement('small');
  el.append(input,markers[id]);$('form').insertBefore(el,$('form').lastElementChild);
 }
 $('geometry').textContent=fmt(g.span*1000)+' mm span · '+fmt(g.front*10000)+' cm² frontal area';
 for(const [id] of fields)source(id,'Assumed');
 if(fixed&&wing?.wingArea)source('area','From concept geometry');
 if(!fixed&&opts.diameter)source('diameter','From concept geometry');
 if(opts.mass)source('mass','Entered · unverified');
 if(!fixed&&opts.thrust)source('thrust','Entered · unverified');
 else source('thrust','Unverified');
 $('defaults').textContent='Base mass includes the battery. Usable energy excludes battery reserve. Coefficients, efficiency and the 20% example thrust reserve are editable assumptions, not recommendations. Enter continuous thrust at the chosen condition; every input and result is unverified by PROTODRONE.';
 $('geometry').textContent='Concept geometry · '+$('geometry').textContent;
 function syncBudget(){
  invalid=false;$('test').disabled=false;$('issue').textContent='';
  try{budget=fixed?null:readQuadBudget(opts.group)}
  catch(error){
   invalid=true;$('issue').textContent=error.message+' Review Design checks before testing.';
   $('budget').textContent='Mass unavailable';field('mass').value='';$('test').disabled=true;return;
  }
  $('checks').hidden=!budget;
  if(!budget)return;
  const b=budget;
  $('budget').textContent='Calculated · '+fmt(b.frame+b.relief)+' g structure + '+fmt(b.equipment)+' g equipment. '+b.kind+' · '+(b.drive||'Assumed or entered motor sets')+'. '+(b.pack?'Tattu 4S · 20% reserve.':'Check battery mass and energy.')+' Session settings.';
  const delta=b.frame-b.plainFrame;
  $('budget').textContent+=' Frame stock '+(Math.abs(delta)<.05?'matches plain frame.':fmt(Math.abs(delta))+' g '+(delta>0?'heavier':'lighter')+' than plain frame.');
  field('mass').value=b.mass;source('mass','Modelled · unverified');
  $('weighed').checked=false;
  if(b.energy||['Calculated · pack','From checks'].includes(origins.usable)){
   field('usable').value=b.energy||36;source('usable',b.pack?'Calculated · pack':b.energy?'From checks':'Assumed');
  }
  if(b.thrust||origins.thrust?.startsWith('From checks')||b.drive||b.pack){
   field('thrust').value=b.thrust?+(4*b.thrust).toFixed(4):'';
   source('thrust',b.thrust?'From checks · unverified':'Unverified');
  }
 }
 $('checks').onclick=()=>{
  const checks=document.getElementById('testPanel');
  checks.addEventListener('close',()=>{if(dialog.open){reset();syncBudget()}},{once:true});
  opts.checks();
 };
 $('weighed').onchange=()=>{
  if(run)reset();
  source('mass',$('weighed').checked?'Self-reported measurement · unverified':'Entered · unverified');
 };
 const method='Concept mesh dimensions assumed to be mm. Projected area is independent of display toggles; neither rotating propeller flow nor changes in attitude are resolved. Constant density, efficiency and power; default 36 Wh assumes 45 Wh with 20% held back. Gust is estimated independently with the entered side Cd. '+(fixed?'Steady level flight, parabolic drag polar, entered span efficiency and CLmax, uniform wing lift.':'Four equal independent rotor disks, ideal uniform inflow at the equivalent tilt and fixed frontal area. Effective efficiency approximates drive and rotor losses; blade profile losses and rotor interactions are not resolved, so endurance may be optimistic. Moment proxy uses longest centre-to-motor distance.')+' '+$('defaults').textContent;
 $('method').textContent=method;
 $('pause').onclick=()=>$('pause').textContent=view.toggle()?'Ⅱ Pause':'▷ Play';
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const phases=['Drag','Dynamic pressure','Load proxy','Side gust','Endurance','Payload'];
 const steps=phases.map((name,i)=>{
  const step=document.createElement('span');step.textContent='0'+(i+1)+' / '+name;$('steps').append(step);return step;
 });
 function controls(running){
  for(const input of $('form').querySelectorAll('input'))input.disabled=running;
  $('skip').hidden=!running;
  $('history').disabled=running;
  $('test').disabled=invalid;$('weighed').disabled=$('checks').disabled=running;
  $('test').textContent=running?'Stop test':run?'Run again':'Start test';
 }
 function reset(){
  view.idle();run=null;controls(false);
  $('pause').hidden=true;$('progress').style.width='0';
  $('steps').hidden=false;steps.forEach(step=>step.className='');
  $('save').disabled=$('export').disabled=true;
  $('legend').textContent='READY  /  Drag to inspect';
  $('drag').textContent='3D preview';
  $('detail').textContent='Start the test to watch all six stages. Readings appear at the end.';
  $('cards').replaceChildren();$('extra').textContent=$('status').textContent='';
  $('note').hidden=true;
 }
 function progress(n,fraction){
  $('progress').style.width=fraction*100+'%';
  if(n===mode)return;
  mode=n;
  $('legend').textContent='0'+(n+1)+' / 06   '+phases[n].toUpperCase();
  $('detail').textContent=hints[n];
  steps.forEach((step,i)=>step.className=i===n?'now':i<n?'done':'');
 }

 function select(n){
  mode=n;view.show(run,n,!reduced);$('pause').textContent=reduced?'▷ Play':'Ⅱ Pause';
  $('legend').textContent=hints[n];$('detail').textContent=run.results[n][3];
  [...$('cards').children].forEach((el,i)=>el.setAttribute('aria-pressed',i===n));
 }
 function start(){
  if(invalid)return;
  history=false;list();reset();
  const inputs=Object.fromEntries([...new FormData($('form'))].map(([name,v])=>[name,v===''?null:+v]));
  try{
   run={version:4,title,g,inputs,origins:{...origins},budget,fields:fields.map(f=>f.slice(0,3)),date:new Date().toISOString(),method,scope,...estimate(g,inputs)};
  }catch(error){$('status').textContent=error.message;return}
  mode=-1;controls(true);
  $('pause').hidden=false;$('pause').textContent='Ⅱ Pause';
  $('drag').textContent='Illustrative simulation';
  if(reduced){finish();return}
  $('view').scrollIntoView({block:'nearest'});
  view.start(run,progress,finish);
 }
 function finish(){
  controls(false);$('steps').hidden=true;$('note').hidden=false;
  $('progress').style.width='100%';$('drag').textContent='Illustrative replay · drag to orbit';
  $('cards').replaceChildren();
  run.results.slice(0,6).forEach(([label,v,u],i)=>{
   const btn=document.createElement('button');btn.textContent=label;
   const value=document.createElement('strong');value.textContent=fmt(v)+(v==null?'':' '+u);const tag=document.createElement('small');tag.textContent=v==null?'Unavailable · unverified':i===4&&run.ok===null?'Conditional · unverified':'Estimate · unverified';btn.append(value,tag);
   btn.onclick=()=>select(i);$('cards').append(btn);
  });
  $('note').textContent=run.note;$('note').style.borderColor='#ffad70';
  $('extra').textContent='Additional estimates · unverified · '+run.results.slice(6).map(([l,v,u])=>l+' '+fmt(v)+(v==null?'':' '+u)).join(' · ');
  $('status').textContent='';$('save').disabled=$('export').disabled=false;select(0);
  $('detail').textContent='Estimate complete. Select a reading to replay its illustrative stage.';
  $('cards').scrollIntoView({block:'nearest'});
 }
 $('form').oninput=e=>{
  if(run)reset();
  const id=e.target.name;
  if(id==='mass')$('weighed').checked=false;
  source(id,e.target.value?'Entered · unverified':'Unverified');
 };
 $('form').onsubmit=e=>{e.preventDefault();if(!$('skip').hidden)reset();else start()};
 $('skip').onclick=finish;
 reset();syncBudget();
 function snapshot(){
  const src=$('view'),c=document.createElement('canvas');c.width=720;c.height=720*src.height/src.width;
  const ctx=c.getContext('2d');ctx.fillStyle='#102522';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(src,0,0,c.width,c.height);
  return {...run,image:c.toDataURL('image/jpeg',.75),caption:hints[mode]};
 }
 function exportRun(r){
  const ext=$('format').value.toLowerCase();
  const csv=v=>'"'+String(typeof v==='string'&&/^[\s=+@-]/.test(v)?"'"+v:v).replaceAll('"','""')+'"';
  const data=ext==='html'?report(r):ext==='json'?JSON.stringify({...r,verification:'unverified',verificationNotice,scope,...(r.version<4||!r.version?{legacyWarning:'Older analytical model. Re-run for revised estimates.'}:{})},null,2):[['Parameter','Value','Unit'],...rows(r)].map(row=>row.map(csv).join(',')).join('\r\n');
  download(new Blob([data],{type:ext==='json'?'application/json':'text/'+ext}),'ProtoDrone-'+r.date.replace(/[:.]/g,'-')+'.'+ext);
 }
 $('export').onclick=()=>exportRun(snapshot());
 const read=()=>JSON.parse(localStorage.getItem(key)||'[]');
 function list(){
  $('saved').replaceChildren();$('history').textContent=history?'Hide saved runs':'Saved runs';if(!history)return;
  try{
   const data=read();
   if(!data.length)$('saved').textContent='No runs saved in this browser.';
   data.forEach(r=>{
    const article=document.createElement('article'),img=new Image(),name=document.createElement('h3'),details=document.createElement('details'),summary=document.createElement('summary');
    name.textContent=r.title+' · '+new Date(r.date).toLocaleString();
    img.src=r.image;img.alt=r.caption;summary.textContent='View all inputs and results';details.append(summary);
    for(const row of rows(r)){const p=document.createElement('p');p.textContent=row.join(' ');details.append(p)}
    const actions=document.createElement('div');actions.className='row';
    const summaryText=document.createElement('p');summaryText.textContent='ASSUMED & NOT VERIFIED · '+(r.version<4||!r.version?'Legacy estimate · re-run recommended · ':'')+r.results.slice(0,6).map(([l,v,u])=>l+' '+fmt(v)+(v==null?'':' '+u)).join(' · ');
    for(const [label,fn] of [['Export ↓',()=>exportRun(r)],['Delete',()=>{if(confirm('Delete this saved test run?')){const latest=read();localStorage.setItem(key,JSON.stringify(latest.filter(x=>x.date!==r.date)));list()}}]]){
     const b=document.createElement('button');b.textContent=label;b.onclick=fn;actions.append(b);
    }
    article.append(name,img,summaryText,actions,details);$('saved').append(article);
   });
  }catch{$('saved').textContent='Browser storage unavailable.'}
 }
 $('history').onclick=()=>{history=!history;list();if(history)$('saved').scrollIntoView({block:'nearest'})};
 $('save').onclick=()=>{
  try{const data=read();localStorage.setItem(key,JSON.stringify([snapshot(),...data.filter(r=>r.date!==run.date)]));$('status').textContent='Run saved in this browser.';list()}
  catch{$('status').textContent='Storage full or blocked. Export your run to keep a copy.'}
 };
}

