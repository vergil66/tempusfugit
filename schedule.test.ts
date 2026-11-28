
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  parseTime,
  validateSchedule,
  validateCalendar,
  localDateKey,
  resolveSchedule,
  buildSchoolDay,
  getSchoolDayState,
  type SchoolCalendar,
  type BellSchedule
} from './schedule.ts';

/*
 * Fictional schedules for testing.
 * These are not actual school bell schedules.
 */

const regular: BellSchedule = {
  id: 'regular',
  name: 'Regular Day',
  blocks: [
    {
      id: 'p1',
      title: 'Period 1',
      kind: 'class',
      start: '08:00',
      end: '08:50'
    },
    {
      id: 'p2',
      title: 'Period 2',
      kind: 'class',
      start: '08:55',
      end: '09:45'
    },
    {
      id: 'p3a',
      title: 'Period 3',
      kind: 'class',
      start: '09:50',
      end: '10:15'
    },
    {
      id: 'lunch',
      title: 'Lunch',
      kind: 'lunch',
      start: '10:15',
      end: '10:45'
    },
    {
      id: 'p3b',
      title: 'Period 3',
      kind: 'class',
      start: '10:45',
      end: '11:10'
    },
    {
      id: 'p4',
      title: 'Period 4',
      kind: 'class',
      start: '11:15',
      end: '13:00'
    },
    {
      id: 'p5',
      title: 'Period 5',
      kind: 'class',
      start: '13:05',
      end: '15:15'
    }
  ]
};

const lateArrival: BellSchedule = {
  id: 'late',
  name: 'Late Arrival',
  blocks: [
    {
      id: 'p1',
      title: 'Period 1',
      kind: 'class',
      start: '09:00',
      end: '12:00'
    },
    {
      id: 'p2',
      title: 'Period 2',
      kind: 'class',
      start: '12:05',
      end: '15:15'
    }
  ]
};

const shortened: BellSchedule = {
  id: 'short',
  name: 'Shortened Day',
  blocks: [
    {
      id: 'p1',
      title: 'Period 1',
      kind: 'class',
      start: '08:00',
      end: '10:00'
    },
    {
      id: 'p2',
      title: 'Period 2',
      kind: 'class',
      start: '10:05',
      end: '12:00'
    }
  ]
};

const calendar: SchoolCalendar = validateCalendar({
  version: 1,
  schedules: [regular, lateArrival, shortened],
  weekdays: {
    monday: 'regular',
    tuesday: 'late',
    wednesday: 'regular',
    thursday: 'regular',
    friday: 'regular'
  },
  overrides: {
    '2026-12-04': 'short',
    '2026-12-25': null
  }
});

/*
 * All dates are deliberately constructed
 * in the computer's local timezone.
 */
const monday = (
  hour: number,
  minute = 0,
  second = 0,
  ms = 0
) => new Date(
  2026, 10, 30, hour, minute, second, ms
);

const MINUTE = 60_000;

// ----------------------------------------
// Time parsing
// ----------------------------------------

test('valid HH:mm times convert to minutes', () => {
  assert.equal(parseTime('00:00'), 0);
  assert.equal(parseTime('08:00'), 480);
  assert.equal(parseTime('15:15'), 915);
  assert.equal(parseTime('23:59'), 1439);
});

test('invalid time formats are rejected', () => {
  for (const value of [
    '8:00', '24:00', '12:60',
    '08:00 AM', '', null, 480
  ]) {
    assert.throws(() => parseTime(value));
  }
});

// ----------------------------------------
// Schedule validation
// ----------------------------------------

test('valid schedules are cloned', () => {
  const result = validateSchedule(regular);

  assert.deepEqual(result, regular);
  assert.notEqual(result, regular);
  assert.notEqual(result.blocks, regular.blocks);
  assert.notEqual(result.blocks[0], regular.blocks[0]);
});

test('empty schedules are rejected', () => {
  assert.throws(() =>
    validateSchedule({ ...regular, blocks: [] })
  );
});

test('overlapping blocks are rejected', () => {
  const invalid = structuredClone(regular);
  invalid.blocks[1].start = '08:40';

  assert.throws(() => validateSchedule(invalid));
});

test('out-of-order blocks are rejected', () => {
  const invalid = structuredClone(regular);
  invalid.blocks.reverse();

  assert.throws(() => validateSchedule(invalid));
});

test('zero-length and reversed blocks are rejected', () => {
  for (const end of ['08:00', '07:59']) {
    const invalid = structuredClone(regular);
    invalid.blocks[0].end = end;

    assert.throws(() => validateSchedule(invalid));
  }
});

test('duplicate block IDs are rejected', () => {
  const invalid = structuredClone(regular);
  invalid.blocks[1].id = invalid.blocks[0].id;

  assert.throws(() => validateSchedule(invalid));
});

test('reserved generated block IDs are rejected', () => {
  const invalid = structuredClone(regular);
  invalid.blocks[0].id = '@before-school';

  assert.throws(() => validateSchedule(invalid));
});

test('invalid block kinds are rejected', () => {
  const invalid = {
    ...regular,
    blocks: [
      { ...regular.blocks[0], kind: 'unknown' }
    ]
  };

  assert.throws(() => validateSchedule(invalid));
});

test('schedules must leave room for school buffers', () => {
  const early = structuredClone(regular);
  early.blocks[0].start = '00:10';

  const late = structuredClone(regular);
  late.blocks[late.blocks.length - 1].end = '23:50';

  assert.throws(() => validateSchedule(early));
  assert.throws(() => validateSchedule(late));
});

// ----------------------------------------
// Calendar validation
// ----------------------------------------

test('duplicate schedule IDs are rejected', () => {
  assert.throws(() => validateCalendar({
    ...calendar,
    schedules: [regular, regular]
  }));
});

test('unknown weekday schedule IDs are rejected', () => {
  assert.throws(() => validateCalendar({
    ...calendar,
    weekdays: { monday: 'missing' }
  }));
});

test('unknown weekday names are rejected', () => {
  assert.throws(() => validateCalendar({
    ...calendar,
    weekdays: { mon: 'regular' }
  }));
});

test('unknown override schedule IDs are rejected', () => {
  assert.throws(() => validateCalendar({
    ...calendar,
    overrides: { '2026-12-04': 'missing' }
  }));
});

test('invalid calendar dates are rejected', () => {
  for (const date of [
    '2026-02-30',
    '2026-13-01',
    '12/04/2026'
  ]) {
    assert.throws(() => validateCalendar({
      ...calendar,
      overrides: { [date]: 'regular' }
    }));
  }
});

test('unsupported calendar versions are rejected', () => {
  assert.throws(() => validateCalendar({
    ...calendar,
    version: 2
  }));
});

test('calendar supports JSON export and import', () => {
  const exported = JSON.stringify(calendar);
  const imported = validateCalendar(JSON.parse(exported));

  assert.deepEqual(imported, calendar);
});

// ----------------------------------------
// Schedule resolution
// ----------------------------------------

test('local date key preserves the local date', () => {
  assert.equal(localDateKey(monday(0)), '2026-11-30');
  assert.equal(localDateKey(monday(23, 59)), '2026-11-30');
});

test('Monday selects the regular schedule', () => {
  assert.equal(
    resolveSchedule(calendar, monday(8))?.id,
    'regular'
  );
});

test('Tuesday selects late arrival', () => {
  const tuesday = new Date(2026, 11, 1, 9);

  assert.equal(
    resolveSchedule(calendar, tuesday)?.id,
    'late'
  );
});

test('date override replaces weekday schedule', () => {
  const friday = new Date(2026, 11, 4, 8);

  assert.equal(
    resolveSchedule(calendar, friday)?.id,
    'short'
  );
});

test('holiday override cancels the school day', () => {
  const holiday = new Date(2026, 11, 25, 8);

  assert.equal(resolveSchedule(calendar, holiday), null);
});

test('unassigned weekends have no school', () => {
  const saturday = new Date(2026, 11, 5, 8);
  const sunday = new Date(2026, 11, 6, 8);

  assert.equal(resolveSchedule(calendar, saturday), null);
  assert.equal(resolveSchedule(calendar, sunday), null);
});

test('invalid current date is rejected', () => {
  assert.throws(() =>
    resolveSchedule(calendar, new Date(NaN))
  );
});

// ----------------------------------------
// Generated school-day blocks
// ----------------------------------------

test('school day includes twenty-minute buffers', () => {
  const blocks = buildSchoolDay(regular);
  const first = blocks[0];
  const last = blocks[blocks.length - 1];

  assert.equal(first.kind, 'beforeSchool');
  assert.equal(first.startMinute, 460);
  assert.equal(first.endMinute, 480);

  assert.equal(last.kind, 'afterSchool');
  assert.equal(last.startMinute, 915);
  assert.equal(last.endMinute, 935);
});

test('gaps generate passing periods', () => {
  const blocks = buildSchoolDay(regular);

  const passing = blocks.find(
    block => block.kind === 'passing'
  );

  assert.equal(passing?.startMinute, 530);
  assert.equal(passing?.endMinute, 535);
});

test('adjacent blocks do not generate passing periods', () => {
  const blocks = buildSchoolDay(regular);

  const index = blocks.findIndex(
    block => block.id === 'p3a'
  );

  assert.equal(blocks[index + 1].id, 'lunch');
  assert.equal(blocks[index + 2].id, 'p3b');
});

test('explicit passing periods are preserved', () => {
  const schedule = validateSchedule({
    id: 'explicit',
    name: 'Explicit Passing',
    blocks: [
      regular.blocks[0],
      {
        id: 'passing1',
        title: 'Passing',
        kind: 'passing',
        start: '08:50',
        end: '08:55'
      },
      regular.blocks[1]
    ]
  });

  const passing = buildSchoolDay(schedule).filter(
    block => block.kind === 'passing'
  );

  assert.equal(passing.length, 1);
  assert.equal(passing[0].id, 'passing1');
});

test('generated day is continuous and has unique IDs', () => {
  const blocks = buildSchoolDay(regular);

  assert.equal(
    new Set(blocks.map(block => block.id)).size,
    blocks.length
  );

  for (let i = 1; i < blocks.length; i++) {
    assert.equal(
      blocks[i - 1].endMinute,
      blocks[i].startMinute
    );
  }
});

// ----------------------------------------
// Autonomous school-day timing
// ----------------------------------------

test('early morning is not started', () => {
  const state = getSchoolDayState(calendar, monday(7));

  assert.equal(state.status, 'notStarted');
  assert.equal(state.current, null);
  assert.equal(state.next?.kind, 'beforeSchool');
});

test('before-school countdown begins at 07:40', () => {
  const state = getSchoolDayState(
    calendar, monday(7, 40)
  );

  assert.equal(state.status, 'active');
  assert.equal(state.current?.kind, 'beforeSchool');
  assert.equal(state.remainingMs, 20 * MINUTE);
  assert.equal(state.elapsedMs, 0);
});

test('opening halfway through class gives correct time', () => {
  const state = getSchoolDayState(
    calendar, monday(8, 25)
  );

  assert.equal(state.current?.id, 'p1');
  assert.equal(state.elapsedMs, 25 * MINUTE);
  assert.equal(state.remainingMs, 25 * MINUTE);
  assert.equal(state.next?.kind, 'passing');
});

test('first bell immediately activates Period 1', () => {
  const state = getSchoolDayState(calendar, monday(8));

  assert.equal(state.current?.id, 'p1');
  assert.equal(state.remainingMs, 50 * MINUTE);
});

test('countdown preserves seconds and milliseconds', () => {
  const state = getSchoolDayState(
    calendar, monday(8, 49, 59, 500)
  );

  assert.equal(state.current?.id, 'p1');
  assert.equal(state.remainingMs, 500);
});

test('exact bell boundary activates passing period', () => {
  const state = getSchoolDayState(
    calendar, monday(8, 50)
  );

  assert.equal(state.current?.kind, 'passing');
  assert.equal(state.remainingMs, 5 * MINUTE);
  assert.equal(state.next?.id, 'p2');
});

test('passing period ends exactly at next bell', () => {
  const state = getSchoolDayState(
    calendar, monday(8, 55)
  );

  assert.equal(state.current?.id, 'p2');
  assert.equal(state.remainingMs, 50 * MINUTE);
});

test('split class transitions to lunch and back', () => {
  const firstHalf = getSchoolDayState(
    calendar, monday(10)
  );

  const lunch = getSchoolDayState(
    calendar, monday(10, 15)
  );

  const secondHalf = getSchoolDayState(
    calendar, monday(10, 45)
  );

  assert.equal(firstHalf.current?.id, 'p3a');
  assert.equal(lunch.current?.kind, 'lunch');
  assert.equal(secondHalf.current?.id, 'p3b');
  assert.equal(secondHalf.remainingMs, 25 * MINUTE);
});

test('late arrival has its own before-school buffer', () => {
  const early = getSchoolDayState(
    calendar, new Date(2026, 11, 1, 8)
  );

  const buffer = getSchoolDayState(
    calendar, new Date(2026, 11, 1, 8, 40)
  );

  assert.equal(early.status, 'notStarted');
  assert.equal(buffer.current?.kind, 'beforeSchool');
  assert.equal(buffer.remainingMs, 20 * MINUTE);
});

test('shortened day uses its own final bell', () => {
  const state = getSchoolDayState(
    calendar, new Date(2026, 11, 4, 12)
  );

  assert.equal(state.schedule?.id, 'short');
  assert.equal(state.current?.kind, 'afterSchool');
  assert.equal(state.remainingMs, 20 * MINUTE);
});

test('final bell activates after-school countdown', () => {
  const state = getSchoolDayState(
    calendar, monday(15, 15)
  );

  assert.equal(state.current?.kind, 'afterSchool');
  assert.equal(state.remainingMs, 20 * MINUTE);
  assert.equal(state.next, null);
});

test('school day finishes after twenty-minute buffer', () => {
  const state = getSchoolDayState(
    calendar, monday(15, 35)
  );

  assert.equal(state.status, 'finished');
  assert.equal(state.current, null);
  assert.equal(state.next, null);
  assert.equal(state.remainingMs, 0);
});

test('holiday state has no active school day', () => {
  const state = getSchoolDayState(
    calendar, new Date(2026, 11, 25, 10)
  );

  assert.equal(state.status, 'noSchool');
  assert.equal(state.schedule, null);
  assert.deepEqual(state.blocks, []);
});

test('time jumps require no accumulated timer state', () => {
  const morning = getSchoolDayState(
    calendar, monday(8)
  );

  const afternoon = getSchoolDayState(
    calendar, monday(14)
  );

  assert.equal(morning.current?.id, 'p1');
  assert.equal(afternoon.current?.id, 'p5');
  assert.equal(afternoon.remainingMs, 75 * MINUTE);
});

test('engine does not mutate the school calendar', () => {
  const original = JSON.stringify(calendar);

  getSchoolDayState(calendar, monday(8));
  getSchoolDayState(calendar, monday(12));
  getSchoolDayState(calendar, monday(16));

  assert.equal(JSON.stringify(calendar), original);
});
