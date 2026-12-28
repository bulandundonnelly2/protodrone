import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const line=start=>html.split('\n').find(l=>l.startsWith(start));
const imports=line('import {quadPreview').match(/\{([^}]+)\} from '([^']+)'/);
const quad=await import(new URL('../'+imports[2],import.meta.url));
const {assessTraits}=await import('../lab/functional-adaptation.mjs');
test('Studio can display opportunities and enable generation after analysis',()=>{
 const node=()=>({style:{},classList:{add(){}},dataset:{},children:[],append(...args){this.children.push(...args)},replaceChildren(...args){this.children=args}});
 const fields={},$=id=>fields[id]??=node();
 const deps={$,node,document:{createTextNode:t=>t,createElement:node},assessTraits,
  ...Object.fromEntries(imports[1].split(',').map(key=>[key.trim(),quad[key.trim()]]))};
 const run=new Function(...Object.keys(deps),`
 let qualityData=[],visualData=[],chosenQuality=new Set(),referenceTopic='Dragonfly',referenceId='1';
 let generationRun=null,seq=0,pinned=[],pinnedVisual=[];
 const clearAI=()=>{},syncProcess=()=>{},creativeApproach=()=>true,selectedVisual=()=>[],fixedMode=()=>false;
 ${line('const lensId=')}
 ${line('function supportsFunctional(')}
 ${line('function currentQualities(')}
 ${line('function selectedQualities(')}
 ${line('function syncPrimaryOpportunity(')}
 ${html.slice(html.indexOf('function activeGenerationPlan()'),html.indexOf('function drawBank()'))}
 ${line('function showQualities(')}
 showQualities([{feature:'Wing veins',quality:'Lightweight structure'}]);
 return {syncQualityButtons,activeGenerationPlan};
 `)(...Object.values(deps));
 const check=$('qualityList').children.map(card=>card.children[1].children[0]).find(c=>!c.disabled);
 assert(check);
 for(const selected of [true,false,true]){
  check.checked=selected;check.onchange();
  assert.equal($('makeSketch').disabled,false);
  assert.equal($('makeSketch').textContent,selected?'Generate sketch':'Generate frame only');
  assert.equal(run.activeGenerationPlan().mode,selected?'geometry':'frame');
 }
});
