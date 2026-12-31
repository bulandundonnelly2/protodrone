import {formStock} from './form-language.mjs';
import {edgeLength} from './objective-studies.mjs';
import {fittings} from './part-design.mjs';
import {massBudget,driveReference,refs} from './aircraft-mass.mjs';
import {balance,sweepTest} from './test-lab.mjs';

const styles=`
#testPanel{background:#0d1a18;color:#deebe6;border:1px solid #39514c;border-radius:14px;margin:auto;width:min(1080px,96vw);box-sizing:border-box;max-height:94dvh;overflow:auto;padding:20px;font-size:14px}
#testPanel::backdrop{background:#000b}
#testPanel header,#testPanel .tl-row{display:flex;align-items:center;justify-content:space-between;gap:10px}
#testPanel header{position:static;height:auto;padding:0 0 14px;background:none}
#testPanel h2,#testPanel h3,#testPanel p{margin:0}
#testPanel .tl-disclaimer{color:#ffdb9e;background:#352b1c;border:1px solid #ac803e;border-radius:8px;padding:10px 12px;margin:0 0 12px}#testPanel h3,#testPanel summary{font-size:14px;color:#c3f686;padding:10px 0}
#testPanel p,#testPanel small{font-size:13px;line-height:1.45;color:#aec4bc}
#testPanel .tl-grid{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(335px,1fr);gap:20px}
#testPanel .tl-screen{background:linear-gradient(#20312f55 1px,transparent 1px),linear-gradient(90deg,#20312f55 1px,transparent 1px),#071412;background-size:24px 24px;border:1px solid #263e39;border-radius:9px;padding:10px}
#testPanel svg{width:100%;height:clamp(250px,40vh,420px);display:block}
#testPanel .tl-fields{display:grid;grid-template-columns:1.55fr repeat(3,1fr);gap:5px;align-items:center;font-size:12px}
#testPanel input,#testPanel select{min-width:0;width:100%;height:34px;font-size:14px;box-sizing:border-box}
#testPanel .tl-pair{display:grid;grid-template-columns:1.6fr 1fr;gap:8px;margin-top:8px}
#testPanel .tl-pair label{display:grid;gap:4px;font-size:12px}
#testPanel .tl-result{padding:10px 0;border-bottom:1px solid #2c423e}
#testPanel strong{color:#c5f68a}#testPanel [data-flag="warn"]{color:#ffd17c}#testPanel [data-flag="fail"]{color:#ff8981}
#testPanel .tl-table{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}
#testPanel :is(td,th){padding:6px 3px;text-align:right;border-bottom:1px solid #283930}
#testPanel :is(td,th):first-child{text-align:left}
#testPanel a{color:#b3e7f5}#testPanel input:read-only{opacity:.8}#testPanel td:last-child{color:#c4f68b}
@media(max-width:820px){#testPanel .tl-grid{grid-template-columns:1fr}#testPanel{padding:12px}}
`;
const template=`
<header><h2 id="tlHeading">06 / DESIGN CHECKS</h2><button id="tlClose">Back to design ×</button></header>
<p class="tl-disclaimer"><b>ASSUMED &amp; NOT VERIFIED</b> · Geometry checks and calculations use concept geometry and assumed or supplied inputs. They are not physical tests, flight validation or safety approval.</p>
<p id="tlMessage" role="status"></p>
<div class="tl-grid" id="tlGrid">
<section>
<div class="tl-screen">
<div class="tl-row"><strong id="tlTitle"></strong><button id="tlCompare" aria-pressed="false">Show plain frame</button></div>
<svg id="tlPlan" viewBox="0 0 900 700" role="img" aria-label="Plan view with swept rotors, motor loads and centre of gravity"></svg>
<p>Green · linked geometry &nbsp; + Blue · centre of gravity &nbsp; Red · review</p>
</div>
<div id="tlReport" aria-live="polite"></div>
</section>
<section>
<h3>01 / Frame material</h3>
<div class="tl-pair"><label>Material<select id="tlStock"><option value="1.24">Prusament PLA</option><option value="1.27">Prusament PETG V0</option><option value="custom">Custom</option></select></label>
<label>Density · g/cm³<input id="tlDensity" type="number" min="0.001" step="any" value="1.24"></label></div>
<div class="tl-pair"><label>Construction<select id="tlPrint"><option value="solid">Solid stock</option><option value="print">Printed · infill</option><option value="hollow">Hollow · shell only</option></select></label><label>Core infill · %<input id="tlInfill" type="number" min="0" max="100" value="20" disabled></label></div>
<label id="tlShellRow" hidden>Solid shell share of volume · %<input id="tlShell" type="number" min="0" max="100" value="25"></label>
<p id="tlFraction"></p>
<h3>02 / Equipment assumptions</h3>
<details><summary>Manufacturer references</summary>
<p>For mass and energy comparisons only. Verify fit, voltage, prop rotation and continuous thrust separately.</p>
<div class="tl-pair"><label>Motor and propeller<select id="tlDrive"><option value="">Manual motor set</option><option value="ref">MN2212 KV780 + APC MR</option></select></label><label>Mount · g<input type="number" id="tlMount" min="0" value="5" disabled></label></div>
<p id="tlDriveInfo"></p>
<label>Battery<select id="tlPack"><option value="">Manual battery</option><option value="tattu">Tattu 4S 100C 3000 mAh · 14.8 V · 290 g</option></select></label>
<p>Pack estimate ±5 g · 44.4 Wh nominal · 35.52 Wh usable with 20% reserve. Check the 107 × 35 × 39 mm envelope.</p>
<p><a href="${refs.motor}" target="_blank" rel="noopener">Motor data</a> · <a id="tlProp" target="_blank" rel="noopener">APC data</a> · <a href="${refs.pack}" target="_blank" rel="noopener">Tattu data</a></p>
</details>
<p>Example values. Replace with measured masses and locations. Motor set means one motor, mount and propeller at each of four stations.</p>
<div class="tl-fields" id="tlInputs"><span>Component</span><span>Mass · g</span><span>X · mm</span><span>Y · mm</span></div>
<div class="tl-pair"><label>Continuous thrust each · N<input id="tlThrust" type="number" min="0" step="any" placeholder="Unknown"></label><label>Rotor margin · mm<input id="tlGap" readonly></label></div>
<div class="tl-pair"><label>Usable battery · Wh<input id="tlEnergy" type="number" min="0" step="any" placeholder="After reserve"></label><label>Current design power · W<input id="tlPower" type="number" min="0" step="any" placeholder="Measured mean"></label></div>
<p>Enter body and drive masses without the added relief. Its volume uses the same effective density as the frame. Include paint, seals, fasteners and trim in Other. Endurance assumes constant average power for the current configuration.</p>
<p>Origin at frame centre. +X right, +Y up. X and Y specify mass centres only. They do not move the actual parts.</p>
<h3>03 / Same equipment, same layout</h3>
<table class="tl-table"><thead><tr><th>Estimate</th><th>Plain</th><th>Design</th></tr></thead><tbody id="tlNumbers"></tbody></table>
<p id="tlDelta"></p>
<details><summary>Assumptions and limits</summary>
<p>Nominal frame stock includes arms, rails and bridges, less cut-outs and hollow cores. It ignores bevels, manufacturing tolerances, joint overlaps and local variations in print density. Enter all other mass, including fasteners and guards. Each material applies to both frames. Density references are the Prusament PLA and PETG V0 data sheets.</p>
<p>Static level hover assumes vertical shafts and equal torque-to-thrust ratios. Use measured continuous thrust for the actual motor, battery and blade combination. These settings apply across quads in this tab until reload. Recheck hardware for each design. A centre-of-gravity estimate cannot verify manoeuvrability.</p>
<p>The rotor check uses a conservative full cylinder spanning blade heights, expanded radially and vertically for the margin. It checks the generated solid triangles and other rotors, excluding each rotor’s own shaft. Deflection, wiring, motion, internal fit, strength, fatigue, noise and flight performance need separate validation.</p>
</details>
</section></div>`;

// The studio installs one panel. Read live fields and rebuild against current
// paths on every lab entry, even if Design Checks has never been opened.
export let readQuadBudget=()=>null;
export function installTestPanel({getPaths,baseline,build,inspect,shape,el}){
 const dialog=document.createElement('dialog'),style=document.createElement('style');
 style.textContent=styles;document.head.append(style);
 dialog.id='testPanel';dialog.setAttribute('aria-labelledby','tlHeading');dialog.innerHTML=template;document.body.append(dialog);
 const $=k=>dialog.querySelector('#tl'+k);
 const text=(tag,s)=>{const e=document.createElement(tag);e.textContent=s;return e};
 const items=[['Motor set',65],['Battery',350,0,0],['Body + cover',130,0,0],['Electronics',45,0,0],['Landing gear',55,0,0],['Camera',45,0,-65],['Other',20,0,0]];
 const inputs=items.map(([label,...values])=>{
  $('Inputs').append(text('span',label));
  const fields=values.map((v,i)=>{
   const field=document.createElement('input');field.type='number';field.step='any';field.value=v;
   if(i===0)field.min=0;
   field.setAttribute('aria-label',label+' '+['grams','X mm','Y mm'][i]);$('Inputs').append(field);return field;
  });
  if(fields.length===1)$('Inputs').append(text('span','× 4'),text('span','on axes'));
  return fields;
 });
 let cases=[],which=1,ticket=0;
 const fmt=(v,n=1)=>Number.isFinite(v)?Number(v.toFixed(n)).toFixed(n):'—';
 function settings(paths){
  const diameter=paths.find(p=>p.skeleton?.diameter)?.skeleton.diameter;
  const drive=$('Drive').value?driveReference(diameter,$('Mount').valueAsNumber):null;
  const pack=!!$('Pack').value,kind=$('Print').value;
  const components=inputs.map(fields=>fields.map(f=>f.valueAsNumber));
  if(drive)components[0][0]=drive.mass;
  if(pack)components[1][0]=290;
  return {density:$('Density').valueAsNumber,kind,diameter,drive,pack,components,
   shell:kind==='solid'?100:$('Shell').valueAsNumber,
   infill:kind==='solid'?100:kind==='hollow'?0:$('Infill').valueAsNumber};
 }
 readQuadBudget=group=>{
  const paths=getPaths();
  if(!paths.some(p=>p.skeleton?.diameter))return null;
  if(paths.filter(p=>p.skeleton).length!==1)throw Error('Test one aircraft at a time.');
  const config=settings(paths),budget=massBudget(paths,formStock(group),config);
  const plain=massBudget(baseline(paths.find(p=>p.skeleton).skeleton),{volume:0},config);
  const componentOrigins=inputs.map((row,i)=>i===0&&config.drive?'Calculated':i===1&&config.pack?'Manufacturer':row[0].valueAsNumber===items[i][1]?'Assumed':'Entered');
  const {density,kind,shell,infill,components,drive,pack,diameter}=config;
  const energy=pack?35.52:$('Energy').valueAsNumber,thrust=$('Thrust').valueAsNumber;
  if($('Energy').value&&!(energy>0)||$('Thrust').value&&!(thrust>0))throw Error('Check battery energy and thrust.');
  return {plainFrame:plain.stock.g,componentOrigins,mass:+budget.total.toFixed(2),frame:budget.stock.g,relief:budget.relief.g,equipment:budget.equipment,
   kind,density,shell,infill,components,pack,drive:drive?.description,energy:energy>0?energy:null,thrust:thrust>0?thrust:null,
   sources:[...(drive?[refs.motor,refs.prop(diameter)]:[]),...(pack?[refs.pack]:[])]};
 };
 function syncFields(){
  const kind=$('Print').value,drive=!!$('Drive').value,pack=!!$('Pack').value;
  $('ShellRow').hidden=kind==='solid';$('Infill').disabled=kind!=='print';
  $('Mount').disabled=!drive;inputs[0][0].readOnly=drive;inputs[1][0].readOnly=pack;$('Energy').readOnly=pack;
  const config=settings(cases[1].paths);
  inputs.forEach((row,i)=>{
   const label=row[0].previousElementSibling;
   label.textContent=items[i][0];
   label.append(document.createElement('br'),text('small',i===0&&drive?'Calculated':i===1&&pack?'Manufacturer':row[0].valueAsNumber===items[i][1]?'Assumed':'Entered'));
  });
  $('Prop').href=refs.prop(config.diameter);
  $('DriveInfo').textContent=config.drive?.description||'Manual mass includes propeller, mount and motor.';
  if(drive)inputs[0][0].value=config.drive.mass;
  if(pack){inputs[1][0].value=290;$('Energy').value=35.52}
  const fill=config.shell+(100-config.shell)*config.infill/100;
  $('Fraction').textContent=kind==='solid'?'Calculated using full density after modelled voids.':'Estimated material fraction '+fmt(fill)+'%. Shell share includes walls and top/bottom layers. Use a slicer estimate. Modelled voids are already excluded.';
 }
 function run(sample){
  const config=settings(sample.paths);
  const {stock,relief}=massBudget(sample.paths,sample.extra,config);
  const [drive,...rows]=config.components;
  const motors=sample.quad.motors;
  const payload=rows.map(([g,x,y])=>({g,x,y}));
  const g=drive[0],thrust=$('Thrust').valueAsNumber;
  if($('Thrust').value&&!(thrust>0))throw Error('Enter positive continuous thrust or leave it blank.');
  if(!(g>0&&payload[0].g>0))throw Error('Enter positive motor and battery masses.');

  const energy=$('Energy').valueAsNumber,power=$('Power').valueAsNumber;
  const minutes=sample===cases[1]&&energy>0&&power>0?60*energy/power:null;
  const result=balance(stock,motors,[...motors.map(m=>({...m,g})),...payload,relief],thrust);
  const report=inspect(sample.paths,{mass:result.mass,x:result.x,y:result.y,thrust:thrust>0?thrust:undefined,density:$('Density').valueAsNumber});
  return {...sample,...result,stock,relief,minutes,errors:report.errors,support:report.checks.quad?.supportMargin};
 }
 function paint(s){
  const svg=$('Plan');svg.replaceChildren();
  const red=new Set([...s.hits,...s.margin].flatMap(h=>h.ids));
  const label=(x,y,t,color)=>{const a=el('text',{x,y,fill:color,'font-size':23,'font-weight':700,'text-anchor':'middle',stroke:'#091616','stroke-width':6,'paint-order':'stroke'});a.textContent=t;svg.append(a)};
  for(const p of s.paths)if(p.lab?.kind!=='sweep'){
   const linked=p.inspirationKeys?.length||p.savedFrom||p.savedGear;
   svg.append(shape({...p,weight:linked?3:2},red.has(p.id)?'#ff746f':linked?'#beff78':'#95ada6'));
  }
  for(const f of fittings(s.paths))if(f.knees){
   const stroke=red.has(s.paths.find(p=>p.skeleton)?.id)?'#ff746f':'#beff78';
   f.knees.forEach(([cx,cy],i)=>{
    const points=[f.q[i?3:0],[cx,cy],f.q[i?2:1]].map(q=>q.slice(0,2).join(',')).join(' ');
    svg.append(el('polyline',{points,stroke,fill:'none','stroke-width':4}),el('circle',{cx,cy,r:6,stroke,fill:'#203632'}));
   });
  }
  s.disks.forEach((d,i)=>{
   const alert=s.hits.some(h=>h.motor===d.key||h.other===d.key),warn=s.margin.some(h=>h.motor===d.key||h.other===d.key);
   const color=alert?'#ff746f':warn?'#ffcc74':'#a4cabe',cx=450+d.x,cy=350-d.y;
   svg.append(el('circle',{cx,cy,r:d.r,fill:color+'0d',stroke:color,'stroke-width':3}));
   label(cx,cy+48,'M'+(i+1)+(s.loads.length?'  '+fmt(s.loads[i],2)+' N':''),s.loads[i]>$('Thrust').valueAsNumber||s.loads[i]<0?'#ff746f':color);
  });
  const x=450+s.x,y=350-s.y;
  svg.append(el('circle',{cx:x,cy:y,r:16,fill:'#0c2638',stroke:'#70ceff','stroke-width':3}),el('path',{d:'M'+(x-25)+' '+y+'h50M'+x+' '+(y-25)+'v50',stroke:'#70ceff','stroke-width':3}));
 }
 function render(){
  if(!cases.length)return;
  $('Report').replaceChildren();$('Numbers').replaceChildren();$('Delta').textContent='';$('Plan').replaceChildren();
  const row=(label,message,flag='')=>{
   const p=text('div','');p.className='tl-result';const title=text('strong',label);title.dataset.flag=flag;
   p.append(title,text('p',message));$('Report').append(p);
  };
  try{
   syncFields();
   const both=cases.map(run),s=both[which];
   $('Title').textContent=s.quad.architecture+' / '+(which?'Current design':'Plain frame');
   $('Compare').textContent=which?'Show plain frame':'Show design';$('Compare').setAttribute('aria-pressed',String(!which));
   paint(s);
   const issues=s.hits.length?s.hits:s.margin;
   const info=[...new Set(issues.map(v=>v.motor.replace('motor','M')+' · '+v.other))].join(', ');
   row(s.hits.length?'Possible rotor interference':s.margin.length?'Rotor margin entered':'Rotor sweep clear in model',info||'No intersections found within the selected margin.',s.hits.length?'fail':s.margin.length?'warn':'');
   row(s.possible===null?'Hover unverified':!s.possible?'Static hover infeasible':s.reserve<1e-6||Math.min(...s.loads)<1e-6?'Hover at limit':'Static hover possible under assumptions',
    s.possible===null?'Enter continuous thrust for the fitted propeller to calculate reserve.':'Least motor headroom '+fmt(s.reserve,2)+' N. Control authority remains unverified.',s.possible===false?'fail':s.possible===null||s.reserve<1e-6||Math.min(...s.loads)<1e-6?'warn':'');
   row('Balance offset',fmt(Math.hypot(s.x,s.y))+' mm from the four-axis centre. Confirm the loaded CG and control reserve.');
   row('Hardware checks required','Verify vibration, stiffness, cooling, lid access, camera and sensor views. Keep conductive finishes clear of GPS and antenna paths. Radio performance is unverified.','warn');
   if(s.errors.length)row('Review engineering checks',s.errors.join(' '),'fail');
   row('What the comparison measures','Yaw inertia covers frame stock around the plan origin. Motors, payload and hardware are excluded. Stance measures ground support. Blade edge length alone cannot predict noise.');
   const aero=s.quad.fairing;
   if(aero){
    row('Arms vs straight spars',fmt(aero.stockDelta,1)+'% nominal stock · '+fmt(aero.projectionDelta,1)+'% arm area under rotor discs. Same motor positions. Excludes rails, hardware and joints.');
    row('Aerodynamics unverified','Plan half-angles of '+fmt(aero.front,1)+'° at the nose and '+fmt(aero.rear,1)+'° at the tail. Compare drag at equal speed and attitude, power at equal thrust, and spar deflection under matched loads.','warn');
   }
   for(const [name,value] of [['Total mass · calculated',r=>fmt(r.mass)+' g'],['Uncut members',r=>fmt(r.stock.gross)+' g'],['Side braces',r=>fmt(r.stock.rails)+' g'],['Material removed',r=>fmt(-r.stock.removed)+' g'],['Frame stock',r=>fmt(r.stock.g)+' g'],['Frame yaw inertia · g·m²',r=>fmt(r.stock.yawInertia,2)],['Mean blade leading edge · mm',r=>fmt(edgeLength(r.paths),1)],['Ground stance · mm',r=>fmt(r.quad.stance,1)],['Added relief',r=>fmt(r.relief.g)+' g'],['Energy budget · min',r=>r.minutes===null?'Unverified':fmt(r.minutes)],['CG X / Y · mm',r=>fmt(r.x)+' / '+fmt(r.y)],['Support margin · mm',r=>fmt(r.support)],['Thrust / weight',r=>fmt(r.ratio,2)],['Peak hover load · N',r=>fmt(r.loads.length?Math.max(...r.loads):null,2)]]){
    const tr=text('tr','');tr.append(text('td',name),...both.map(v=>text('td',value(v))));$('Numbers').append(tr);
   }
   const diff=both[1].stock.g-both[0].stock.g;
   $('Delta').textContent=Math.abs(diff)<.05?'Same estimated frame stock.':fmt(Math.abs(diff))+' g '+(diff<0?'less':'more')+' frame stock than the plain frame. Strength has not been compared.';
  }catch(e){row('Check inputs',e.message,'warn')}
 }
 $('Close').onclick=()=>dialog.close();
 dialog.onkeydown=e=>e.stopPropagation();
 dialog.onclose=()=>{ticket++;cases=[]};
 $('Compare').onclick=()=>{which=1-which;render()};
 dialog.oninput=e=>{
  if(e.target===$('Drive')||e.target===$('Pack')){
   $('Thrust').value='';$('Power').value='';
   if(e.target===$('Pack')&&!e.target.value){inputs[1][0].value=items[1][1];$('Energy').value=''}
   if(e.target===$('Drive')&&!e.target.value)inputs[0][0].value=items[0][1];
  }
  if(e.target!==$('Power'))$('Power').value='';
  if(e.target===$('Stock')&&e.target.value!=='custom')$('Density').value=e.target.value;
  if(e.target===$('Density'))$('Stock').value='custom';
  render();
 };
 return async()=>{
  const current=++ticket;cases=[];which=1;
  $('Grid').hidden=true;$('Grid').style.display='none';$('Message').textContent='Building both test models…';dialog.showModal();
  try{
   await new Promise(resolve=>setTimeout(resolve,30));
   const paths=getPaths(),spec=paths.find(p=>p.skeleton)?.skeleton;
   if(!spec)throw Error('Generate a quadcopter sketch or insert a quad from setup to run these tests.');
   if(paths.filter(p=>p.skeleton).length!==1)throw Error('Test one quadcopter at a time.');
   $('Power').value='';
   $('Gap').value=spec.clearance;
   $('Drive').disabled=![9,10].includes(spec.diameter);
   if($('Drive').disabled)$('Drive').value='';
   const samples=[];
   for(const list of [baseline(spec),paths]){
    const quad=inspect(list,{}).checks.quad;
    if(quad?.motors?.length!==4)throw Error('Restore four motor stations before testing.');
    const {T,group,dispose}=await build(list);
    try{
     const {disks,conflicts:hits}=sweepTest(T,group,list,0);
     const margin=sweepTest(T,group,list,spec.clearance).conflicts;
     samples.push({paths:list,quad,disks,hits,margin,extra:formStock(group)});
    }finally{dispose()}
   }
   if(current!==ticket)return;
   if(JSON.stringify(getPaths())!==JSON.stringify(paths))throw Error('Your design changed. Reopen Test Lab to refresh both models.');
   cases=samples;$('Grid').hidden=false;$('Grid').style.display='';
   $('Message').textContent='Estimated from geometry and assumed or supplied inputs; not verified. Changes carry into the flight lab for this session.';render();
  }catch(e){if(current===ticket)$('Message').textContent=e.message}
 };
}
