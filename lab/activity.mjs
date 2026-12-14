// Controls announce that they are busy. Keep the live status outside
// aria-busy so that its intermediate messages are announced immediately.
const owners=new WeakMap();
export function setWorking(active,...elements){
  for(const el of elements){
    owners.delete(el);
    el.toggleAttribute('data-working',active);
    if(el.tagName==='BUTTON'){
      if(active)el.setAttribute('aria-busy','true');
      else el.removeAttribute('aria-busy');
    }
  }
}

// Use a separate completion handle for each asynchronous job. An older
// response must never dismiss a newer job using the same control.
export function beginActivity(...elements){
  const finish=()=>{
    for(const el of elements)if(owners.get(el)===finish)setWorking(false,el);
  };
  setWorking(true,...elements);
  for(const el of elements)owners.set(el,finish);
  return finish;
}

// Let the browser paint the indicator before a CPU-heavy geometry or file pass.
export function paintActivity(){
  return new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
}
