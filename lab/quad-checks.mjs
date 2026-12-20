import {inside,intersects,openPoints} from './outlines.mjs';
import {fairingScreen} from './fairing.mjs';
import {armSection,sparVoids} from './quad-layout.mjs';
import {gravity} from './engineering.mjs';
import {area} from './geometry.mjs';
import {fittings} from './part-design.mjs';

// Level thrust, parallel axes, equal torque/thrust ratios. Each rotation
// direction carries half the weight. Solve the two remaining moment equations.
export function trim(motors,{mass,x,y,thrust}){
 if(motors.length!==4||![mass,x,y,thrust].every(Number.isFinite)||mass<=0||thrust<=0)return null;
 const [a,b]=motors.filter(m=>m.spin===1),[c,d]=motors.filter(m=>m.spin===-1);
 if(!b||!d)return null;
 const u=a.x-b.x,v=a.y-b.y,w=c.x-d.x,z=c.y-d.y,det=u*z-w*v;
 if(Math.abs(det)<1e-6)return null;
 const X=x-(b.x+d.x)/2,Y=y-(b.y+d.y)/2;
 const A=(X*z-Y*w)/det,C=(u*Y-v*X)/det;
 const loads=[A,.5-A,C,.5-C].map(f=>f*mass*gravity/1000);
 return {loads,reserve:thrust-Math.max(...loads),minimum:Math.min(...loads)};
}
export function quadChecks(paths,cuts,checks,input={}){
 const hull=paths.find(p=>p.lab?.kind==='hull'),s=hull?.skeleton;
 if(!s)return;
 const failures=checks.failures;
 const fail=(reason,...ps)=>failures.push({reason,ids:ps.filter(Boolean).map(p=>p.id)});
 const arms=paths.filter(p=>p.lab?.kind==='arm'),shafts=paths.filter(p=>p.lab?.kind==='shaft');
 const motors=[],body=openPoints(hull),h=s.architecture==='H';
 const bridges=paths.filter(p=>p.lab?.kind==='bridge');
 if(h){
  if(bridges.length!==2)fail('Restore both halves of the H crossmember.',hull,...bridges);
  for(const bridge of bridges){
   const q=openPoints(bridge);
   if(q.length!==18||!inside(q[0],body)||!inside(q[17],body)||
    q.slice(0,9).some(([x,y],i)=>Math.hypot(x-q[17-i][0],y-q[17-i][1])<s.minimumWeb))
    fail('Reconnect the H crossmember to the casing and retain the minimum web.',bridge,hull);
  }
 }else if(bridges.length)fail('Unexpected crossmember on an X frame.',...bridges);
 const occupied=new Set();
 for(const shaft of shafts){
  const [[a,b],[c,d]]=openPoints(shaft),x=(a+c)/2,y=(b+d)/2;
  const spin=(h?-1:1)*Math.sign(x*y),sector=Math.sign(x)+','+Math.sign(y);
  if(!spin||occupied.has(sector)||shaft.lab.spin!==spin)fail('Keep one motor per quadrant and opposite motors rotating together.',shaft);
  // Test dynamic symmetry geometrically. Equal mass and pitch still need bench checks.
  const pair=paths.filter(p=>p.lab?.kind==='blade'&&p.lab.assembly===shaft.lab.assembly);
  if(pair.length!==2||pair[0].pts.length!==pair[1].pts.length||pair[0].pts.some((pt,i)=>{
   const other=pair[1].pts[i];
   return Math.hypot(pt.x+other.x-900-2*x,pt.y+other.y-700+2*y)>.01;
  }))fail('Match opposing blade outlines about their shaft before checking balance.',shaft,...pair);
  occupied.add(sector);motors.push({x,y,spin});
  const arm=arms.find(p=>p.lab.part==='arm'+(Number(shaft.lab.assembly?.slice(5))-1));
  if(h){
   const bridge=bridges.find(p=>p.lab.part===(x<0?'bridge0':'bridge1'));
   const q=arm&&openPoints(arm),seat=bridge&&openPoints(bridge);
   if(!q||q.length!==28||!seat||!inside([x,y],q)||![.4,.6].every(t=>
    inside(q[0].map((v,i)=>v*(1-t)+q[27][i]*t),seat)))
    fail('Connect each longitudinal spar to its H crossmember and motor.',shaft,arm,bridge);
  }else if(!arm||!inside([x,y],openPoints(arm))||!openPoints(arm).some(pt=>inside(pt,body)))fail('Restore a continuous arm from the body to each motor centre.',shaft,arm);
 }
 for(const rail of paths.filter(p=>p.lab?.kind==='brace')){
  const q=openPoints(rail);
  const anchors=[q[0],q[16]];
  if(q.length!==34||intersects(q,body)||anchors.some((pt,i)=>{
   const arm=arms.find(p=>p.lab.part==='arm'+(Number(rail.lab.part.slice(5))+2*i));
   return !arm||!inside(pt,openPoints(arm))||paths.some(p=>p.lab?.kind==='opening'&&p.lab.part===arm.lab.part&&inside(pt,openPoints(p)));
  }))fail('Tie each side rail into solid material on both arms.',rail);
 }
 if(!Array.isArray(s.bays)||s.bays.length!==2||!(s.clearance>0&&s.minimumWeb>0)){
  fail('Regenerate the equipment layout.',hull);return;
 }
 for(const bay of s.bays){
  const w=bay.width/2+2,l=bay.length/2+2,box=[[-w,-l],[w,-l],[w,l],[-w,l]];
  if(!(bay.width>0&&bay.height>0&&bay.length>0)||!box.every(pt=>inside(pt,body))||intersects(box,body)||bay.z< -23||bay.z+bay.height>(bay.name==='Battery'?-5:21))
   failures.push({bay:bay.name,ids:[hull.id],reason:bay.name+' exceeds the reserved bay. '+(bay.name==='Battery'&&bay.height>16?'Battery height is '+bay.height+' mm. Maximum height is 16 mm.':'Resize the equipment or casing.')});
 }
 const deck=paths.find(p=>p.lab?.kind==='deck');
 const cover=deck?openPoints(deck):[];
 for(const rib of paths.filter(p=>p.lab?.kind==='stiffener')){
  const q=openPoints(rib);
  if(q.length!==4||!q.every(pt=>inside(pt,cover))||intersects(q,cover)||
   !Number.isFinite(rib.lab.height)||rib.lab.height<.5||rib.lab.height>6||
   q.some(([x,y],i)=>Math.hypot(x-q[(i+1)%4][0],y-q[(i+1)%4][1])<s.minimumWeb-1e-6))
   fail('Keep each cover rib on the lid and above the minimum web width.',rib,deck);
 }
 const margin=s.clearance+(paths.some(p=>p.lab?.guard)?10:0);
 if(checks.rotorGap!=null&&checks.rotorGap<2*margin||checks.bodyGap!=null&&checks.bodyGap<margin)
  failures.push({reason:'Required rotor safety margin is missing. Increase spacing or narrow the casing.',
   ids:[...new Set((checks.clearances||[]).filter(g=>g.gap<margin*g.factor).flatMap(g=>g.ids))]});
 if(cuts.wall!=null&&cuts.wall<s.minimumWeb)fail('Remaining web is below the selected manufacturing limit.',...paths.filter(p=>cuts.wallIds.includes(p.id)));
 if(arms.some(p=>p.lab.section==='tube'&&(p.lab.wall<s.minimumWeb||p.pts.length!==29)))fail('Tube walls or section stations need review.',...arms);
 const hardware=fittings(paths),skids=hardware.filter(f=>f.kind==='skid');
 if(skids.length!==2||skids.some(s=>[s.q[0],s.q[3]].some(([x,y])=>!inside([x-450,350-y],body))))
  fail('Both landing supports must remain on the casing.',hull);
 const stance=skids.length===2?Math.abs(skids[0].q[1][0]-skids[1].q[1][0]):null;
 const landing=skids[0]?.landing||'skids';
 // Allow 2 mm beneath the -30 mm housing and use the largest lens ring.
 const optic=paths.find(p=>p.lab?.kind==='optic');
 if(Number.isFinite(hull.lab.crown)&&optic){
  const lens=openPoints(optic);
  const centre=[0,1].map(k=>lens.reduce((sum,p)=>sum+p[k],0)/lens.length);
  if(!inside(centre,body))fail('Keep the camera mounting centre inside the fairing.',optic,hull);
 }
 const lensScale=Math.min(3,Math.max(.1,Number(optic?.partScale)||1));
 const landingDepth=skids[0]?.bottom==null?null:-skids[0].bottom;
 const cameraMargin=landingDepth==null||!optic?null:landingDepth-Math.max(32,13+13*lensScale);
 if(cameraMargin!=null&&cameraMargin<=0)
  failures.push({reason:'Camera extends below the support plane.',ids:[optic.id,hull.id],fitting:'skid'});
 // A fresh-water upper bound at full immersion (1 g/cm³), ignoring leaks.
 const displacement=landing==='floats'?skids.reduce((n,f)=>n+4*Math.PI*f.radius**2*f.halfLength/3000,0):null;
 if(displacement!=null&&input.mass>=displacement)
  failures.push({reason:'Entered mass meets or exceeds full float displacement. No buoyancy reserve.',ids:[hull.id],fitting:'skid'});
 if(landing!=='skids'&&stance!=null&&stance<=2*skids[0].radius)
  failures.push({reason:'Landing supports overlap. Increase their spacing.',ids:[hull.id],fitting:'skid'});
 // Conservative flat-ground screen between skid supports, excluding upturned toes.
 let supportMargin=null;
 if(landing!=='floats'&&stance&&Number.isFinite(input.x)&&Number.isFinite(input.y)){
  const contact=skids.map(({q})=>(landing==='skids'?[.19,.8]:[0,1]).map(t=>[q[1][0]-450,350-q[1][1]-t*(q[2][1]-q[1][1])]));
  const xs=contact.map(q=>q[0][0]);
  supportMargin=Math.min(input.x-Math.min(...xs),Math.max(...xs)-input.x,
   ...contact.flatMap(([a,b])=>[a[1]-input.y,input.y-b[1]]));
  if(supportMargin<=0)failures.push({reason:'Loaded CG falls outside the conservative skid support region or foot contacts. Review landing stance or mass placement.',ids:[hull.id],fitting:'skid'});
 }
 const bladeArea=paths.filter(p=>p.lab?.kind==='blade').reduce((sum,p)=>sum+area(openPoints(p)),0);
 const shellLength=Math.max(...body.map(q=>q[1]))-Math.min(...body.map(q=>q[1]));
 const mountArea=hardware.filter(f=>f.kind==='mount').reduce((sum,f)=>sum+area(f.q),0);
 const coverArea=area(cover);

 const yaw=trim(motors,input);
 if(yaw&&(yaw.reserve< -1e-6||yaw.minimum< -1e-6))fail('Static yaw trim needs unavailable motor thrust under the equal torque-ratio assumption.',...shafts);
 const openings=paths.filter(p=>p.lab?.kind==='opening'&&p.lab.part!=='deck');
 const plan=bridges.reduce((n,p)=>n+area(openPoints(p)),0)+arms.reduce((n,p)=>n+area(openPoints(p)),0)-openings.reduce((n,p)=>n+area(openPoints(p)),0);
 // Nominal extrusions in mm³. Excludes bevels, hardware and joint overlaps.
 const depth=arms[0]?.lab.sectionSize??15;
 if(arms.some(p=>(p.lab.sectionSize??15)!==depth))fail('Use matching spar depths.',...arms);
 const blades=paths.filter(p=>p.lab?.kind==='blade');
 for(const group of [blades,shafts])if(group.some(p=>p.lab.sectionSize!==group[0].lab.sectionSize))
  fail('Use matched sections on all four drives.',...group);
 if(deck&&(deck.lab.sectionSize??4)<s.minimumWeb)fail('Lid thickness is below the minimum web.',deck);
 let volume=plan*depth+bridges.reduce((n,p)=>n+area(openPoints(p))*(15-depth),0);
 for(const rail of paths.filter(p=>p.lab?.kind==='brace'))volume+=10*area(openPoints(rail));
 let stress=0,deflection=0;
 for(const arm of arms){
  const q=openPoints(arm);
  if(q.length!==28){fail('Restore the arm section stations.',arm);continue}
  const w=arm.lab.section==='tube'?arm.lab.wall:0;
  if(w){
   if(!Number.isFinite(w)||w<2||w>4){fail('Unsupported spar wall thickness.',arm);continue}
   const rise=arm.lab.nodeRise??0;
   if(!Number.isFinite(rise)||rise<0||rise>5)fail('Check spar node height.',arm);
   else for(const i of [4,8])volume+=rise*area([q[i],q[i+1],q[26-i],q[27-i]]);
   for(const hole of sparVoids(q,w))volume-=area(hole)*(depth-2*w);
  }
  // Straight cantilever equivalent, minimum station width. Do not extrapolate to lattices.

  const stations=q.slice(0,13).map(([x,y],i)=>{
   const [u,v]=q[27-i];return {x:(x+u)/2,y:(y+v)/2,b:Math.hypot(x-u,y-v)};
  });
  const L=stations.slice(1).reduce((n,p,i)=>n+Math.hypot(p.x-stations[i].x,p.y-stations[i].y),0);
  // A station cut oblique to the local centreline overstates usable width.
  const b=Math.min(...stations.map((p,i)=>{
   const a=stations[Math.max(0,i-1)],z=stations[Math.min(12,i+1)];
   const dx=z.x-a.x,dy=z.y-a.y,len=Math.hypot(dx,dy);
   return len?Math.abs((q[i][0]-q[27-i][0])*dy-(q[i][1]-q[27-i][1])*dx)/len:0;
  }));
  if(b<s.minimumWeb)fail('Spar width normal to its path falls below the minimum web.',arm);
  if(h||openings.length||!(input.thrust>0))continue;
  if(b<=2*w||!L){fail('Collapsed arm section.',arm);continue}
  const I=(b*depth**3-(w?(b-2*w)*(depth-2*w)**3:0))/12;
  stress=Math.max(stress,input.thrust*L*depth/(2*I));
  if(input.modulus>0)deflection=Math.max(deflection,input.thrust*L**3/(3000*input.modulus*I));
 }
 const stock=input.density>0?volume*input.density/1000:null;
 if(stock>0&&input.mass>0&&stock>=input.mass)fail('Nominal frame stock alone meets or exceeds total mass. Review density and mass.',...arms);
 if(input.allowable>0&&stress>input.allowable)fail('Nominal arm bending stress exceeds the entered allowable.',...arms);
 let fairing;
 if(Number.isFinite(hull.lab.crown)&&motors.length===4&&arms.every(p=>p.lab.section==='solid')&&!openings.length){
  const disks=motors.map(m=>({...m,radius:s.diameter*12.7,root:h?[m.x,0]:[Math.sign(m.x)*35,Math.sign(m.y)*36]}));
  fairing=fairingScreen(body,arms.map(p=>openPoints(p)),disks.map(m=>armSection(m,'solid',0,0).outline),disks,area);
 }
 checks.quad={fairing,landing,cameraMargin,displacement,architecture:h?'H':'X',supportMargin,stance,bladeArea,shellLength,mountArea,coverArea,motors,yaw,wall:cuts.wall,area:plan,volume,bays:s.bays,stock,stress,deflection};
}
