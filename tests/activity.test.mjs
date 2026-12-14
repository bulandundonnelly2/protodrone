import test from 'node:test';
import assert from 'node:assert/strict';
import {beginActivity,setWorking} from '../lab/activity.mjs';

function element(tagName){
  const attributes=new Map();
  return {tagName,attributes,
    toggleAttribute:(k,on)=>on?attributes.set(k,''):attributes.delete(k),
    setAttribute:(k,v)=>attributes.set(k,v),removeAttribute:k=>attributes.delete(k)};
}

test('only the trigger is aria-busy so intermediate status messages stay live',()=>{
  const button=element('BUTTON'),message=element('P');
  const done=beginActivity(button,message);
  assert.equal(button.attributes.get('aria-busy'),'true');
  assert.ok(message.attributes.has('data-working'));
  assert.ok(!message.attributes.has('aria-busy'));
  done();done();
  assert.equal(button.attributes.size+message.attributes.size,0);
});

test('completion clears only the indicators still owned by this request',()=>{
  const first=element('BUTTON'),second=element('BUTTON'),slot=element('DIV');
  const done=beginActivity(first,slot);
  const finish=beginActivity(second,slot);
  done();
  assert.equal(first.attributes.size,0);
  assert.ok(second.attributes.has('aria-busy')&&slot.attributes.has('data-working'));
  finish();
  assert.equal(second.attributes.size+slot.attributes.size,0);
});

test('cancelled jobs cannot clear a replacement activity on the same control',()=>{
  const button=element('BUTTON'),status=element('P');
  const done=beginActivity(button,status);
  setWorking(false,button,status);
  assert.equal(button.attributes.size+status.attributes.size,0);
  setWorking(true,button,status);
  done();
  assert.ok(button.attributes.has('aria-busy')&&status.attributes.has('data-working'));
});
