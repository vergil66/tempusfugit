import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultPlan, validatePlan, newSession, times, toggle, advance, clock } from './model.ts';
test('default rhythm totals fifty minutes',()=>assert.equal(defaultPlan.movements.reduce((a,m)=>a+m.minutes,0),50));
test('pause freezes both clocks; resume excludes paused time',()=>{let s=toggle(newSession(),1000);s=toggle(s,61000);assert.deepEqual(times(s,90000),{total:60000,movement:60000});s=toggle(s,100000);assert.deepEqual(times(s,110000),{total:70000,movement:70000});});
test('elapsed time catches up after throttling and does not advance automatically',()=>{const s=toggle(newSession(),1000);assert.equal(times(s,301000).movement,300000);assert.equal(s.index,0);assert.equal(clock(180000-times(s,301000).movement),'00:00');});
test('manual advance resets only movement time, preserving running state',()=>{const s=advance(toggle(newSession(),1000),5,31000);assert.equal(s.index,1);assert.deepEqual(times(s,41000),{total:40000,movement:10000});});
test('advance while paused stays paused',()=>{const s=advance(newSession(),5,3000);assert.equal(s.startedAt,null);assert.equal(s.index,1);});
test('finish freezes clocks and start cannot restart completed session',()=>{let s=toggle(newSession(),0);for(let i=0;i<5;i++)s=advance(s,5,(i+1)*1000);assert.equal(s.complete,true);assert.equal(s.index,4);assert.deepEqual(times(s,100000),{total:5000,movement:1000});assert.deepEqual(toggle(s,100000),s);});
test('invalid integration or saved data rejected',()=>{for(const minutes of [0,-1,NaN,1.5,241])assert.throws(()=>validatePlan({...defaultPlan,periodMinutes:minutes}));assert.throws(()=>validatePlan({...defaultPlan,movements:[defaultPlan.movements[0],defaultPlan.movements[0]]}));assert.throws(()=>validatePlan(null));});
test('validation clones input and permits planned time mismatch',()=>{const p=validatePlan({...defaultPlan,periodMinutes:45});p.movements[0].minutes=4;assert.equal(defaultPlan.movements[0].minutes,3);});
test('clock rounds up, clamps, and supports long periods',()=>{assert.equal(clock(1),'00:01');assert.equal(clock(-1),'00:00');assert.equal(clock(7200000),'120:00');});

import { readRecovery } from './recovery.ts';
const recovery = (session = newSession(), savedAt = 100000) => JSON.stringify({ version:1, savedAt, plan:defaultPlan, session, student:true });
test('running recovery includes reload time without advancing phases',()=>{
  const restored = readRecovery(recovery(toggle(newSession(),1000)),200000)!;
  assert.equal(restored.session.index,0);
  assert.deepEqual(times(restored.session,200000),{total:199000,movement:199000});
  assert.equal(restored.student,true);
});
test('paused and completed recovery stay frozen',()=>{
  let s=toggle(toggle(newSession(),1000),31000);
  assert.deepEqual(times(readRecovery(recovery(s),200000)!.session,200000),{total:30000,movement:30000});
  for(let i=0;i<5;i++)s=advance(s,5,40000);
  assert.equal(readRecovery(recovery(s),200000)!.session.complete,true);
});
test('recovery rejects corrupt, expired, future and out-of-range state',()=>{
  for(const raw of ['bad', '{}', recovery(newSession(),0), recovery(newSession(),999999999), recovery({...newSession(),index:5}), recovery({...newSession(),elapsed:-1}), recovery({...newSession(),startedAt:200000})]) {
    assert.equal(readRecovery(raw,50000000),null);
  }
  assert.equal(readRecovery(recovery({...newSession(),index:5}),100001),null);
  assert.equal(readRecovery(recovery({...newSession(),elapsed:-1}),100001),null);
  assert.equal(readRecovery(recovery({...newSession(),startedAt:200000}),100001),null);
});
test('recovery retains the exact phase plan independently of presets',()=>{
 const p=structuredClone(defaultPlan);p.movements=p.movements.slice(0,2);
 const raw=JSON.stringify({version:1,savedAt:100000,plan:p,session:{...newSession(),index:1},student:false});
 assert.equal(readRecovery(raw,100100)!.plan.movements.length,2);
});
