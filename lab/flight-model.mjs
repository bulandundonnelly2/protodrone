// Analytical concept estimates, not measured or validated aircraft performance.
// SI internally. Solve T = 2 rho A vi |V + vi n| for ideal uniform inflow.
export const verificationNotice='ASSUMED & NOT VERIFIED — All performance readings are unvalidated concept estimates based on simplified equations and assumed or user-supplied inputs. Animations are illustrative, not CFD or flight tests. Do not use for flight, safety, certification or engineering approval.';
const gravity=9.80665;
const positive=(v,name)=>{if(!Number.isFinite(v)||v<=0)throw Error(name+' must be positive.');return v};
const nonnegative=(v,name)=>{if(!Number.isFinite(v)||v<0)throw Error(name+' must be nonnegative.');return v};
function inflow(thrust,rho,area,speed,drag){
 const target=thrust/(2*rho*area),axial=speed*drag/thrust;
 let lo=0,hi=Math.sqrt(target);
 if(!speed)return hi;
 for(let i=0;i<48;i++){
  const v=(lo+hi)/2;
  if(v*Math.sqrt(speed**2+2*axial*v+v*v)<target)lo=v;
  else hi=v;
 }
 return (lo+hi)/2;
}
export function estimate(g,a){
 const rho=positive(a.rho??1.225,'Air density'),speed=nonnegative(a.speed,'Airspeed'),
  gust=nonnegative(a.gust,'Side gust'),mass=positive(a.mass,'Base mass'),payload=nonnegative(a.payload,'Payload'),
  w=(mass+payload)*gravity/1000,span=positive(g.span,'Span'),
  eta=positive(a.efficiency??(g.fixed?65:58),'Efficiency')/100,aux=nonnegative(a.aux??5,'Auxiliary power'),
  energy=positive(a.usable,'Usable energy'),cd=positive(a.cd,'Drag coefficient'),sideCd=positive(a.sideCd??1,'Side drag coefficient'),
  reserve=nonnegative(a.reserve??20,'Thrust reserve')/100,
  q=.5*rho*speed**2,side=.5*rho*gust**2*nonnegative(g.side,'Side projection')*sideCd;
 if(eta>1||reserve>=1)throw Error('Efficiency and thrust reserve are outside their valid ranges.');
 const known=a.thrust!=null&&a.thrust!=='',thrust=known?positive(a.thrust,'Continuous thrust'):null,
  allowed=known?thrust*(1-reserve):null;
 const details=[];
 let drag,required,limit=null,power,extra,stall=false,moment=null,momentNote='';
 if(g.fixed){
  positive(speed,'Fixed-wing airspeed');
  const area=positive(a.area,'Wing area')/10000,ar=span**2/area,e=positive(a.oswald??.8,'Span efficiency'),clMax=positive(a.cl,'Maximum CL');
  if(e>1)throw Error('Span efficiency cannot exceed 1.');
  const k=1/(Math.PI*e*ar),cl=w/(q*area),stallSpeed=Math.sqrt(2*w/(rho*area*clMax));
  stall=cl>clMax;
  drag=q*area*cd+k*w*w/(q*area);
  required=drag;
  // No thrust estimate without a continuous thrust limit at this airspeed.
  if(known)limit=Math.min(q*area*clMax,Math.sqrt(Math.max(0,(allowed-q*area*cd)*q*area/k)));
  power=drag*speed/eta+aux;
  if(!stall)moment=w*span/8;
  momentNote='Uniform lift, symmetric level flight, per-wing ideal root moment; no stress, load factor or strength assessment.';
  details.push(['Required CL',cl,''],['Aspect ratio',ar,''],['Lift / drag ratio',stall?null:w/drag,''],['Lift-limited total mass',q*area*clMax/gravity*1000,'g']);
  extra=['Estimated stall speed',stallSpeed,'m/s'];
 }else{
  const diameter=positive(a.diameter,'Propeller diameter')*.0254;
  // Four non-interacting matched rotor disks. Reject overlap if centre spacing is known.
  const disks=Math.PI*diameter**2;
  const overlap=Number.isFinite(g.minRotorSpacing)&&diameter>=g.minRotorSpacing;
  drag=q*nonnegative(g.front,'Front projection')*cd;
  required=Math.hypot(w,drag);
  if(!overlap){
   if(known)limit=Math.sqrt(Math.max(0,allowed**2-drag**2));
   const vi=inflow(required,rho,disks,speed,drag);
   power=(required*vi+drag*speed)/eta+aux;
   details.push(['Induced velocity',vi,'m/s'],['Ideal induced power',required*vi,'W']);
  }
  if(Number.isFinite(g.minRotorSpacing))details.push(['Nominal disk clearance',g.minRotorSpacing-diameter,'m']);
  if(g.armLever>0)moment=required/4*g.armLever;
  momentNote='Equal thrust per rotor × longest centre-to-motor distance. A moment proxy, not actual arm-root stress or structural analysis.';
  details.push(['Equivalent thrust tilt',Math.atan2(drag,w)*180/Math.PI,'°'],['Body drag power',drag*speed,'W'],['Total nominal disk area',disks,'m²']);
  extra=['Disk loading',w/disks,'N/m²'];
 }
 const unavailable=power==null||!Number.isFinite(power)||power<=0;
 const ok=stall||unavailable?false:known?w<=limit:null;
 const capacity=limit==null?null:limit/gravity*1000-mass;
 const minutes=ok===false?null:60*energy/power;
 const results=[
 ['Estimated drag',stall?null:drag,'N',stall?'Level-flight drag unavailable below estimated stall.':'Simplified drag equation at the selected airspeed. The animation is illustrative, not measured airflow.'],
 ['Dynamic pressure',q,'Pa','Free-stream dynamic pressure (½ρV²), not measured surface pressure. Colours are an illustrative exposure pattern.'],
 [g.fixed?'Wing root moment':'Arm moment proxy',moment,'N·m',momentNote],
 ['Gust side force',side,'N','Independent side-force estimate using side projected area and assumed side Cd. No roll, stability or gust-response prediction.'],
 ['Estimated endurance',minutes,'min','Constant electrical demand and usable battery energy. Rotor profile losses, control, manoeuvres, temperature and battery behaviour are not resolved.'],
 ['Payload estimate',known&&capacity!=null&&capacity>=0?capacity:null,'g','Total extra mass under the simplified lift/thrust model and selected thrust reserve. Not a safe payload rating; no structural or control validation.'],
 ['Required thrust',stall?null:required,'N'],extra,['Electrical demand',stall||unavailable?null:power,'W'],
 ['Loaded mass',mass+payload,'g'],['Payload margin',capacity==null?null:capacity-payload,'g'],
 ['Thrust allowed in scenario',allowed,'N'],...details
 ];
 const note=stall?'Below the estimated stall speed under the assumed CLmax. No level-flight performance estimate.':
 unavailable?'Nominal rotor disks overlap or the power model is unavailable. Endurance and payload are not estimated.':
 ok===null?'Continuous thrust is unknown. Endurance is conditional on sustained flight; payload remains unavailable.':
 !ok?'The estimated requirement exceeds the simplified lift/thrust limit with the selected reserve. Endurance is unavailable.':
 'Within the assumed analytical limits for this scenario only. This does not verify flight capability, stability, endurance, or safe payload.';
 return {results,note,ok,verification:'unverified',verificationNotice};
}
