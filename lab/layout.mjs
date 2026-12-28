import {studies} from './studies.mjs';
import {keys} from './geometry.mjs';

const icons={
  tour:'M22 12a10 10 0 11-20 0 10 10 0 1120 0ZM10 8.5l5.5 3.5-5.5 3.5z',
  folder:'M3 18V5a1 1 0 011-1h5l2 3h8a1 1 0 011 1v2M3 19h16l3-9H6z',
  arrow:'M4 12h16m-6-6 6 6-6 6',
  link:'M6 18 18 6M7 6h11v11',
  plus:'M5 12h14M12 5v14', minus:'M5 12h14',
  close:'M5 5l14 14M5 19 19 5',
  check:'m4 12 5 5L20 6',
  download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  cross:'M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6M10 12h4m-2-2v4',
  box:'m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10',
  expand:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
  orbit:'M15 6c4 .7 7 3 7 6s-4 6-10 6S2 15 2 12s3-5 7-6M6 3l3 3-3 4',
  papers:'M3 4q5-1 9 2 4-3 9-2v15q-5-1-9 2-4-3-9-2zM12 6v15',
  graph:'M3 3v17h18M6 14l4-5 4 3 6-8',
  reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  help:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M9 9a3 3 0 116 0c0 2.5-3 2.5-3 5M12 17v.1',
  layers:'m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5',
  leaf:'M21 3C17 5 7 2 5 10S9 22 15 18q6-3 6-15ZM3 21 15 9',
  pen:'m5 14 11-11 5 5-11 11-7 2zm8-8 5 5'
};
export const icon=name=>'<svg class="pd-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[name]+'"/></svg>';
export const link=(url,label)=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+label+' '+icon('link')+'</a>';
export const tool=(id,name,label)=>'<button type="button" class="pd-tool" id="'+id+'" aria-label="'+label+'" title="'+label+'">'+icon(name)+'</button>';
export const credit=s=>link(s.url,'Photo by '+s.credit)+' · '+link(s.licenseURL,s.license)+' · Resized for display';

export function layout(logo){
  return `
  <div class="pd-nav">
    <div class="pd-brand">${logo} <span>PROTODRONE</span></div>
    <nav aria-label="Workspace">
      <span aria-current="page">${icon('leaf')}Biomimicry lab</span>
      <a href="#studio" id="pdStudio">${icon('pen')}Design studio</a>
      <button type="button" id="pdTour" aria-haspopup="dialog" aria-controls="studioTour" title="Take the Design Studio tour">${icon('tour')}Take tour</button>
    </nav>
    <div class="pd-navtools">
      <button class="pd-work" id="pdPresent">${icon('expand')}Present</button>
      <button id="pdOpen">${icon('folder')}<span>Open project</span></button>
      ${tool('pdHelp','help','How to use the lab')}
    </div>
  </div>
  <div class="pd-pair">
    <section class="pd-source" aria-labelledby="pdName">
      <img id="pdSpecimen" alt="" fetchpriority="high">
      <div class="pd-sourceTop">
        <span class="pd-kicker">${icon('cross')}Natural model</span>
        ${tool('pdFull','expand','Inspect full photograph and credit')}
      </div>
      <button id="pdPoint" aria-label="Inspect detail in the original photograph">
        <i></i><span></span>
      </button>
      <div class="pd-bio">
        <div class="pd-taxon"><h1 id="pdName"></h1><i id="pdLatin"></i></div>
        <p id="pdObservation"></p>
        <button id="pdEvidence">${icon('papers')}Research & evidence ${icon('link')}</button>
      </div>
    </section>
    <button class="pd-bridge" id="pdBridge" aria-label="Trace the adaptation" title="Trace the adaptation">${icon('arrow')}</button>
    <section class="pd-design" aria-labelledby="pdTitle">
      <div class="pd-lightbox" id="pdView">
        <div class="pd-viewbar">
          <span class="pd-kicker">${icon('box')}Drone concept</span>
          <div class="pd-switch" role="group" aria-label="Model view">
            <button id="pd3d" aria-pressed="true">3D</button>
            <button id="pdDetail" aria-pressed="false" title="Isolate the adapted component">Detail</button>
            <button id="pdPlan" aria-pressed="false">Plan</button>
          </div>
          <button id="pdBaseline" aria-pressed="false" title="Switch between the original airframe and your design">${icon('layers')}<span>Baseline</span></button>
          ${tool('pdExpand','expand','Enlarge drone view')}
        </div>
        <div class="pd-stage">
          <canvas id="pdModel" tabindex="0" aria-label="3D drone. Drag or use the arrow keys to orbit. Press Home to reset."></canvas>
          <div id="pdBlueprint"></div>
          <div class="pd-zoom">${tool('pdZoomIn','plus','Zoom in')}${tool('pdZoomOut','minus','Zoom out')}${tool('pdReset','reset','Reset camera')}</div>
        </div>
        <div class="pd-viewfoot">
          <span id="pdCaption"></span>
          <button id="pdChecks">Design checks</button><span id="pdHint">${icon('orbit')}Drag to rotate</span>
        </div>
      </div>
      <div class="pd-build">
        <div class="pd-titleline"><h2 id="pdTitle"></h2><button id="pdReview">${icon('graph')}Engineering review ${icon('link')}</button></div>
        <p id="pdProposal"></p>
        <div class="pd-controls">
          <div class="pd-param">
            <label for="pdRange"><span id="pdParameter"></span><output id="pdValue" for="pdRange"></output></label>
            <input id="pdRange" type="range">
          </div>
          <button id="pdEdit" class="pd-primary">Edit in studio ${icon('arrow')}</button>
        </div>
        <div id="pdMessage" role="status"></div>
      </div>
    </section>
  </div>
  <section class="pd-library" aria-labelledby="pdLibTitle">
    <div class="pd-libhead">
      <h2 id="pdLibTitle">Explore nature</h2>
      <button type="button" id="pdLabTint" aria-pressed="true">${icon('cross')} Highlight links</button>
      <button id="pdResumeReview" hidden>Review my design ↗</button>
      <span id="pdMix">Use + to combine adaptations</span>
      <button id="pdClear" hidden>Clear pins</button>
    </div>
    <div class="pd-gallery">
      ${keys.map(key=>`<div class="pd-card" data-species="${key}">
        <button class="pd-select" data-pick="${key}">
          <img src="${studies[key].photo}" alt="" style="object-position:${key==='owl'?'50% 67%':studies[key].position}">
          <span><strong>${studies[key].name}</strong><small>${studies[key].topic}</small></span>
        </button>
        <button class="pd-pin" data-pin="${key}"></button>
      </div>`).join('')}
      <button id="pdCustom">${icon('plus')}<span>Own reference<small>Search or upload</small></span></button>
    </div>
  </section>
  <dialog id="pdReader" aria-labelledby="pdReadTitle">
    <div class="pd-readerhead"><div><span class="pd-kicker" id="pdReadLabel"></span><h2 id="pdReadTitle"></h2></div>
      <button id="pdDownload" aria-label="Export study as printable HTML">${icon('download')}<span>Export study</span></button>${tool('pdClose','close','Close window')}</div>
    <div class="pd-tabs" role="group" aria-label="Review section">
      <button data-read="evidence">Research</button>
      <button data-read="geometry">Geometry</button>
      <button data-read="aero">Hover analysis</button>
      <button data-read="test">Test plan</button>
    </div>
    <div id="pdPage"></div>
  </dialog>`;
}
