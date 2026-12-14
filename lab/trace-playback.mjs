import {liftedTransform} from './trace-geometry.mjs';

// Each cue waits for its own animation. A paused stroke, hidden document,
// or disposed study cannot advance a separate clock in the model viewer.
export function tracePlayback(image,study,enter,controls,mark){
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const still=()=>motion.matches||!image.animate;
  const photo=image.querySelector('img'),group=image.querySelector('.ts-lines');
  const lines=[...group.querySelectorAll('path')];
  const lift=liftedTransform(study),running=new Set();
  let generation=0,step=0,playing=false,paused=false,done=false;
  function update(){
    const label=done?'Replay':still()?'Next':playing?(paused?'Resume':'Pause'):step?'Continue':'Play';
    controls(step,label);
  }
  function cancel(){
    generation++;playing=paused=false;
    for(const a of running)a.cancel();
    running.clear();
  }
  function pause(){
    if(!playing||paused)return;
    paused=true;
    for(const a of running)a.pause();
    update();
  }
  async function animate(el,frames,duration,delay=0,easing='linear'){
    const a=el.animate(frames,{duration,delay,easing,fill:'both'});
    running.add(a);
    if(paused)a.pause();
    try{await a.finished}
    finally{running.delete(a);a.cancel()}
  }
  const hold=ms=>animate(image,[{},{}],ms);
  function draw(paths,ms){
    return Promise.all(paths.map((path,i)=>animate(path,
      [{strokeDashoffset:'1'},{strokeDashoffset:'0'}],ms,i*115,'ease-in-out')));
  }
  function setFrame(next){
    step=next;
    image.dataset.step=String(next);
    group.style.visibility=next===0?'hidden':'visible';
    group.style.transform=next<2?'none':lift;
    photo.style.opacity=next<2?'1':'0';
    done=next===3;
    enter(next);
    update();
  }
  function jump(next){
    cancel();
    if(next===3&&step!==3){
      // Keep a separate, static linked-curves cue for keyboard navigation.
      setFrame(2);
      step=3;
      if(enter(3,true).length){mark('links-start');update();return}
    }
    setFrame(next);
  }
  async function run(){
    if(done)jump(0);
    const id=++generation;
    playing=true;paused=false;update();
    try{
      if(step===0){
        await hold(900);
        if(id!==generation)return;
        setFrame(1);mark('stroke-start');
        await draw(lines,1550);
        if(id!==generation)return;
        mark('stroke-finish');
        await hold(450);
      }
      if(id!==generation)return;
      if(step===1){
        setFrame(2);
        await Promise.all([
          animate(photo,[{opacity:1},{opacity:0}],470),
          animate(group,[{transform:'translate(0px,0px) scale(1)'},{transform:lift}],850,340,'cubic-bezier(.22,.7,.2,1)')
        ]);
        if(id!==generation)return;
        mark('abstract-finish');
        await hold(650);
      }
      if(id!==generation)return;
      step=3;
      const targets=enter(3,true);
      update();
      if(targets.length){
        mark('links-start');
        await draw(targets,900);
        if(id!==generation)return;
        await hold(250);
      }
      if(id!==generation)return;
      playing=false;setFrame(3);
    }catch(error){
      if(id===generation){
        // Static navigation remains available on partial WAAPI implementations.
        jump(Math.min(step,2));
        if(error.name!=='AbortError')console.warn('Trace playback unavailable',error.name);
      }
    }
  }
  function toggle(){
    if(still()){jump(done?0:Math.min(3,step+1));return}
    if(!playing&&step===3&&!done){jump(3);return}
    if(!playing){run();return}
    if(!paused){pause();return}
    paused=false;
    for(const a of running)a.play();
    update();
  }
  const hide=()=>{if(document.hidden)pause()};
  const change=()=>jump(step);
  motion.addEventListener('change',change);
  document.addEventListener('visibilitychange',hide);
  return {
    jump,pause,toggle,
    start(auto){jump(0);if(auto&&!still()&&!document.hidden)run()},
    dispose(){cancel();motion.removeEventListener('change',change);document.removeEventListener('visibilitychange',hide)}
  };
}
