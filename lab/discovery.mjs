import {operations,readMapping} from './reference-map.mjs';

// The model can describe an unrestricted research hypothesis. Only the Studio's
// existing operations may change a design. Geometry and benefit are separate.
const modes={veins:'internal',ladder:'internal',cell:'internal',tube:'internal',graded:'internal',arch:'internal',
 nose:'fuselage',shell:'fuselage',guard:'internal',edge:'acoustic',wave:'acoustic',
 feet:'attachment',extension:'attachment',hinge:'attachment',pads:'attachment',floats:'attachment',impact:'attachment'};
const targets={
 'frame arms':['veins','ladder','tube','graded','arch','cell'],
 'deck and arms':['cell'],fuselage:['nose','shell'],propellers:['wave','edge'],
 'propeller guards':['guard'],'landing gear':['feet','extension','hinge','pads','floats','impact']
};
const fields=['feature','mechanism','principle','component','application','benefit','tradeoff','baseline','measurement','rejectIf'];
export const discoveryPrompt=`Look again at the image. Seek a less obvious engineering application that the earlier analysis missed. Consider interfaces, transitions, maintenance and failure modes. Do not repeat the supplied applications or rename an existing idea. Return JSON {ideas:[...]} with zero to two independent ideas, one per distinct application. Only propose a concept grounded in a visible feature. Separate observation from inferred mechanism. Prefer one unused Studio operation if physically relevant, plus one open research idea outside the vocabulary. Use research for unsupported geometry, materials, moving mechanisms and behaviours. Never force a match. Use these exact component labels for the listed operations ${JSON.stringify(targets)}. Research can target any component. For each idea provide ${fields.join(', ')}, operation, curvature, breadth and repetition. Name the physical principle. Describe benefit as a hypothesis. Give a controlled comparison against a baseline, what to measure, and an observable result that would refute the idea. One short sentence per field. Keep component and feature names brief. No claims of novelty or proven performance.`;
export function ideaSchema(){
 const properties=Object.fromEntries(fields.map(k=>[k,{type:'STRING'}]));
 properties.operation={type:'STRING',enum:Object.keys(operations)};
 for(const k of ['curvature','breadth','repetition'])properties[k]={type:'NUMBER'};
 return {type:'OBJECT',properties:{ideas:{type:'ARRAY',items:{type:'OBJECT',properties,required:Object.keys(properties)}}},required:['ideas']};
}
const clean=v=>typeof v==='string'?v.trim().slice(0,320):'';
const normal=v=>clean(v).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function priorIdeas(list){
 return (Array.isArray(list)?list:[]).slice(0,12).map(v=>({feature:clean(v?.feature),application:clean(v?.application),operation:clean(v?.operation)}));
}
export function newIdeas(items,prior){
 const used=priorIdeas(prior),result=[];
 for(const raw of (Array.isArray(items)?items:[]).slice(0,6)){
  if(!fields.every(k=>clean(raw?.[k])))continue;
  const item=Object.fromEntries(fields.map(k=>[k,clean(raw[k])]));
  const mapping=readMapping(raw),op=Object.hasOwn(modes,mapping.operation)&&targets[normal(item.component)]?.includes(mapping.operation)?mapping.operation:'research';
  if(used.some(v=>normal(v.application)===normal(item.application)||(op!=='research'&&v.operation===op)))continue;
  if(result.some(q=>(q.relevance.operation==='research')===(op==='research')))continue;
  const study=op==='research',validation=[item.baseline,item.measurement,item.rejectIf].join(' ');
  result.push({discovery:item,feature:item.feature,quality:'Functional geometry',why:item.mechanism,translation:item.application,caveat:item.tradeoff,
   relevance:{...mapping,operation:op,mode:study?'review':modes[op],classification:study?'unsuitable':'exploratory',compatible:study?[]:['multirotor'],
    mechanism:item.mechanism+' '+item.principle,application:item.application,benefit:item.benefit,tradeoffs:item.tradeoff,validation}});
  used.push({...item,operation:op});
 }
 return result;
}
