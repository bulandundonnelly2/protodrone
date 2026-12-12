import {operatingPoint, gravity, soundSpeed, viscosity, transversePitch, limits} from './engineering.mjs';
import {references} from './references.mjs';
import {link,icon} from './layout.mjs';

const fmt=(n,d=2)=>n.toLocaleString('en-GB',{maximumFractionDigits:d,minimumFractionDigits:d});
const controls=[
  ['mass','All-up mass','g'],
  ['diameter','Reference diameter','in'],
  ['rpm','Rotor speed','rpm'],
  ['spacing','Motor spacing, fore–aft','mm'],
  ['density','Air density','kg/m³']
];
export function inputsPanel(inputs) {
  return '<div class="pd-conditions"><div class="pd-titleline"><h3>Operating point</h3><button id="pdDefaults">Reset</button></div>'+
    controls.map(([key,name,unit])=>{
      const [min,max,step]=limits[key];
      const id='pdIn'+key;
      return `<div class="pd-param"><label for="${id}">${name}<output for="${id}"></output></label>
       <input id="${id}" aria-label="${name} in ${unit}" data-condition="${key}" data-unit="${unit}" type="range" min="${min}" max="${max}" step="${step}" value="${inputs[key]}"></div>`;
    }).join('')+'<p>Four equal rotors. Transverse spacing is fixed at '+transversePitch+' mm. Mass includes the payload and stays fixed as you edit the shape.</p></div>';
}

function plot(aero,inputs) {
  const {samples,reference,required}=aero;
  const w=520,h=220,x0=44,y0=12,base=180,right=w-12;
  const max=Math.ceil(Math.max(required,samples.at(-1).thrust)*1.08);
  const X=r=>x0+(r-2000)/5500*(right-x0),Y=t=>base-(base-y0)*t/max;
  let out=`<svg role="img" aria-label="Static thrust per isolated reference rotor against speed. Required thrust is ${fmt(required)} newtons." viewBox="0 0 ${w} ${h}">
    <g font-family="monospace" font-size="11" fill="#b7c8c4">`;
  for(let i=0;i<=4;i++) {
    const y=Y(max*i/4);
    out+='<path d="M'+x0+' '+y+'H'+right+'" stroke="#364241"/><text x="34" y="'+(y+4)+'" text-anchor="end">'+fmt(max*i/4,1)+'</text>';
  }
  for(let k=2000;k<=7000;k+=1000)out+='<text x="'+X(k)+'" y="202" text-anchor="middle">'+k+'</text>';
  out+='<text x="506" y="202" text-anchor="end">rpm</text></g>';
  const path=[];
  for(let i=0;i<=160;i++){
    const rpm=samples[0].rpm+(samples.at(-1).rpm-samples[0].rpm)*i/160;
    path.push([X(rpm),Y(operatingPoint({...inputs,rpm}).thrust)].join(','));
  }
  out+='<polyline points="'+path.join(' ')+'" fill="none" stroke="#bff97c" stroke-width="2"/>';
  for(const r of samples)out+='<circle fill="#121a19" stroke="#bff97c" stroke-width="1.7" cx="'+X(r.rpm)+'" cy="'+Y(r.thrust)+'" r="3"><title>'+r.rpm+' rpm · '+fmt(r.thrust)+' N</title></circle>';
  out+='<path stroke="#ffcf89" stroke-width="1.5" stroke-dasharray="5 4" d="M'+x0+' '+Y(required)+'H'+right+'"/>';
  out+='<path d="M'+X(inputs.rpm)+' '+y0+'V'+base+'" stroke="#bdd8ff" stroke-dasharray="2 3"/>';
  if(reference)out+='<circle fill="#fff" stroke="#132221" stroke-width="2" cx="'+X(inputs.rpm)+'" cy="'+Y(reference.thrust)+'" r="5.5"/>';
  return out+'</svg>';
}
function stat(label, value, unit='',hint=''){
  return '<div class="pd-stat"><span>'+label+'</span><strong>'+value+' <small>'+unit+'</small></strong>'+(hint?'<small>'+hint+'</small>':'')+'</div>';
}
export function displayAero({aero:a,state:{inputs:b},traits}){
  const r=a.reference, ref=references[b.diameter], range=ref.rows[0][0]+'–'+ref.rows.at(-1)[0]+' rpm';
  const needed=fmt(a.required)+' N';
  const warning=[];
  if(a.gap<=0) warning.push('Rotor discs touch or overlap. Increase fore–aft spacing or reduce diameter. The independent-disc hover calculation is withheld.');
  if(!r)warning.push('The chosen speed falls outside the measured range of '+range+'. No coefficient extrapolation.');
  if(!a.match)warning.push('Required thrust falls outside the measured curve. No matching speed can be estimated.');
  if(traits.owl)warning.push('The owl-inspired blade has no measured coefficients. The chart applies only to the original propeller.');
  return `<div class="pd-titleline"><h3>Static thrust per rotor · N</h3><span class="pd-mono">${ref.name}</span></div>
  <div class="pd-chart">${plot(a,b)}
    <div class="pd-legend"><span>Reference curve</span><span>Required · ${needed}</span><span>Selected speed</span></div>
  </div>
  ${warning.length?'<div class="pd-warning">'+warning.join(' ')+'</div>':''}
  <div class="pd-stats">
    ${stat('Reference thrust',r?fmt(r.thrust):'—','N','per isolated rotor')}
    ${stat('Reference shaft power',r?fmt(r.power,1):'—','W','per isolated rotor')}
    ${stat('Thrust match',a.match?fmt(a.match.rpm,0):'—','rpm','reference only')}
    ${stat('Disc loading',fmt(a.loading,1),'N/m²','sum of disc areas')}
    ${stat('Ideal hover power',a.ideal?fmt(a.ideal,1):'—','W','four discs combined')}
    ${stat('Disc gap',fmt(a.gap,1),'mm','nearest pair in plan')}
    ${stat('Tip Mach',fmt(a.mach,3))}
    ${stat('Re at 75% radius',fmt(a.re75,0))}
    ${stat('Tip speed',fmt(a.tip,1),'m/s')}
  </div>`;
}
export function methods({aero:a,state:{inputs:b}}){
  const ref=references[b.diameter],r=a.reference;
  return `<h3>Model assumptions</h3>
  <p>Steady hover, equal loading, out of ground effect. The ideal result omits profile drag, rotor interactions and electrical losses. The gap checks only adjacent discs in plan. It cannot establish flight readiness.</p>
  <p>The green curve converts measured static coefficients for one unmodified ${ref.name} propeller into forces at the selected density. Points mark test speeds. Between them the model interpolates C<sub>T</sub> and C<sub>P</sub> linearly. A thrust match solves for the speed where one isolated rotor supplies a quarter of the weight. This omits installation effects and any change in coefficients with atmospheric conditions.</p>
  <h3>Reproduce the calculation</h3>
  <p>Use SI units, D = ${fmt(b.diameter*.0254,4)} m, n = ${fmt(b.rpm/60,3)} rev/s, g = ${gravity} m/s², ρ = ${fmt(b.density,3)} kg/m³. The nominal 75% chord is ${fmt(1000*a.chord75)} mm. Varying density holds sound speed a = ${soundSpeed} m/s and dynamic viscosity μ = ${viscosity} Pa·s fixed.</p>
  <div class="pd-formula">W = mg &nbsp; · &nbsp; A = 4π(D/2)² &nbsp; · &nbsp; DL = W/A<br>
    Pᵢ = W √(DL/(2ρ)) &nbsp; · &nbsp; Vₜ = πDn &nbsp; · &nbsp; Mₜ = Vₜ/a<br>
    Re₇₅ = ρ × 0.75 Vₜ × c₇₅ / μ<br>
    T = C<sub>T</sub> ρ n² D⁴ &nbsp; · &nbsp; P = C<sub>P</sub> ρ n³ D⁵</div>
  <p>${r?'At this speed, C<sub>T</sub> = '+fmt(r.ct,5)+' and C<sub>P</sub> = '+fmt(r.cp,5)+'.':'No coefficients available at this speed.'} The chart and Reynolds number use the UIUC reference propeller. The 3D blade follows the tabulated chord and angle stations with an illustrative rounded section and simplified root. No airfoil performance is solved.</p>
  <div class="pd-links">${link('https://m-selig.ae.illinois.edu/props/propDB.html','UIUC Propeller Database · Brandt & Selig')}
    ${link(ref.url,'Static test data')} ${link(ref.geometryUrl,'Chord stations')}
    ${link('https://asl.ethz.ch/content/dam/ethz/special-interest/mavt/robotics-n-intelligent-systems/asl-dam/documents/lectures/robot_dynamics/2015_L7_Propeller_Analysis_and_Dynamic_Modeling.pdf','ETH Zürich · Hover momentum theory')}</div>`;
}
export function download(content,type,name){
  const href=URL.createObjectURL(new Blob([content],{type})), a=document.createElement('a');
  a.href=href;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(href),2000);
}
export function coefficientsCSV({state:{inputs},aero}){
  const ref=references[inputs.diameter];
  const csv=['unmodified_reference,source_url,diameter_m,air_density_kg_m3,all_up_mass_g,required_per_rotor_N,test_rpm,measured_CT,measured_CP,calculated_static_thrust_N,calculated_shaft_power_W',
      ...aero.samples.map(s=>[ref.name,ref.url,inputs.diameter*.0254,inputs.density,inputs.mass,aero.required,s.rpm,s.ct,s.cp,s.thrust,s.power].join(','))];
  download(csv.join('\r\n'),'text/csv','ProtoDrone-reference-sweep.csv');
}
export const csvLabel=icon('download')+' Reference CSV';
