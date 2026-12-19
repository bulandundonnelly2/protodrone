import {planView,esc} from './studio-report.mjs';
export const fmt=(v,d=2)=>v==null?'—':Number(v.toFixed(d)).toLocaleString('en-GB',{maximumFractionDigits:d});
const dist=(n,book)=>fmt(n*(book.scale||1))+(book.scale?' mm':' u');
const massLabel=(centre,book)=>'X '+dist(centre.x,book)+' · Y '+dist(centre.y,book);
export function findings({pair,cuts,links,groups,centre,warnings,engineering},book){
  const rows=[
    ['gap','Rotor clearance',pair?dist(pair.gap,book):'Unassessed',
      pair?pair.a.label+' / '+pair.b.label+' · '+(pair.gap<=0?'Envelopes touch or overlap in plan. Check the spacing.':'Closest envelope edges in plan. Ducts count towards the radius.'):'Requires two tagged rotor or fan rings.',pair?.ids],
    ['links','Attachments',links?links.loose.length+' isolated':'Unassessed',
      links?.loose.length?links.loose.map(g=>g.label).join(', ')+' · Check the joint to the frame.':
        links?'Checked '+links.count+' outlines for a continuous path to the body in plan.':'Requires a tagged body and at least one attachment.',
      links?.loose.flatMap(g=>g.ids)],
    ['cuts','Cut-out area',cuts.total?fmt(cuts.removed*(book.scale||1)**2/(book.scale?100:1))+(book.scale?' cm²':' u²'):'Unassessed',
      cuts.invalid.length?cuts.invalid.length+' rejected opening(s). Check containment and overlap.':
        cuts.total?'Area removed from tagged arms and decks. Excludes bevels and skin.':'Requires a tagged arm or deck.',
      cuts.invalid.length?cuts.invalid:cuts.ids],
    ['wall','Thinnest web',cuts.wall===null?'Unassessed':dist(cuts.wall,book),
      cuts.wall===null?'Requires an opening.':book.scale?'Minimum edge distance around openings. Your limit is '+book.minimum+' mm.':'Set a scale below to check your manufacturing limit.',cuts.wallIds],
    ['mass','Mass centre',centre?fmt(centre.mass)+' g · '+centre.known+'/'+groups.length:'Enter masses',
      centre?(centre.known<groups.length?'Partial · ':'')+massLabel(centre,book)+' from the drawing origin.':'Estimate the in-plane centre using the masses below.',groups.filter(g=>book.masses[g.key]).flatMap(g=>g.ids)]
  ];
  const conflict=warnings.find(w=>w.key==='pusher');
  if(conflict)rows.unshift(['pusher','Pusher clearance','Overlap','Move the propeller sweep clear of the airframe and other propellers.',conflict.ids]);
  if(engineering){
    const {checks,errors}=engineering;
    const balance=checks.balance;
    if(balance.capacity!=null)rows.unshift(['hover','Static hover',fmt(balance.capacity)+'× thrust / weight',balance.reason||({pass:'Roll and pitch balance possible under Studio assumptions.',warning:'At the limit. No reserve in at least one direction.',unverified:'Enter the centre of gravity in Studio.'}[balance.state]),[]]);
    if(checks.groundGap!=null)rows.unshift(['ground','Rear propeller',dist(checks.groundGap,book),'Measured above the level skid centreline. Tilt and flex are unverified.',[]]);
    if(checks.bodyGap!=null)rows.unshift(['bodyGap','Rotor to fuselage',dist(checks.bodyGap,book),'Smallest separation in plan including blade reach.',[]]);
    if(errors.length)rows.unshift(['engineering','Engineering checks','Blocked',errors.join(' '),checks.failures.flatMap(f=>f.ids)]);
  }
  return rows.map(([key,title,value,note,ids])=>({key,title,value,note,ids:ids||[],warn:warnings.some(w=>w.key===key)}));
}
export function checksPanel(stats,book){
  return `<div class="wb-eyebrow">02 / Plan geometry</div>
    <h2>Design checks</h2><p>Choose a check to locate it on the drawing.</p>
    <div id="wbFindings"></div>
    <div class="wb-fields">
      <label>Millimetres per unit<input type="number" id="wbScale" min=".001" max="1000" step="any" value="${book.scale??''}" placeholder="Unscaled"></label>
      <label>Minimum web · mm<input type="number" id="wbMinimum" min=".01" max="1000" step="any" required value="${book.minimum}"></label>
    </div>
    <details id="wbMasses"><summary>Component masses · g</summary>
      <p>Each mass acts at its plan bounding-box centre. Blank entries are excluded. The origin is the centre of the sketch, with +Y up.</p>
      <div class="wb-fields">${stats.groups.map((g,i)=>`<label>${esc(g.label)}<input data-mass="${i}" min=".001" max="1000000" step="any" type="number" placeholder="Unknown" value="${book.masses[g.key]??''}"></label>`).join('')}</div>
    </details>
    <p class="wb-note">These checks use sampled outlines of recognised parts. Freehand lines, vertical spacing, load paths and material properties require separate review. A projected contact cannot establish a physical joint.</p>`;
}
export function checkRows(rows,selected){
  return rows.map(r=>`<button class="wb-row" data-row="${r.key}" aria-pressed="${r.key===selected}" data-warn="${r.warn}">
    <span>${r.warn?'⚠ ':''}${r.title}</span><b>${esc(r.value)}</b><small>${esc(r.note)}</small></button>`).join('');
}
export function annotatedPlan(view,stats,ids,row){
  let markup=planView(view,ids);
  if(!stats.box)return markup;
  const unit=Math.max(stats.box.w,stats.box.h,1)/600;
  const {centre,pair}=stats;
  const colour=row?.warn?'#ffba69':'#c5ff7b';
  if(row?.warn)markup=markup.replaceAll('#c6ff77',colour).replaceAll('#537b37','#955525');
  let annotations='';
  if(row?.key==='gap'&&pair){
    const [x,y,s,t]=pair.line;
    for(const d of [pair.a,pair.b])annotations+=`<circle cx="${d.x}" cy="${-d.y}" r="${d.r}" stroke-dasharray="5 4" />`;
    annotations+=`<path d="M${x} ${-y}L${s} ${-t}" stroke-width="${unit*3}"/>
      <circle cx="${x}" cy="${-y}" r="${unit*4}" fill="${colour}"/><circle cx="${s}" cy="${-t}" r="${unit*4}" fill="${colour}"/>`;
  }
  if(centre&&row?.key==='mass'){
    annotations+=`<g transform="translate(${centre.x} ${-centre.y}) scale(${unit})" stroke="#fff" stroke-width="2">
      <circle r="12" fill="#12201d"/><path fill="#c5ff7b" d="M0 0V-12A12 12 0 0 1 12 0H0V12A12 12 0 0 1 -12 0Z"/>
      <path d="M0 -19V19M-19 0H19"/></g>`;
  }
  return markup.replace('</svg>',`<g stroke="${colour}" stroke-width="${unit*1.7}" fill="none">${annotations}</g></svg>`);
}
