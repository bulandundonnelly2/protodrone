import {frameStock} from './test-lab.mjs';

// Shell is the fraction of remaining material volume occupied by outer skins,
// perimeters and solid layers. Designed voids have already been subtracted.
export function massBudget(paths,extra,config){
 const {density,infill,shell,components}=config;
 if(![shell,infill].every(n=>Number.isFinite(n)&&n>=0&&n<=100))throw Error('Enter shell and infill percentages from 0 to 100.');
 if(!components.every(([g,...xy])=>Number.isFinite(g)&&g>=0&&xy.every(Number.isFinite))||
   !(components[0][0]>0&&components[1][0]>0))throw Error('Complete all equipment masses and positions. Motor and battery masses must be positive.');
 const fraction=(shell+(100-shell)*infill/100)/100;
 if(!(fraction>0))throw Error('A hollow print still needs a positive shell fraction.');
 const stock=frameStock(paths,density*fraction);
 const relief={...extra,g:extra.volume*density*fraction/1000};
 const equipment=components.reduce((s,[g],i)=>s+g*(i===0?4:1),0);
 const total=stock.g+relief.g+equipment;
 if(!Number.isFinite(total))throw Error('Cannot calculate the mass of this design.');
 return {stock,relief,equipment,total,fraction};
}
export const refs={
 motor:'https://store.tmotor.com/product/mn2212-v2-motor-navigator-type.html',
 pack:'https://www.genstattu.com/content/instock/Tattu-UAV-Product-Brochure.pdf',
 prop:d=>'https://www.apcprop.com/product/'+d+'x4-5mr/'
};
export function driveReference(d,mount){
 if(![9,10].includes(d))throw Error('Select a 9 or 10 inch design for this reference.');
 if(!Number.isFinite(mount)||mount<0)throw Error('Enter a non-negative mount mass.');
 const prop=(d===9?.39:.53)*28.349523125;
 return {mass:+(65+prop+mount).toFixed(2),description:'T-Motor MN2212 V2 KV780 with cables 65 g + APC '+d+'×4.5MR '+prop.toFixed(2)+' g + assumed mount '+mount+' g'};
}
