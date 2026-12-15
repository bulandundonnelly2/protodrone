// Civilian visual concept configurations; all geometry is in arbitrary drawing units.
export const configurations=Object.freeze({
 multirotor:{name:'Multi-rotor',benefit:'Hovering, close observation and precise positioning.',tradeoff:'Typically less efficient in sustained forward flight.'},
 swept:{name:'Fixed-wing',benefit:'Efficient forward flight and wide-area coverage.',tradeoff:'Conventional fixed wings cannot hover.'},
 single:{name:'Single-rotor',benefit:'Hovering and a large rotor lifting area.',tradeoff:'Requires an anti-torque and control concept.'},
 hybrid:{name:'Hybrid VTOL',benefit:'Vertical take-off and wing-borne forward flight.',tradeoff:'Open lift propellers on twin booms; circles indicate lift envelopes, not guards. Transition control and vertical clearances require engineering review.'},
 enclosed:{name:'Ducted fan',benefit:'Compact, enclosed rotor arrangement.',tradeoff:'Enclosures add mass and can affect efficiency.'},
 flapping:{name:'Flapping-wing · experimental',benefit:'Explore bird- or insect-inspired wing motion.',tradeoff:'Experimental mechanism; not a flight-validated model.'}
});
export function recommendConfiguration(objective,subject=''){
 const goal=String(objective||'').toLowerCase(),topic=String(subject||'').toLowerCase();
 if(/adaptability/.test(goal))return 'hybrid';
 if(/speed|energy efficiency|aerodynamics/.test(goal))return 'swept';
 if(/agility|stability|noise reduction/.test(goal))return 'multirotor';
 if(/shark|ray|albatross|falcon|swift|shinkansen|maple seed|samara/.test(topic))return 'swept';
 if(/kingfisher|dragonfly|hummingbird/.test(topic))return 'hybrid';
 return 'multirotor';
}
export function resolveConfiguration(selection,objective,topic){
 return Object.hasOwn(configurations,selection)?selection:recommendConfiguration(objective,topic);
}
// Additional scaffold geometry. Keep a closed outline per wing, stable part
// identities and separate editable propulsion symbols. No flight specifications.
export function extraConfigurationPaths(type,id){
 const arr=[],add=(kind,points,meta={})=>{const p={id:id(),kind,pts:points.map(([x,y])=>({x,y})),weight:1,smooth:false,...meta};arr.push(p);return p};
 const line=(p,q,m)=>add('line',[p,q],m),ellipse=(x,y,r,s,m)=>add('ellipse',[[x-r,y-s],[x+r,y+s]],m);
 const curve=(p,q,r,s,m)=>add('bezier',[p,q,r,s],m);
 const group=(items,role,join='chain')=>{const key='surface-'+items[0].id;items.forEach((p,i)=>Object.assign(p,{surfaceGroup:key,surfaceRole:role,surfaceJoin:join,surfaceOrder:i,surfaceCount:items.length,architectureSymbol:true}));};
 const part=(items,type)=>items.forEach(p=>Object.assign(p,{partType:type,partGroup:items[0].id,partScale:1,partAngle:0,architectureSymbol:true}));
 const beam=(x,y,u,v)=>{const dx=u-x,dy=v-y,len=Math.hypot(dx,dy)||1,nx=-dy/len*9,ny=dx/len*9;const q=[line([x+nx,y+ny],[u+nx,v+ny]),line([x-nx,y-ny],[u-nx,v-ny])];group(q,'frame','strip');part(q,'beam')};
 function rotor(x,y,r){const ring=ellipse(x,y,r,r,{visualRole:'ring'}),hub=ellipse(x,y,8,8,{visualRole:'hub'});const blades=[curve([x-r*.85,y-8],[x-r*.5,y-27],[x+r*.48,y+6],[x+r*.85,y+8]),curve([x-r*.85,y-8],[x-r*.48,y-6],[x+r*.5,y+27],[x+r*.85,y+8])];group(blades,'blade','strip');part([ring,hub,...blades],'rotor');}
 function wing(side,rootY,tipX,tipY,tailY,organic=false){const p=(x,y)=>[450+side*x,y],root=rootY>=400?25:47,rear=rootY>=400?19:52;const q=[curve(p(root,rootY),p(tipX*.35,rootY-26),p(tipX*.78,tipY-16),p(tipX,tipY)),curve(p(tipX,tipY),p(tipX*.90,tipY+(organic?96:24)),p(tipX*.40,tailY+14),p(rear,tailY)),curve(p(rear,tailY),p(rear-5,tailY-26),p(root-4,rootY+25),p(root,rootY))];group(q,'shell');part(q,'fin');}
 if(type==='single'){
  beam(450,470,450,602);rotor(450,307,150);
  const q=[curve([444,570],[405,552],[391,560],[391,578]),curve([391,578],[406,594],[424,592],[444,586]),line([444,586],[444,570])];group(q,'shell');part(q,'fin');
  // Tail anti-torque rotor is represented as a distinct conceptual symbol.
  rotor(450,603,28);
 }else if(type==='hybrid'){
  for(const side of [-1,1]){wing(side,250,304,245,390);const x=450+side*155;const q=[curve([x-19,208],[x-28,260],[x-28,360],[x-19,440]),curve([x-19,440],[x-12,462],[x+12,462],[x+19,440]),curve([x+19,440],[x+28,360],[x+28,260],[x+19,208]),curve([x+19,208],[x+12,186],[x-12,186],[x-19,208])];group(q,'frame');part(q,'beam');rotor(x,208,48);rotor(x,440,48);wing(side,410,155,430,470)}
  // Forward propulsion symbol, distinct from four lift symbols.
  const p=ellipse(450,510,24,10,{visualRole:'pod',architectureSymbol:true});part([p],'pusher');
 }else if(type==='flapping'){
  for(const side of [-1,1]){wing(side,259,315,165,395,true);wing(side,411,157,436,469,true);
   const x=450+side*59;ellipse(x,278,10,10,{visualRole:'hub',architectureSymbol:true});
   for(const t of [0,1,2])curve([x,283+t*12],[450+side*125,260+t*28],[450+side*205,225+t*42],[450+side*(275-t*35),195+t*54],{visualRole:'detail'});
  }
 }
 return arr;
}
