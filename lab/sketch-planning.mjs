// Only the optional planning step can fall back. Discovery must have completed.
const pending=new WeakMap();
export function cancelSketchPlan(button){
 pending.get(button)?.cancel();
}
export async function planSketch(request, payload, button, delay=6000){
 cancelSketchPlan(button);
 const controller=new AbortController();
 let manual=false;
 const useLocal=()=>{manual=true;controller.abort()};
 const cleanup=()=>{
  clearTimeout(timer);
  button.removeEventListener('click',useLocal);
  if(pending.get(button)===job){
   button.hidden=true;
   pending.delete(button);
  }
 };
 const job={cancel(){cleanup();controller.abort()}};
 pending.set(button,job);
 const timer=setTimeout(()=>{button.hidden=false},delay);
 button.addEventListener('click',useLocal);
 try{
  return await request(payload,controller.signal);
 }catch(error){
  if(pending.get(button)!==job)throw error;
  if(!manual&&!['timeout','upstream','quota','offline'].includes(error.code))throw error;
  const d=payload.direction;
  const archetype=d.form==='auto'?(d.compatible.includes(d.recommended)?d.recommended:d.compatible[0]):d.form;
  if(!archetype||archetype==='hybrid')throw error;
  return {archetype,adaptationPlans:[],localReason:manual?'Local sketch selected.':error.code==='timeout'?'AI planning timed out.':'AI planning is temporarily unavailable.'};
 }finally{
  cleanup();
 }
}
