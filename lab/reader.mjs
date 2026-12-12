import {icon,link,credit} from './layout.mjs';
import {parameters} from './geometry.mjs';
import {studies} from './studies.mjs';
import {plan} from './viewer.mjs';
import {defaults,stockLimits,flatStock} from './engineering.mjs';
import {inputsPanel,displayAero,methods,coefficientsCSV,csvLabel,download} from './analysis.mjs';

const $=id=>document.getElementById('pd'+id);
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const papers=s=>'<div class="pd-links">'+s.papers.map(([title,doi])=>link('https://doi.org/'+doi,title)).join('')+'</div>';
function reference(s){
  return `<figure><img src="${s.photo}" alt="${s.alt}"><figcaption>${credit(s)}</figcaption></figure>`;
}
function evidence(s){
  return `<h3>What researchers found</h3><p>${s.evidence}</p>
    <h3>What the drone borrows</h3><p>${s.transfer}</p>
    <h3>Where the analogy breaks</h3><p>${s.limit}</p>${papers(s)}`;
}
function experiment(s){
  return `<h3>${s.name} · ${s.part}</h3>
  <p>${s.proposal}</p><p><b>Comparison</b> &nbsp; ${s.test}</p>
  <p><b>Decision rule</b> &nbsp; ${s.decision}</p>`;
}
function drawings(d,k){
  const s=studies[k];
  return `<div class="pd-compare">
    <div class="pd-technical"><span class="pd-mono">Baseline</span>
    ${plan(d.original,{detail:s.detail,id:'original-'+k,title:'Baseline component'})}</div>
    <div class="pd-technical"><span class="pd-mono">${s.part}</span>
    ${plan(d.geometry,{detail:s.detail,id:'study-'+k,title:'Modified component'})}</div>
  </div>`;
}
function measures(d,k){
  return `<table><thead><tr><th>Geometry</th><th>Baseline</th><th>Study</th><th>Change</th></tr></thead>
  <tbody>${d.measures[k].map(([name,v,u],i)=>{
    const b=d.baseline[k][i][1], diff=v-b;
    return `<tr><td>${name} (${u})</td><td>${b.toFixed(2)}</td><td>${v.toFixed(2)}</td><td>${diff>0?'+':''}${diff.toFixed(2)}${u==='%'?' pp':''}</td></tr>`;
  }).join('')}</tbody></table>`;
}
function sensitivity(d) {
  if(!d.traits.dragonfly&&!d.traits.honeycomb)return '';
  const {inputs,stock}=d.state;
  const v=flatStock(inputs,stock,d.baseline,d.measures);
  const summary=!v.plausible?'The solid blanks alone exceed or equal the all-up mass. Revise the material assumptions.':
    v.power===null?'The rotor discs overlap or touch. Power comparison unavailable.':
    'If the airframe lost only this mass, the ideal induced hover power would change from <b>'+v.control.toFixed(2)+' W to '+v.power.toFixed(2)+' W</b> at the same disc area.';
  return `<p>At ${stock.thickness} mm thickness and ${stock.density} g/cm³ density, cutting the openings removes <b>${v.removed.toFixed(1)} g</b> from ${v.original.toFixed(1)} g of flat stock. ${summary}</p>
    <p>Assume four flat arms and one top panel with equal thickness. Multiply removed plan area by thickness and density. The scenario treats ${inputs.mass} g as the solid baseline and holds all other parts fixed. It ignores bevels, reinforcements and stiffness. The 3D concept uses illustrative depths. The main hover comparison keeps mass fixed.</p>`;
}
function stockControls(d){
  return `<details id="pdStock"><summary>How could removing material affect hover power?</summary>
    <div class="pd-stock-controls">${Object.entries(stockLimits).map(([key,[min,max,step]])=>
    `<div class="pd-param"><label for="pdStock-${key}">${key==='thickness'?'Sheet thickness':'Material density'}<output for="pdStock-${key}"></output></label>
    <input id="pdStock-${key}" data-stock="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${d.state.stock[key]}"></div>`).join('')}</div>
    <div id="pdSensitivity">${sensitivity(d)}</div></details>`;
}

function studyDocument(d){
  const {state,definitions}=d;
  const name=definitions.map(({study:s})=>s.name).join(' + ');
  const title='ProtoDrone · '+name;
  const styles=`
    *{box-sizing:border-box}body{font:15px/1.55 system-ui;color:#162625;max-width:900px;margin:40px auto;padding:0 24px 64px}
    h1,h2,h3{letter-spacing:-.03em}h1{font-size:36px}h3{margin-bottom:4px}p{margin:6px 0 14px}
    section{border-top:1px solid #acb8b2;margin-top:26px;break-before:page}
    a{color:#187053;text-decoration:underline}svg.pd-icon{display:none}.pd-links{display:flex;flex-wrap:wrap;gap:15px;font-size:14px}
    .pd-technical,.pd-chart{background:#17201f;color:white;padding:16px;border-radius:10px;text-align:center;break-inside:avoid;print-color-adjust:exact;-webkit-print-color-adjust:exact}
    .pd-plan{width:100%;height:155px;display:block}.hero .pd-plan{height:350px}.pd-chart svg{width:100%;max-width:560px}
    .pd-compare,.pd-stats{display:grid;grid-template-columns:1fr 1fr;gap:12px}.pd-stats{grid-template-columns:repeat(3,1fr);margin:16px 0}
    .pd-stat strong,.pd-stat span{display:block}.pd-stat{border-top:1px solid #aabbb9;padding:8px}.pd-stat strong{font-size:20px}
    .pd-legend{display:flex;gap:20px;justify-content:center;font-size:13px}.pd-legend span:first-child{color:#bff97c}.pd-legend span:nth-child(2){color:#ffcf89}
    .pd-warning{padding:10px;background:#fff0cb;color:#703e13}.pd-formula{font:14px/1.6 monospace}table{border-collapse:collapse;width:100%;margin:10px 0}
    td,th{border-bottom:1px solid #acb8b2;text-align:right;padding:7px}td:first-child,th:first-child{text-align:left}
    @media print{body{font-size:11pt;margin:0}h3{break-after:avoid}table,.pd-stats,.pd-compare{break-inside:avoid}a[href^="https://doi.org"]::after{content:" (" attr(href) ")"}}
  `;
  const sections=definitions.map(({key:k,study:s})=>`<section><h2>${s.name} / ${s.part}</h2>
    <p><i>${s.latin}</i> · ${parameters[k].label} ${state.values[k]}${parameters[k].unit}</p>
    ${drawings(d,k)}${measures(d,k)}<p>${s.metric}</p>${evidence(s)}${experiment(s)}
    <small>Reference · ${credit(s)}</small></section>`).join('');
  const html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title>
    <style>${styles}</style><body><b>PROTODRONE &nbsp; / &nbsp; BIOMIMICRY LAB</b>
    <h1>${name}</h1><p>Concept review · ${new Date().toISOString().slice(0,10)} · Unvalidated design hypotheses</p>
    <div class="pd-technical hero">${plan(d.geometry)}</div><p>Initial lab geometry in millimetres. Dashed circles represent rotor sweeps. Component views are scaled to fit. Changes are absolute differences and pp denotes percentage points. Subsequent studio edits are outside this review.</p>
    <p>Compare each adaptation in isolation before testing a combined design. Set acceptance limits in advance. Log variation between repeats and instrument uncertainty.</p>
    ${state.notes?'<h3>Team notes</h3><p style="white-space:pre-wrap">'+esc(state.notes)+'</p>':''}
    ${sections}<section><h2>Hover analysis</h2>${sensitivity(d)?'<h3>Flat-stock sensitivity</h3>'+sensitivity(d):''}<p>${state.inputs.mass} g · ${state.inputs.diameter} in · ${state.inputs.rpm} rpm · ${state.inputs.density} kg/m³ · ${state.inputs.spacing} mm fore–aft spacing · 340 mm transverse</p>
    ${displayAero(d)}${methods(d)}</section></body></html>`;
  download(html,'text/html;charset=utf-8','ProtoDrone-'+state.focus+'-study.html');
}

export function reader({state,data,changed,fill}){
  const dialog=$('Reader'),page=$('Page'),tabs=dialog.querySelector('.pd-tabs');
  const headings={evidence:'Biological evidence',geometry:'Compare geometry',aero:'Hover analysis',test:'Plan a comparison',help:'From nature to a drone',photo:'Reference photograph'};
  function geometry(){
    const d=data();
    page.innerHTML=d.definitions.map(({key:k,study:s})=>{
      const p=parameters[k];
      return `<section class="pd-component"><div class="pd-titleline"><h3>${s.name} · ${s.part}</h3><span class="pd-mono">Plan geometry</span></div>
        <div id="pdCompare-${k}">${drawings(d,k)}</div>
        <div class="pd-param"><label for="pdAdjust-${k}">${p.label}<output for="pdAdjust-${k}">${state.values[k]}${p.unit}</output></label>
        <input id="pdAdjust-${k}" data-adjust="${k}" type="range" min="${p.min}" max="${p.max}" step="${p.step}" value="${state.values[k]}"></div>
        <div id="pdMetrics-${k}">${measures(d,k)}</div><p>${s.metric}</p></section>`;
    }).join('')+`<p>Each view is scaled to fit. Changes are absolute differences. The unit pp means percentage points. These calculations describe the initial lab geometry before freehand edits.</p>
    ${sensitivity(d)?stockControls(d):''}
    <button class="pd-primary" data-read="aero">Review hover conditions ${icon('arrow')}</button>`;
    for(const el of page.querySelectorAll('[data-stock]')){
      const k=el.dataset.stock;
      const update=()=>{
        state.stock[k]=+el.value;fill(el);
        el.parentElement.querySelector('output').textContent=el.value+(k==='density'?' g/cm³':' mm');
        $('Sensitivity').innerHTML=sensitivity(data());
      };
      el.oninput=update;update();
    }
    for(const el of page.querySelectorAll('[data-adjust]')){
      const k=el.dataset.adjust;
      fill(el);
      el.oninput=()=>{
        state.values[k]=+el.value;fill(el);changed();
        el.parentElement.querySelector('output').textContent=el.value+parameters[k].unit;
        $('Compare-'+k).innerHTML=drawings(data(),k);$('Metrics-'+k).innerHTML=measures(data(),k);
        if($('Sensitivity'))$('Sensitivity').innerHTML=sensitivity(data());
      };
    }
  }
  function analysis(){
    page.innerHTML=`<div class="pd-analysis">${inputsPanel(state.inputs)}<div id="pdResults"></div></div>
       <div class="pd-modelbar"><button id="pdCsv">${csvLabel}</button><span>Static data · unmodified reference only</span></div>
       <details id="pdMethod"><summary>Equations, assumptions & sources</summary><div></div></details>`;
    const update=()=>{
      for(const el of page.querySelectorAll('[data-condition]')){
        el.value=state.inputs[el.dataset.condition];fill(el);
        el.parentElement.querySelector('output').textContent=el.value+' '+el.dataset.unit;
      }
      $('Results').innerHTML=displayAero(data());
      $('Method').lastElementChild.innerHTML=methods(data());
    };
    for(const el of page.querySelectorAll('[data-condition]'))el.oninput=()=>{
      state.inputs[el.dataset.condition]=+el.value;changed();update();
    };
    $('Defaults').onclick=()=>{state.inputs={...defaults};changed();update()};
    $('Csv').onclick=()=>coefficientsCSV(data());update();
  }
  function show(section){
    const s=studies[state.focus];
    const plain=['help','photo'].includes(section);
    $('ReadLabel').textContent=plain?'Biomimicry lab':data().definitions.map(d=>d.study.name).join(' + ');
    $('ReadTitle').textContent=section==='photo'?s.name+' · '+s.latin:headings[section];
    $('Download').hidden=plain;tabs.hidden=plain;
    dialog.dataset.section=section;
    tabs.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.read===section)));
    if(section==='geometry')geometry();
    if(section==='aero')analysis();
    if(section==='photo')page.innerHTML=reference(s)+'<p>'+s.observation+'</p>';
    if(section==='help')page.innerHTML=`
      <div class="pd-help">
      <h3>01 &nbsp; Study a mechanism</h3><p>Choose a photograph. Inspect the marked region, then open Research & evidence to see what was observed, how it was studied and where the analogy might fail.</p>
      <h3>02 &nbsp; Change the part</h3><p>Drag the drone to orbit or use the arrow keys. Double-click or press Home to reset. Move the slider, then switch to Baseline to see the unmodified airframe. The Plan view shows the rotor sweep circles.</p>
      <h3>03 &nbsp; Combine ideas</h3><p>Use + on a card to keep its adaptation when you switch studies. The current study is always included. Unpin with the tick. Try a dragonfly frame with owl-inspired blade edges.</p>
      <h3>04 &nbsp; Challenge the idea</h3><p>Open Engineering review to inspect dimensions, explore hover assumptions and set a test plan. Export study saves a printable HTML report. The reference propeller measurements do not validate your design.</p>
      <h3>05 &nbsp; Develop a prototype</h3><p>Edit in studio creates a snapshot of the lab design. Adjust paths, inspect the wireframe and save the project. Choose Review in Biomimicry Lab to compare your edited model with its reference. The original lab studies keep their own settings.</p>
      <p>For another species or a challenge of your own, choose Own reference. The lab studies run locally. Analysing new images in the studio uses an external service.</p></div>`;
    if(section==='evidence')page.innerHTML=data().definitions.map(({study})=>
      '<section class="pd-research"><div>'+reference(study)+'<h3>'+study.name+'</h3><i>'+study.latin+'</i></div><div>'+evidence(study)+'</div></section>').join('');
    if(section==='test'){
      page.innerHTML=`<p>Define a measurable limit before testing. Change one feature at a time, randomise the order of repeats and record instrument uncertainty. Then repeat with the combined design.</p>
        ${data().definitions.map(({study})=>'<section class="pd-protocol">'+experiment(study)+'</section>').join('')}
        <label for="pdNotes">Team notes and acceptance limits</label><textarea id="pdNotes" rows="4" maxlength="1500" placeholder="Record the mission, comparison, limits and open questions."></textarea>
        <p>Notes travel with the study export and the project you create from this design.</p>`;
      $('Notes').value=state.notes||'';$('Notes').oninput=()=>state.notes=$('Notes').value;
    }
    page.scrollTop=0;
  }
  dialog.addEventListener('click',e=>{
    const btn=e.target.closest('[data-read]');
    if(btn){show(btn.dataset.read);if(!tabs.contains(btn))tabs.querySelector('[aria-pressed=true]').focus()}
    if(e.target===dialog){
      const r=dialog.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
    }
  });
  $('Close').onclick=()=>dialog.close();
  $('Download').onclick=()=>studyDocument(data());
  return section=>{show(section);dialog.showModal();$('Close').focus({preventScroll:true})};
}
