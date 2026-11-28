
/**
 * Tempus Fugit — School Day Schedule
 * v0.5a
 *
 * Wall-clock scheduling is independent of classroom
 * movement timing.
 *
 * Engage · Reduce · Persist
 */

export type Weekday =
  | 'sunday'
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday';

export type ScheduledBlockKind =
  | 'class'
  | 'lunch'
  | 'passing'
  | 'other';

export type DayBlockKind =
  | ScheduledBlockKind
  | 'beforeSchool'
  | 'afterSchool';

export interface ScheduledBlock {
  id: string;
  title: string;
  kind: ScheduledBlockKind;
  start: string;
  end: string;
}

export interface BellSchedule {
  id: string;
  name: string;
  blocks: ScheduledBlock[];
}

export interface SchoolCalendar {
  version: 1;
  schedules: BellSchedule[];
  weekdays: Partial<Record<Weekday, string | null>>;
  overrides: Record<string, string | null>;
}

export const SCHOOL_BUFFER_MINUTES = 20;

export const WEEKDAYS: readonly Weekday[] = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday'
];

const BLOCK_KINDS: readonly ScheduledBlockKind[] = [
  'class',
  'lunch',
  'passing',
  'other'
];

/** Convert a local HH:mm time to minutes after midnight. */
export function parseTime(value: unknown): number {
  if (
    typeof value !== 'string' ||
    !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)
  ) {
    throw new Error('Invalid time; expected HH:mm');
  }

  const [hours, minutes] = value.split(':').map(Number);

  return hours * 60 + minutes;
}

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
  );
}

function validText(
  value: unknown,
  maxLength = 100
): value is string {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    value.length <= maxLength
  );
}

function validDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

/** Validate and clone an individual bell schedule. */
export function validateSchedule(
  value: unknown
): BellSchedule {
  if (
    !isRecord(value) ||
    !validText(value.id) ||
    !validText(value.name) ||
    !Array.isArray(value.blocks) ||
    value.blocks.length === 0
  ) {
    throw new Error('Invalid bell schedule');
  }

  const ids = new Set<string>();
  let previousEnd = -1;

  const blocks = value.blocks.map(
    (block: unknown): ScheduledBlock => {
      if (
        !isRecord(block) ||
        !validText(block.id) ||
        block.id.startsWith('@') ||
        !validText(block.title) ||
        !BLOCK_KINDS.includes(
          block.kind as ScheduledBlockKind
        ) ||
        ids.has(block.id)
      ) {
        throw new Error('Invalid scheduled block');
      }

      const start = parseTime(block.start);
      const end = parseTime(block.end);

      if (end <= start) {
        throw new Error(
          'Scheduled block must end after it starts'
        );
      }

      if (start < previousEnd) {
        throw new Error(
          'Scheduled blocks overlap or are out of order'
        );
      }

      ids.add(block.id);
      previousEnd = end;

      return {
        id: block.id,
        title: block.title,
        kind: block.kind as ScheduledBlockKind,
        start: block.start as string,
        end: block.end as string
      };
    }
  );

  const firstStart = parseTime(blocks[0].start);
  const finalEnd = parseTime(blocks[blocks.length - 1].end);

  if (
    firstStart < SCHOOL_BUFFER_MINUTES ||
    finalEnd + SCHOOL_BUFFER_MINUTES > 1440
  ) {
    throw new Error(
      'Schedule must leave room for school-day buffers'
    );
  }

  return {
    id: value.id,
    name: value.name,
    blocks
  };
}

/** Validate and clone the complete school calendar. */
export function validateCalendar(
  value: unknown
): SchoolCalendar {
  if (
    !isRecord(value) ||
    value.version !== 1 ||
    !Array.isArray(value.schedules) ||
    !isRecord(value.weekdays) ||
    !isRecord(value.overrides)
  ) {
    throw new Error('Invalid school calendar');
  }

  const schedules = value.schedules.map(validateSchedule);
  const ids = new Set(schedules.map(schedule => schedule.id));

  if (ids.size !== schedules.length) {
    throw new Error('Duplicate schedule ID');
  }

  function validAssignment(
    assignment: unknown
  ): assignment is string | null {
    return (
      assignment === null ||
      (typeof assignment === 'string' && ids.has(assignment))
    );
  }

  const weekdays: SchoolCalendar['weekdays'] = {};

  for (const [day, assignment] of Object.entries(value.weekdays)) {
    if (
      !WEEKDAYS.includes(day as Weekday) ||
      !validAssignment(assignment)
    ) {
      throw new Error('Invalid weekday assignment');
    }

    weekdays[day as Weekday] = assignment;
  }

  const overrides: SchoolCalendar['overrides'] = {};

  for (const [date, assignment] of Object.entries(value.overrides)) {
    if (
      !validDateKey(date) ||
      !validAssignment(assignment)
    ) {
      throw new Error('Invalid date-specific override');
    }

    overrides[date] = assignment;
  }

  return {
    version: 1,
    schedules,
    weekdays,
    overrides
  };
}

/**
 * Local calendar date, independent of UTC conversion.
 */
export function localDateKey(now: Date): string {
  const year = String(now.getFullYear()).padStart(4, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

/**
 * Resolve the applicable bell schedule.
 *
 * Date-specific overrides take precedence over
 * recurring weekday assignments.
 *
 * A null assignment means no scheduled school day.
 */
export function resolveSchedule(
  calendar: SchoolCalendar,
  now: Date
): BellSchedule | null {
  if (!Number.isFinite(now.getTime())) {
    throw new Error('Invalid current date');
  }

  const date = localDateKey(now);
  const weekday = WEEKDAYS[now.getDay()];

  const scheduleId = Object.hasOwn(
    calendar.overrides,
    date
  )
    ? calendar.overrides[date]
    : calendar.weekdays[weekday];

  if (scheduleId == null) {
    return null;
  }

  return calendar.schedules.find(
    schedule => schedule.id === scheduleId
  ) ?? null;
}

/**
 * Runtime representation of a school-day block.
 * Times are expressed as minutes after local midnight.
 */
export interface DayBlock {
  id: string;
  title: string;
  kind: DayBlockKind;
  startMinute: number;
  endMinute: number;
}

/**
 * Expand a bell schedule into a complete school day.
 *
 * Adds before-school and after-school buffers,
 * and fills unscheduled gaps with passing periods.
 */
export function buildSchoolDay(
  schedule: BellSchedule
): DayBlock[] {
  const scheduled: DayBlock[] = schedule.blocks.map(
    block => ({
      id: block.id,
      title: block.title,
      kind: block.kind,
      startMinute: parseTime(block.start),
      endMinute: parseTime(block.end)
    })
  );

  if (scheduled.length === 0) {
    return [];
  }

  const first = scheduled[0];
  const last = scheduled[scheduled.length - 1];

  const day: DayBlock[] = [
    {
      id: '@before-school',
      title: 'Before School',
      kind: 'beforeSchool',
      startMinute:
        first.startMinute - SCHOOL_BUFFER_MINUTES,
      endMinute: first.startMinute
    }
  ];

  for (let i = 0; i < scheduled.length; i++) {
    const current = scheduled[i];
    const previous = scheduled[i - 1];

    if (
      previous &&
      previous.endMinute < current.startMinute
    ) {
      day.push({
        id: `@passing-${i}`,
        title: 'Passing Period',
        kind: 'passing',
        startMinute: previous.endMinute,
        endMinute: current.startMinute
      });
    }

    day.push(current);
  }

  day.push({
    id: '@after-school',
    title: 'After School',
    kind: 'afterSchool',
    startMinute: last.endMinute,
    endMinute:
      last.endMinute + SCHOOL_BUFFER_MINUTES
  });

  return day;
}

export type SchoolDayStatus =
  | 'noSchool'
  | 'notStarted'
  | 'active'
  | 'finished';

export interface SchoolDayState {
  status: SchoolDayStatus;
  schedule: BellSchedule | null;
  current: DayBlock | null;
  next: DayBlock | null;
  elapsedMs: number;
  remainingMs: number;
  blocks: DayBlock[];
}

/**
 * Create a local wall-clock timestamp for a
 * scheduled minute on the supplied calendar date.
 */
function minuteTimestamp(
  now: Date,
  minute: number
): number {
  const boundary = new Date(now.getTime());

  boundary.setHours(
    Math.floor(minute / 60),
    minute % 60,
    0,
    0
  );

  return boundary.getTime();
}

/**
 * Determine the current state of the school day.
 *
 * Pure calculation: no timers, storage, DOM,
 * audio, or classroom session mutations.
 */
export function getSchoolDayState(
  calendar: SchoolCalendar,
  now: Date
): SchoolDayState {
  const schedule = resolveSchedule(calendar, now);

  const state: SchoolDayState = {
    status: 'noSchool',
    schedule,
    current: null,
    next: null,
    elapsedMs: 0,
    remainingMs: 0,
    blocks: []
  };

  if (!schedule) {
    return state;
  }

  const blocks = buildSchoolDay(schedule);
  const currentTime = now.getTime();

  state.blocks = blocks;

  const index = blocks.findIndex(block =>
    currentTime >=
      minuteTimestamp(now, block.startMinute) &&
    currentTime <
      minuteTimestamp(now, block.endMinute)
  );

  if (index >= 0) {
    const current = blocks[index];

    return {
      ...state,
      status: 'active',
      current,
      next: blocks[index + 1] ?? null,
      elapsedMs:
        currentTime -
        minuteTimestamp(now, current.startMinute),
      remainingMs:
        minuteTimestamp(now, current.endMinute) -
        currentTime
    };
  }

  if (
    blocks.length > 0 &&
    currentTime <
      minuteTimestamp(now, blocks[0].startMinute)
  ) {
    return {
      ...state,
      status: 'notStarted',
      next: blocks[0]
    };
  }

  return {
    ...state,
    status: 'finished'
  };
}
