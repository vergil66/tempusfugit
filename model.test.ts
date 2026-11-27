
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  defaultPlan,
  validatePlan,
  newSession,
  times,
  toggle,
  advance,
  clock,
  movementDuration,
  adjustMovementDuration,
  autoAdvance
} from './model.ts';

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


test('movement duration initially matches the class plan', () => {
  const movement = defaultPlan.movements[2];
  const session = newSession();
  
  assert.equal(movementDuration(session, movement), 25);
});

test('extending a movement preserves the original plan', () => {
  const movement = defaultPlan.movements[2];
  
  const session = adjustMovementDuration(
    newSession(), movement, 5, 1000
  );
  
  assert.equal(movementDuration(session, movement), 30);
  assert.equal(movement.minutes, 25);
});

test('adjusting time preserves elapsed classroom time', () => {
  const movement = defaultPlan.movements[0];
  
  const running = toggle(newSession(), 1000);
  
  const adjusted = adjustMovementDuration(
    running, movement, 2, 61000
  );
  
  assert.deepEqual(
    times(adjusted, 61000),
    { total: 60000, movement: 60000 }
  );
  
  assert.equal(adjusted.startedAt, 1000);
  assert.equal(movementDuration(adjusted, movement), 5);
});

test('cannot shorten a running movement below elapsed time', () => {
  const movement = defaultPlan.movements[2];
  const running = toggle(newSession(), 1000);
  
  // 12 minutes have elapsed.
  const now = 721000;
  
  assert.throws(() =>
    adjustMovementDuration(running, movement, -15, now)
  );
  
  // Shortening from 25 to 15 minutes is permitted.
  const adjusted = adjustMovementDuration(
    running, movement, -10, now
  );
  
  assert.equal(movementDuration(adjusted, movement), 15);
  assert.equal(times(adjusted, now).movement, 720000);
});

test('paused movements retain their elapsed-time safeguard', () => {
  const movement = defaultPlan.movements[2];
  
  let session = toggle(newSession(), 1000);
  session = toggle(session, 721000);
  
  // Paused after 12 minutes.
  assert.throws(() =>
    adjustMovementDuration(session, movement, -15, 900000)
  );
  
  const adjusted = adjustMovementDuration(
    session, movement, -10, 900000
  );
  
  assert.equal(movementDuration(adjusted, movement), 15);
  assert.equal(adjusted.startedAt, null);
});

test('invalid adjustments are rejected', () => {
  const movement = defaultPlan.movements[0];
  
  assert.throws(() =>
    adjustMovementDuration(newSession(), movement, -3, 1000)
  );
  
  assert.throws(() =>
    adjustMovementDuration(newSession(), movement, 1.5, 1000)
  );
  
  assert.throws(() =>
    adjustMovementDuration(newSession(), movement, 238, 1000)
  );
  
  const finished = {
    ...newSession(),
    complete: true
  };
  
  assert.deepEqual(
    adjustMovementDuration(finished, movement, 2, 1000),
    finished
  );
});

test('auto-advance respects an extended movement', () => {
  const movements = defaultPlan.movements;
  
  let session = toggle(newSession(), 1000);
  
  // Extend the first movement from 3 to 5 minutes.
  session = adjustMovementDuration(
    session, movements[0], 2, 1000
  );
  
  // At 4 minutes, remain in the first movement.
  const before = autoAdvance(session, movements, 241000);
  
  assert.equal(before.index, 0);
  assert.equal(before.complete, false);
  
  // At 5 minutes, advance to the second movement.
  const after = autoAdvance(session, movements, 301000);
  
  assert.equal(after.index, 1);
  assert.equal(after.movementElapsed, 0);
  assert.equal(after.elapsed, 300000);
});

test('auto-advance respects a shortened movement', () => {
  const movements = defaultPlan.movements;
  
  let session = toggle(newSession(), 1000);
  
  // Shorten the first movement from 3 to 2 minutes.
  session = adjustMovementDuration(
    session, movements[0], -1, 1000
  );
  
  const after = autoAdvance(session, movements, 121000);
  
  assert.equal(after.index, 1);
  assert.equal(after.movementElapsed, 0);
  assert.equal(after.elapsed, 120000);
});

test('auto-advance carries excess time through adjusted movements', () => {
  const movements = defaultPlan.movements;
  
  let session = toggle(newSession(), 1000);
  
  // First movement: 3 minutes -> 5 minutes.
  session = adjustMovementDuration(
    session, movements[0], 2, 1000
  );
  
  // Second movement: 10 minutes -> 8 minutes.
  session = adjustMovementDuration(
    session, movements[1], -2, 1000
  );
  
  // 14 minutes elapsed:
  // 5 minutes in movement 1
  // 8 minutes in movement 2
  // 1 minute in movement 3
  const after = autoAdvance(session, movements, 841000);
  
  assert.equal(after.index, 2);
  assert.equal(after.movementElapsed, 60000);
  assert.equal(after.elapsed, 840000);
  
  // Adjustments remain available after advancement.
  assert.equal(movementDuration(after, movements[0]), 5);
  assert.equal(movementDuration(after, movements[1]), 8);
});

test('recovery preserves adjusted durations', () => {
  const movement = defaultPlan.movements[0];
  
  let session = toggle(newSession(), 1000);
  session = adjustMovementDuration(
    session, movement, 2, 1000
  );
  
  const restored = readRecovery(
    recovery(session),
    100100
  );
  
  assert.ok(restored);
  assert.equal(
    movementDuration(restored.session, movement),
    5
  );
  assert.equal(restored.session.startedAt, 1000);
});

test('recovery preserves paused adjustments', () => {
  const movement = defaultPlan.movements[0];
  
  let session = toggle(newSession(), 1000);
  session = adjustMovementDuration(
    session, movement, 2, 1000
  );
  session = toggle(session, 61000);
  
  const restored = readRecovery(
    recovery(session),
    100100
  );
  
  assert.ok(restored);
  assert.equal(restored.session.startedAt, null);
  assert.equal(
    movementDuration(restored.session, movement),
    5
  );
});

test('recovery rejects invalid duration adjustments', () => {
  const invalidAdjustments = [
    { unknown: 2 },
    { latin: 1.5 },
    { latin: -3 },
    { latin: 238 },
    { latin: '2' },
    null,
    []
  ];
  
  for (const adjustments of invalidAdjustments) {
    const session = {
      ...newSession(),
      durationAdjustments: adjustments
    };
    
    assert.equal(
      readRecovery(recovery(session as any), 100100),
      null
    );
  }
});

test('recovery accepts older sessions without adjustments', () => {
  const restored = readRecovery(
    recovery(newSession()),
    100100
  );
  
  assert.ok(restored);
  assert.equal(
    restored.session.durationAdjustments,
    undefined
  );
  assert.equal(
    movementDuration(
      restored.session,
      defaultPlan.movements[0]
    ),
    3
  );
});

