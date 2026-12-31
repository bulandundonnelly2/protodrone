// SI internally. Fixed wing uses a parabolic drag polar. Quad power combines
// ideal static induced power with parasitic work, without translational lift.
export function estimate(g,a){
 const rho=1.225,gravity=9.80665,w=(a.mass+a.payload)*gravity/1000;
 const q=.5*rho*a.speed**2,side=.5*rho*a.gust**2*g.side,angle=Math.atan2(side,w);
 let drag,required,limit,power,extra;
 if(g.fixed){
  const area=a.area/10000,ar=g.span**2/area,k=1/(Math.PI*.8*ar);
  drag=q*area*a.cd+k*w*w/(q*area);
  required=drag;
  limit=Math.min(q*area*a.cl,Math.sqrt(Math.max(0,(a.thrust-q*area*a.cd)*q*area/k)));
  power=drag*a.speed/.65+5;
  extra=['Stall speed',Math.sqrt(2*w/(rho*area*a.cl)),'m/s'];
 }else{
  const disks=Math.PI*(a.diameter*.0254)**2;
  drag=q*g.front*a.cd;
  required=Math.hypot(w,drag);
  limit=Math.sqrt(Math.max(0,a.thrust**2-drag**2));
  power=(required**1.5/Math.sqrt(2*rho*disks)+drag*a.speed)/.58+5;
  extra=['Disk loading',w/disks,'N/m²'];
 }
 const known=a.thrust>0,stall=g.fixed&&w>q*a.area/10000*a.cl;
 const ok=stall?false:known?w<=limit:null,capacity=known?limit/gravity*1000-a.mass:null;
 const minutes=ok===false?null:60*(a.usable??.8*a.battery)/power;
 const moment=w*g.span/(g.fixed?8:12);
 const results=[
 ['Wind tunnel',drag,'N','Estimated drag at the selected airspeed.'],
 ['Pressure',q,'Pa','Dynamic pressure in the incoming air. Colours indicate relative exposure.'],
 ['Root load',moment,'N·m',g.fixed?'Wing root bending per side with uniform lift.':'Arm bending with equal loads and a span/3 lever.'],
 ['Gust response',angle*180/Math.PI,'°','Equivalent force angle for a side gust, using side drag coefficient 1.'],
 ['Endurance',minutes,'min','Constant power using the stated usable energy. Requires sustained flight.'],
 ['Payload',known&&capacity>=0?capacity:null,'g','Total extra mass at the ideal limit, with no control reserve.'],
 ['Required thrust',required,'N'],extra,['Electrical demand',ok===false?null:power,'W'],['Gust side force',side,'N'],
 ['Loaded mass',a.mass+a.payload,'g'],['Payload margin',known?capacity-a.payload:null,'g']
 ];
 const note=ok===null?'Thrust unverified. Endurance assumes the aircraft can sustain this condition. Enter a tested thrust limit to estimate payload.':!ok?(g.fixed&&a.speed<extra[1]?'Below estimated stall speed. Increase airspeed or reduce mass.':'Insufficient thrust for this condition. Reduce load or review propulsion.') :
 'Within the simplified lift and thrust limits. '+(capacity-a.payload<.2*a.mass?'Little payload margin remains.':'Compare a lighter configuration to see how endurance changes.');
 return {results,note,ok};
}
