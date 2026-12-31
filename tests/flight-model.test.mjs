import test from 'node:test';
import assert from 'node:assert/strict';
import {estimate,verificationNotice} from '../lab/flight-model.mjs';

const g={fixed:false,span:.45,front:.02,side:.03,armLever:.18,minRotorSpacing:.22};
const q={mass:1000,payload:0,rho:1.225,speed:0,gust:0,efficiency:60,aux:5,usable:36,diameter:5,cd:1,sideCd:1,thrust:20,reserve:20};
const wing={fixed:true,span:1,front:.01,side:.05};
const f={...q,speed:15,area:1500,cl:1.2,cd:.045,oswald:.8,thrust:10};
const read=(r,n)=>r.results.find(x=>x[0]===n)?.[1];
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
test('hover power is consistent with ideal momentum theory and effective efficiency',()=>{
 const r=estimate(g,q),w=9.80665,A=Math.PI*(5*.0254)**2,vi=Math.sqrt(w/(2*q.rho*A)),p=w*vi/.6+5;
 close(read(r,'Electrical demand'),p);
 close(read(r,'Estimated endurance'),36*60/p);
 close(read(r,'Required thrust'),w);
 close(read(r,'Arm moment proxy'),w/4*.18);
 assert.equal(r.verification,'unverified');assert.equal(r.verificationNotice,verificationNotice);
});
test('dynamic pressure, drag and independent gust force scale with speed squared',()=>{
 const a=estimate(g,{...q,speed:5,gust:3}),b=estimate(g,{...q,speed:10,gust:6});
 close(read(b,'Dynamic pressure'),4*read(a,'Dynamic pressure'));
 close(read(b,'Estimated drag'),4*read(a,'Estimated drag'));
 close(read(b,'Gust side force'),4*read(a,'Gust side force'));
 close(read(estimate(g,{...q,speed:5,gust:6}),'Estimated endurance'),read(a,'Estimated endurance'));
});
test('unknown thrust means no payload or confirmation of sustained flight',()=>{
 const r=estimate(g,{...q,thrust:null});
 assert.equal(r.ok,null);assert.equal(read(r,'Payload estimate'),null);assert.ok(read(r,'Estimated endurance')>0);
 assert.match(r.note,/conditional/);
});
test('thrust reserve reduces estimated payload; inadequate thrust suppresses endurance',()=>{
 const r=estimate(g,q),noReserve=estimate(g,{...q,reserve:0});
 assert.ok(read(r,'Payload estimate')<read(noReserve,'Payload estimate'));
 close(read(r,'Payload estimate'),16/9.80665*1000-1000);
 const low=estimate(g,{...q,thrust:10});assert.equal(low.ok,false);assert.equal(read(low,'Estimated endurance'),null);
});
test('touching and overlapping nominal disks suppress independent-disk power',()=>{
 const r=estimate({...g,minRotorSpacing:5*.0254},q);
 assert.equal(r.ok,false);assert.equal(read(r,'Electrical demand'),null);assert.equal(read(r,'Payload estimate'),null);
});
test('fixed-wing drag polar, stall and wing moment agree with the analytical model',()=>{
 const r=estimate(wing,f),S=.15,Q=.5*f.rho*f.speed**2,W=9.80665,AR=1/S,CL=W/(Q*S);
 close(read(r,'Estimated drag'),Q*S*(f.cd+CL**2/(Math.PI*f.oswald*AR)));
 close(read(r,'Wing root moment'),W/8);
 close(read(r,'Estimated stall speed'),Math.sqrt(2*W/(f.rho*S*f.cl)));
 const stalled=estimate(wing,{...f,speed:5});assert.equal(stalled.ok,false);
 assert.equal(read(stalled,'Estimated drag'),null);assert.equal(read(stalled,'Estimated endurance'),null);assert.equal(read(stalled,'Wing root moment'),null);
 const unknown=estimate(wing,{...f,thrust:null});assert.equal(unknown.ok,null);assert.equal(read(unknown,'Payload estimate'),null);
});
test('invalid input cannot produce a nominal result',()=>{
 assert.throws(()=>estimate(g,{...q,mass:0}),/Base mass/);
 assert.throws(()=>estimate(g,{...q,efficiency:120}),/Efficiency/);
 assert.throws(()=>estimate(wing,{...f,speed:0}),/Fixed-wing airspeed/);
 assert.throws(()=>estimate(g,{...q,reserve:100}),/reserve/);
});
