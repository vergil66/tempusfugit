
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  SCHOOL_CALENDAR_KEY,
  emptyCalendar,
  importCalendar,
  exportCalendar,
  loadCalendar,
  saveCalendar,
  type CalendarStorage
} from './schedule-storage.ts';

import type { SchoolCalendar } from './schedule.ts';

/*
 * In-memory storage allows us to test persistence
 * without requiring a browser.
 */
class MemoryStorage implements CalendarStorage {
  private data = new Map<string, string>();

  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
}

/*
 * Fictional school calendar for testing.
 */
const calendar: SchoolCalendar = {
  version: 1,
  schedules: [
    {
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
        }
      ]
    }
  ],
  weekdays: {
    monday: 'regular',
    tuesday: 'regular',
    wednesday: 'regular',
    thursday: 'regular',
    friday: 'regular'
  },
  overrides: {
    '2026-12-25': null
  }
};

// ----------------------------------------
// Empty calendars
// ----------------------------------------

test('empty calendar contains no scheduled days', () => {
  assert.deepEqual(emptyCalendar(), {
    version: 1,
    schedules: [],
    weekdays: {},
    overrides: {}
  });
});

test('empty calendars are independent objects', () => {
  const first = emptyCalendar();
  const second = emptyCalendar();

  first.weekdays.monday = null;

  assert.deepEqual(second.weekdays, {});
});

test('first visit returns an empty calendar', () => {
  const storage = new MemoryStorage();
  const result = loadCalendar(storage);

  assert.equal(result.status, 'empty');
  assert.deepEqual(result.calendar, emptyCalendar());
});

test('loading an empty calendar does not write storage', () => {
  const storage = new MemoryStorage();

  loadCalendar(storage);

  assert.equal(
    storage.getItem(SCHOOL_CALENDAR_KEY),
    null
  );
});

// ----------------------------------------
// Saving and loading
// ----------------------------------------

test('valid calendar is saved to local storage', () => {
  const storage = new MemoryStorage();

  saveCalendar(storage, calendar);

  const raw = storage.getItem(SCHOOL_CALENDAR_KEY);

  assert.ok(raw);
  assert.deepEqual(JSON.parse(raw), calendar);
});

test('saved calendar can be loaded again', () => {
  const storage = new MemoryStorage();

  saveCalendar(storage, calendar);

  const result = loadCalendar(storage);

  assert.equal(result.status, 'loaded');
  assert.deepEqual(result.calendar, calendar);
});

test('calendar changes replace the saved calendar', () => {
  const storage = new MemoryStorage();

  saveCalendar(storage, calendar);

  const updated = structuredClone(calendar);
  updated.schedules[0].name = 'Updated Regular Day';

  saveCalendar(storage, updated);

  assert.equal(
    loadCalendar(storage).calendar.schedules[0].name,
    'Updated Regular Day'
  );
});

test('save returns an independent validated calendar', () => {
  const storage = new MemoryStorage();
  const saved = saveCalendar(storage, calendar);

  saved.schedules[0].name = 'Changed in memory';

  assert.equal(
    loadCalendar(storage).calendar.schedules[0].name,
    'Regular Day'
  );

  assert.equal(
    calendar.schedules[0].name,
    'Regular Day'
  );
});

test('invalid save does not replace existing calendar', () => {
  const storage = new MemoryStorage();

  saveCalendar(storage, calendar);

  const previous = storage.getItem(SCHOOL_CALENDAR_KEY);

  assert.throws(() => saveCalendar(storage, {
    ...calendar,
    version: 2
  }));

  assert.equal(
    storage.getItem(SCHOOL_CALENDAR_KEY),
    previous
  );
});

test('an intentionally empty calendar can be saved', () => {
  const storage = new MemoryStorage();

  saveCalendar(storage, emptyCalendar());

  const result = loadCalendar(storage);

  assert.equal(result.status, 'loaded');
  assert.deepEqual(result.calendar, emptyCalendar());
});

// ----------------------------------------
// JSON import and export
// ----------------------------------------

test('export produces readable calendar JSON', () => {
  const json = exportCalendar(calendar);

  assert.deepEqual(JSON.parse(json), calendar);
  assert.ok(json.includes('\n'));
});

test('exported calendar can be imported again', () => {
  const imported = importCalendar(
    exportCalendar(calendar)
  );

  assert.deepEqual(imported, calendar);
});

test('malformed JSON import is rejected', () => {
  assert.throws(() => importCalendar('{broken'));
});

test('valid JSON with invalid calendar data is rejected', () => {
  for (const json of [
    '{}',
    'null',
    '[]',
    '{"version":2}'
  ]) {
    assert.throws(() => importCalendar(json));
  }
});

test('import rejects overlapping scheduled blocks', () => {
  const invalid = structuredClone(calendar);

  invalid.schedules[0].blocks[1].start = '08:40';

  assert.throws(() =>
    importCalendar(JSON.stringify(invalid))
  );
});

test('invalid calendar cannot be exported', () => {
  const invalid = structuredClone(calendar);

  invalid.weekdays.monday = 'missing-schedule';

  assert.throws(() => exportCalendar(invalid));
});

test('import does not automatically overwrite storage', () => {
  const storage = new MemoryStorage();

  saveCalendar(storage, calendar);

  const previous = storage.getItem(SCHOOL_CALENDAR_KEY);

  const imported = importCalendar(
    exportCalendar(emptyCalendar())
  );

  assert.deepEqual(imported, emptyCalendar());

  assert.equal(
    storage.getItem(SCHOOL_CALENDAR_KEY),
    previous
  );
});

// ----------------------------------------
// Corrupted and unavailable storage
// ----------------------------------------

test('corrupted stored JSON returns invalid status', () => {
  const storage = new MemoryStorage();

  storage.setItem(SCHOOL_CALENDAR_KEY, '{broken');

  const result = loadCalendar(storage);

  assert.equal(result.status, 'invalid');
  assert.deepEqual(result.calendar, emptyCalendar());
});

test('unsupported stored calendar version is rejected', () => {
  const storage = new MemoryStorage();

  storage.setItem(
    SCHOOL_CALENDAR_KEY,
    JSON.stringify({ ...calendar, version: 2 })
  );

  const result = loadCalendar(storage);

  assert.equal(result.status, 'invalid');
});

test('corrupted stored data is not silently overwritten', () => {
  const storage = new MemoryStorage();
  const corrupted = '{broken';

  storage.setItem(SCHOOL_CALENDAR_KEY, corrupted);

  loadCalendar(storage);

  assert.equal(
    storage.getItem(SCHOOL_CALENDAR_KEY),
    corrupted
  );
});

test('unavailable storage returns a safe empty calendar', () => {
  const storage: CalendarStorage = {
    getItem() {
      throw new Error('Storage unavailable');
    },
    setItem() {
      throw new Error('Storage unavailable');
    }
  };

  const result = loadCalendar(storage);

  assert.equal(result.status, 'unavailable');
  assert.deepEqual(result.calendar, emptyCalendar());

  if (result.status === 'unavailable') {
    assert.equal(result.error, 'Storage unavailable');
  }
});

test('storage write failures are reported to the caller', () => {
  const storage: CalendarStorage = {
    getItem() {
      return null;
    },
    setItem() {
      throw new Error('Storage quota exceeded');
    }
  };

  assert.throws(
    () => saveCalendar(storage, calendar),
    /Storage quota exceeded/
  );
});

test('school calendar storage preserves unrelated data', () => {
  const storage = new MemoryStorage();

  storage.setItem('existing-class-preset', 'preset');
  storage.setItem('existing-preference', 'preference');

  saveCalendar(storage, calendar);
  loadCalendar(storage);

  assert.equal(
    storage.getItem('existing-class-preset'),
    'preset'
  );

  assert.equal(
    storage.getItem('existing-preference'),
    'preference'
  );
});
