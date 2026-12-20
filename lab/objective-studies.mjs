import {frameStock} from './test-lab.mjs';
import {openPoints} from './outlines.mjs';
import {length} from './geometry.mjs';

// Each study varies one component family. The user's setup and unselected
// assemblies remain the controls for the comparison.
export const studies={
 'Structural strength':{kind:'arms',ops:['tube','graded','cell'],test:'Compare deflection and failure load at equal span. Wider roots and thicker walls cost material.'},
 'Noise reduction':{kind:'prop',ops:['edge','wave'],test:'Measure sound at the same thrust and microphone position. Edge length cannot predict decibels. Check balance and power.'},
 Agility:{kind:'arms',ops:['graded','veins','ladder'],test:'Moving stock inboard can reduce frame yaw inertia. Check the full mass distribution, torque and torsional stiffness.'},
 Stability:{kind:'gear',ops:['feet','extension','hinge','pads'],test:'Ground stability only. Enter the loaded CG in Test Lab. Check tipping on slopes and landing loads.'},
 'Energy efficiency':{kind:'arms',ops:['tube','veins','graded','ladder'],test:'Less stock can reduce mass at equal density. Measure hover power at equal payload and check flex.'}
};
export function edgeLength(paths){
 const blades=paths.filter(p=>p.lab?.kind==='blade');
 if(blades.length!==8)return null;
 return blades.reduce((sum,p)=>sum+length(openPoints(p).slice(1,1+p.lab.edgeCount)),0)/blades.length;
}
export function studyReading(goal,base,next,inspect){
 const reading=(name,x,y,unit)=>Number.isFinite(x)&&Number.isFinite(y)?name+' '+x.toFixed(1)+' → '+y.toFixed(1)+' '+unit:'';
 if(goal==='Noise reduction')return reading('Mean leading edge',edgeLength(base),edgeLength(next),'mm');
 if(goal==='Stability'){
  const a=inspect(base),b=inspect(next);
  return [reading('Stance',a?.stance,b?.stance,'mm'),reading('CG support margin',a?.supportMargin,b?.supportMargin,'mm')].filter(Boolean).join(' · ');
 }
 const a=frameStock(base,1),b=frameStock(next,1);
 if(goal==='Agility')return reading('Frame yaw inertia at 1 g/cm³',a.yawInertia,b.yawInertia,'g·m²');
 const stock=reading('Nominal frame stock',a.volume/1000,b.volume/1000,'cm³');
 if(goal==='Structural strength'){
  const root=list=>Math.min(...list.filter(p=>p.lab?.kind==='arm').map(p=>{
   const q=openPoints(p);
   return q.length===28?Math.hypot(q[0][0]-q[27][0],q[0][1]-q[27][1]):NaN;
  }));
  return [reading('Minimum root span',root(base),root(next),'mm'),stock].filter(Boolean).join(' · ');
 }
 return stock;
}
