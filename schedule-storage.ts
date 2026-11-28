
/**
 * Tempus Fugit — School Calendar Persistence
 * v0.5b.1
 *
 * Engage · Reduce · Persist
 */

import {
  validateCalendar,
  type SchoolCalendar
} from './schedule.ts';

export const SCHOOL_CALENDAR_KEY =
  'tempusfugit.schoolCalendar.v1';

/**
 * Minimal storage interface.
 *
 * Browser localStorage satisfies this interface.
 * Tests can use an in-memory implementation.
 */
export interface CalendarStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * A new installation has no configured school day.
 */
export function emptyCalendar(): SchoolCalendar {
  return {
    version: 1,
    schedules: [],
    weekdays: {},
    overrides: {}
  };
}

export type CalendarLoadResult =
  | {
      status: 'loaded';
      calendar: SchoolCalendar;
    }
  | {
      status: 'empty';
      calendar: SchoolCalendar;
    }
  | {
      status: 'invalid';
      calendar: SchoolCalendar;
      error: string;
    }
  | {
      status: 'unavailable';
      calendar: SchoolCalendar;
      error: string;
    };

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error);
}

/**
 * Import and validate a calendar from JSON.
 *
 * Does not modify browser storage.
 */
export function importCalendar(
  json: string
): SchoolCalendar {
  return validateCalendar(JSON.parse(json));
}

/**
 * Export a validated calendar as readable JSON.
 */
export function exportCalendar(
  calendar: SchoolCalendar
): string {
  return JSON.stringify(
    validateCalendar(calendar),
    null,
    2
  );
}

/**
 * Load a calendar without modifying stored data.
 *
 * Invalid or unavailable storage returns an empty
 * calendar and an explicit status.
 */
export function loadCalendar(
  storage: CalendarStorage
): CalendarLoadResult {
  let raw: string | null;

  try {
    raw = storage.getItem(SCHOOL_CALENDAR_KEY);
  } catch (error) {
    return {
      status: 'unavailable',
      calendar: emptyCalendar(),
      error: errorMessage(error)
    };
  }

  if (raw === null) {
    return {
      status: 'empty',
      calendar: emptyCalendar()
    };
  }

  try {
    return {
      status: 'loaded',
      calendar: importCalendar(raw)
    };
  } catch (error) {
    return {
      status: 'invalid',
      calendar: emptyCalendar(),
      error: errorMessage(error)
    };
  }
}

/**
 * Validate before writing to storage.
 *
 * Invalid data never reaches setItem().
 * Storage failures are reported to the caller.
 */
export function saveCalendar(
  storage: CalendarStorage,
  value: unknown
): SchoolCalendar {
  const calendar = validateCalendar(value);
  const serialized = JSON.stringify(calendar);

  storage.setItem(
    SCHOOL_CALENDAR_KEY,
    serialized
  );

  return calendar;
}
