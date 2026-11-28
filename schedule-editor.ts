
/**
 * Tempus Fugit — School Day Editor
 * v0.5b.3
 *
 * Engage · Reduce · Persist
 */

import {
  parseTime,
  localDateKey,
  WEEKDAYS,
  type Weekday,
  type SchoolCalendar,
  type BellSchedule,
  type ScheduledBlock,
  type ScheduledBlockKind
} from './schedule.ts';

import {
  loadCalendar,
  saveCalendar,
  importCalendar,
  exportCalendar,
  type CalendarStorage
} from './schedule-storage.ts';

function newId(): string {
  return crypto.randomUUID();
}

function newBlock(): ScheduledBlock {
  return {
    id: newId(),
    title: 'Period 1',
    kind: 'class',
    start: '08:00',
    end: '08:50'
  };
}

function newSchedule(): BellSchedule {
  return {
    id: newId(),
    name: 'New Schedule',
    blocks: [newBlock()]
  };
}

function formatMinute(minute: number): string {
  const hours = Math.floor(minute / 60);
  const minutes = minute % 60;

  return (
    String(hours).padStart(2, '0') +
    ':' +
    String(minutes).padStart(2, '0')
  );
}

function followingBlock(
  schedule: BellSchedule
): ScheduledBlock {
  const block = newBlock();

  block.title = `Period ${schedule.blocks.length + 1}`;

  const previous =
    schedule.blocks[schedule.blocks.length - 1];

  if (previous) {
    try {
      const start = parseTime(previous.end) + 5;
      const end = start + 50;

      if (end <= 1420) {
        block.start = formatMinute(start);
        block.end = formatMinute(end);
      } else {
        block.start = '';
        block.end = '';
      }
    } catch {
      block.start = '';
      block.end = '';
    }
  }

  return block;
}

export function mountScheduleEditor(
  container: HTMLElement
): void {
  /*
   * Resolve localStorage inside the storage methods.
   * Accessing localStorage itself can throw.
   */
  const storage: CalendarStorage = {
    getItem(key) {
      return window.localStorage.getItem(key);
    },
    setItem(key, value) {
      window.localStorage.setItem(key, value);
    }
  };

  let draft: SchoolCalendar =
    loadCalendar(storage).calendar;

  let selectedId: string | null = null;
  let dirty = false;
  let invalidStoredCalendar = false;

  const openButton = document.createElement('button');

  openButton.type = 'button';
  openButton.id = 'school-day-settings';
  openButton.className = 'teacher-only';
  openButton.textContent = 'School Day';

  container.append(openButton);

  const dialog = document.createElement('dialog');

  dialog.id = 'school-day-editor';
  dialog.setAttribute(
    'aria-labelledby',
    'school-day-heading'
  );

  dialog.innerHTML = `
    <div class="dialog-heading">
      <div>
        <p class="eyebrow">THE AUTONOMOUS SCHOOL DAY</p>
        <h2 id="school-day-heading">School Day</h2>
      </div>
      <button type="button"
        id="school-day-close"
        aria-label="Close School Day settings">
        ✕
      </button>
    </div>

    <p>
      Configure the rhythm of your school.
      Bell schedules are saved on this browser only.
    </p>

    <p id="school-day-notice" role="status"></p>

    <label>
      Bell schedule
      <select id="school-day-select"></select>
    </label>

    <div class="school-day-tools">
      <button type="button" id="school-day-new">
        ＋ New
      </button>
      <button type="button" id="school-day-duplicate">
        Duplicate
      </button>
      <button type="button" id="school-day-delete">
        Delete
      </button>
    </div>

    <section id="school-day-fields"></section>
<section class="school-day-weekly"
  aria-labelledby="school-day-weekly-heading">

  <h3 id="school-day-weekly-heading">
    Weekly School Rhythm
  </h3>

  <p>
    Choose which bell schedule applies
    to each weekday.
  </p>

  <div id="school-day-weekdays"></div>

</section>
<section class="school-day-exceptions"
  aria-labelledby="school-day-exceptions-heading">

  <h3 id="school-day-exceptions-heading">
    Schedule Exceptions
  </h3>

  <p>
    Override the normal weekly schedule for
    holidays, delays, and special school days.
  </p>

  <div id="school-day-exceptions"></div>

  <button type="button"
    id="school-day-add-exception">
    ＋ Add exception
  </button>

</section>
<section class="school-day-portability"
  aria-labelledby="school-day-portability-heading">

  <h3 id="school-day-portability-heading">
    Calendar Portability
  </h3>

  <p>
    Back up your school calendar, share it with
    colleagues, or transfer it to another computer.
  </p>

  <div class="school-day-file-tools">

    <button type="button"
      id="school-day-import">
      Import JSON
    </button>

    <button type="button"
      id="school-day-export">
      Export JSON
    </button>

  </div>

  <input type="file"
    id="school-day-file"
    accept=".json,application/json"
    hidden>

</section>
    <p id="school-day-error" role="alert"></p>

    <div class="dialog-actions">
      <button type="button" id="school-day-cancel">
        Cancel
      </button>
      <button type="button"
        id="school-day-save"
        class="primary">
        Save calendar
      </button>
    </div>
  `;

  document.body.append(dialog);

  const get = <T extends HTMLElement = HTMLElement>(
    id: string
  ): T => dialog.querySelector<T>(`#${id}`)!;

  const select = get<HTMLSelectElement>(
    'school-day-select'
  );

  const fields = get('school-day-fields');
  const notice = get('school-day-notice');
  const error = get('school-day-error');

  function selectedSchedule(): BellSchedule | undefined {
    return draft.schedules.find(
      schedule => schedule.id === selectedId
    );
  }

  function markDirty() {
    dirty = true;
    error.textContent = '';
  }

  function makeButton(
    title: string,
    action: () => void
  ): HTMLButtonElement {
    const button = document.createElement('button');

    button.type = 'button';
    button.textContent = title;
    button.onclick = action;

    return button;
  }

  function makeField(
    title: string,
    control: HTMLElement
  ): HTMLLabelElement {
    const label = document.createElement('label');

    label.append(
      document.createTextNode(title),
      control
    );

    return label;
  }

  function makeInput(
    value: string,
    change: (value: string) => void,
    type = 'text'
  ): HTMLInputElement {
    const input = document.createElement('input');

    input.type = type;
    input.value = value;
    input.required = true;

    if (type === 'text') {
      input.maxLength = 100;
    }

    input.addEventListener('input', () => {
      change(input.value);
      markDirty();
    });

    return input;
  }

  function makeKindSelect(
    block: ScheduledBlock
  ): HTMLSelectElement {
    const control = document.createElement('select');

    const kinds: ScheduledBlockKind[] = [
      'class',
      'lunch',
      'passing',
      'other'
    ];

    for (const kind of kinds) {
      const option = document.createElement('option');

      option.value = kind;
      option.textContent =
        kind.charAt(0).toUpperCase() + kind.slice(1);

      control.append(option);
    }

    control.value = block.kind;

    control.onchange = () => {
      block.kind =
        control.value as ScheduledBlockKind;

      markDirty();
    };

    return control;
  }

  function makeBuffer(
    title: string
  ): HTMLDivElement {
    const buffer = document.createElement('div');

    buffer.className = 'school-day-buffer';
    buffer.textContent =
      `${title} · 20 minutes · Automatic`;

    return buffer;
  }

  function renderScheduleList() {
    select.replaceChildren();

    if (draft.schedules.length === 0) {
      const option = document.createElement('option');

      option.value = '';
      option.textContent = 'No schedules configured';

      select.append(option);
      select.disabled = true;
    } else {
      select.disabled = false;

      for (const schedule of draft.schedules) {
        const option = document.createElement('option');

        option.value = schedule.id;
        option.textContent =
          schedule.name || 'Untitled Schedule';

        select.append(option);
      }

      select.value = selectedId ?? '';
    }

    get<HTMLButtonElement>(
      'school-day-duplicate'
    ).disabled = !selectedSchedule();

    get<HTMLButtonElement>(
      'school-day-delete'
    ).disabled = !selectedSchedule();
  }

  function renderFields() {
    fields.replaceChildren();

    const schedule = selectedSchedule();

    if (!schedule) {
      const message = document.createElement('p');

      message.textContent =
        'Create your first bell schedule to begin.';

      fields.append(message);
      return;
    }

    const nameInput = makeInput(
      schedule.name,
      value => {
        schedule.name = value;
        renderScheduleList();
        renderWeekdays();
        renderExceptions();
      }
    );

get('school-day-add-exception').onclick = () => {
  const next = new Date();

  let date = localDateKey(next);

  // Find the first available date beginning today.
  while (Object.hasOwn(draft.overrides, date)) {
    next.setDate(next.getDate() + 1);
    date = localDateKey(next);
  }

  draft.overrides[date] = null;

  markDirty();
  renderExceptions();

  const inputs = get(
    'school-day-exceptions'
  ).querySelectorAll<HTMLInputElement>(
    'input[type="date"]'
  );

  for (const input of Array.from(inputs)) {
    if (input.value === date) {
      input.focus();
      break;
    }
  }
};

    fields.append(
      makeField('Schedule name', nameInput),
      makeBuffer('Before School')
    );

    const blockList = document.createElement('div');

    blockList.className = 'school-day-blocks';

    schedule.blocks.forEach((block, index) => {
      const row = document.createElement('fieldset');

      row.className = 'school-day-block';

      const legend = document.createElement('legend');

      legend.textContent = `Block ${index + 1}`;

      const titleInput = makeInput(
        block.title,
        value => {
          block.title = value;
        }
      );

      const startInput = makeInput(
        block.start,
        value => {
          block.start = value;
        },
        'time'
      );

      const endInput = makeInput(
        block.end,
        value => {
          block.end = value;
        },
        'time'
      );

      const timeRow = document.createElement('div');

      timeRow.className = 'school-day-time-row';

      timeRow.append(
        makeField('Start', startInput),
        makeField('End', endInput),
        makeField('Type', makeKindSelect(block))
      );

      const remove = makeButton(
        'Remove block',
        () => {
          schedule.blocks.splice(index, 1);
          markDirty();
          renderFields();
        }
      );

      remove.disabled = schedule.blocks.length <= 1;
      remove.className = 'school-day-remove';

      row.append(
        legend,
        makeField('Title', titleInput),
        timeRow,
        remove
      );

      blockList.append(row);
    });

    const add = makeButton(
      '＋ Add scheduled block',
      () => {
        schedule.blocks.push(
          followingBlock(schedule)
        );

        markDirty();
        renderFields();
      }
    );

    fields.append(
      blockList,
      add,
      makeBuffer('After School')
    );
  }

function renderWeekdays() {
  const container = get('school-day-weekdays');

  container.replaceChildren();

  // Display Monday first while retaining the
  // engine's Sunday-first weekday definitions.
  const orderedDays: Weekday[] = [
    ...WEEKDAYS.slice(1),
    WEEKDAYS[0]
  ];

  for (const day of orderedDays) {
    const row = document.createElement('label');

    row.className = 'school-day-weekday';

    const name = document.createElement('span');

    name.textContent =
      day.charAt(0).toUpperCase() + day.slice(1);

    const control = document.createElement('select');

    const noSchool = document.createElement('option');

    noSchool.value = '';
    noSchool.textContent = 'No School';

    control.append(noSchool);

    for (const schedule of draft.schedules) {
      const option = document.createElement('option');

      option.value = schedule.id;

      option.textContent =
        schedule.name || 'Untitled Schedule';

      control.append(option);
    }

    control.value = draft.weekdays[day] ?? '';

    control.onchange = () => {
      draft.weekdays[day] =
        control.value || null;

      markDirty();
    };

    row.append(name, control);
    container.append(row);
  }
}

  function renderExceptions() {
    const container = get('school-day-exceptions');

    container.replaceChildren();

    const dates = Object.keys(draft.overrides).sort();

    if (dates.length === 0) {
      const message = document.createElement('p');

      message.className = 'school-day-empty';
      message.textContent =
        'No date-specific exceptions configured.';

      container.append(message);
    }

    for (const date of dates) {
      const row = document.createElement('div');

      row.className = 'school-day-exception';

      const dateInput = document.createElement('input');

      dateInput.type = 'date';
      dateInput.value = date;
      dateInput.required = true;

      dateInput.setAttribute(
        'aria-label',
        `Exception date: ${date}`
      );

      dateInput.onchange = () => {
        const nextDate = dateInput.value;

        if (nextDate === date) return;

        if (!nextDate || !dateInput.validity.valid) {
          dateInput.value = date;
          error.textContent = 'Enter a valid date.';
          return;
        }

        if (Object.hasOwn(draft.overrides, nextDate)) {
          dateInput.value = date;

          error.textContent =
            'An exception already exists for that date.';

          return;
        }

        draft.overrides[nextDate] =
          draft.overrides[date];

        delete draft.overrides[date];

        markDirty();
        renderExceptions();
      };

      const control = document.createElement('select');

      control.setAttribute(
        'aria-label',
        `Schedule for ${date}`
      );

      const noSchool = document.createElement('option');

      noSchool.value = '';
      noSchool.textContent = 'No School';

      control.append(noSchool);

      for (const schedule of draft.schedules) {
        const option = document.createElement('option');

        option.value = schedule.id;
        option.textContent =
          schedule.name || 'Untitled Schedule';

        control.append(option);
      }

      control.value = draft.overrides[date] ?? '';

      control.onchange = () => {
        draft.overrides[date] =
          control.value || null;

        markDirty();
      };

      const remove = makeButton(
        'Remove',
        () => {
          delete draft.overrides[date];

          markDirty();
          renderExceptions();
        }
      );

      remove.setAttribute(
        'aria-label',
        `Remove exception for ${date}`
      );

      row.append(dateInput, control, remove);
      container.append(row);
    }
  }

  function render() {
    renderScheduleList();
    renderFields();
    renderWeekdays();
    renderExceptions();
  }

  select.onchange = () => {
    selectedId = select.value || null;
    render();
  };

  get('school-day-new').onclick = () => {
    const schedule = newSchedule();

    draft.schedules.push(schedule);
    selectedId = schedule.id;

    markDirty();
    render();
  };

  get('school-day-duplicate').onclick = () => {
    const source = selectedSchedule();

    if (!source) return;

    const copy = structuredClone(source);

    copy.id = newId();
    copy.name = `${source.name} Copy`.slice(0, 100);

    copy.blocks.forEach(block => {
      block.id = newId();
    });

    draft.schedules.push(copy);
    selectedId = copy.id;

    markDirty();
    render();
  };

  get('school-day-delete').onclick = () => {
    const schedule = selectedSchedule();

    if (!schedule) return;

    if (!window.confirm(
      `Delete "${schedule.name}" and clear its calendar assignments?`
    )) {
      return;
    }

    draft.schedules = draft.schedules.filter(
      item => item.id !== schedule.id
    );

    for (const day of Object.keys(
      draft.weekdays
    ) as (keyof SchoolCalendar['weekdays'])[]) {
      if (draft.weekdays[day] === schedule.id) {
        draft.weekdays[day] = null;
      }
    }

    for (const date of Object.keys(draft.overrides)) {
      if (draft.overrides[date] === schedule.id) {
        draft.overrides[date] = null;
      }
    }

    selectedId = draft.schedules[0]?.id ?? null;

    markDirty();
    render();
  };

  function requestClose() {
    if (
      dirty &&
      !window.confirm('Discard unsaved calendar changes?')
    ) {
      return;
    }

    dialog.close();
  }

get('school-day-export').onclick = () => {
  try {
    const json = exportCalendar(draft);

    const blob = new Blob(
      [json],
      { type: 'application/json' }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');

    link.href = url;

    link.download =
      `tempus-fugit-calendar-${localDateKey(new Date())}.json`;

    document.body.append(link);
    link.click();
    link.remove();

    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);

    error.textContent = '';

    notice.textContent =
      'Calendar export requested. ' +
      'Unsaved changes are included in the exported file.';

  } catch (problem) {
    error.textContent =
      problem instanceof Error
        ? problem.message
        : 'Unable to export the calendar.';
  }
};

  const fileInput = get<HTMLInputElement>(
    'school-day-file'
  );

  get('school-day-import').onclick = () => {
    fileInput.value = '';
    fileInput.click();
  };

  fileInput.onchange = async () => {
    const file = fileInput.files?.[0];

    if (!file) return;

    // Protect the editor from unexpectedly large files.
    const MAX_FILE_SIZE = 2 * 1024 * 1024;

    if (file.size > MAX_FILE_SIZE) {
      error.textContent =
        'Calendar file is too large. Maximum size is 2 MB.';

      fileInput.value = '';
      return;
    }

    // Capture the draft so an asynchronous file read
    // cannot replace a different editor session.
    const originalDraft = draft;

    try {
      const json = await file.text();
      const imported = importCalendar(json);

      if (!dialog.open || draft !== originalDraft) {
        return;
      }

      const confirmed = window.confirm(
        'Replace the calendar currently in the editor ' +
        'with this imported calendar? ' +
        'Browser storage will not change until you save.'
      );

      if (!confirmed) return;

      draft = imported;

      selectedId =
        draft.schedules[0]?.id ?? null;

      markDirty();
      render();

      notice.textContent =
        'Calendar imported. Review the schedules ' +
        'and select Save calendar to keep the changes.';

    } catch (problem) {
      if (dialog.open && draft === originalDraft) {
        error.textContent =
          problem instanceof Error
            ? problem.message
            : 'Unable to import the calendar.';
      }

    } finally {
      fileInput.value = '';
    }
  };

  get('school-day-close').onclick = requestClose;
  get('school-day-cancel').onclick = requestClose;

  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    requestClose();
  });

  get('school-day-save').onclick = () => {
    try {
      if (
        invalidStoredCalendar &&
        !window.confirm(
          'Replace the unreadable saved school calendar?'
        )
      ) {
        return;
      }

      draft = saveCalendar(storage, draft);
      dirty = false;
      invalidStoredCalendar = false;

      dialog.close();
    } catch (problem) {
      error.textContent =
        problem instanceof Error
          ? problem.message
          : 'Unable to save the school calendar.';
    }
  };

  openButton.onclick = () => {
    const result = loadCalendar(storage);

    draft = result.calendar;
    selectedId = draft.schedules[0]?.id ?? null;
    dirty = false;
    invalidStoredCalendar = result.status === 'invalid';

    error.textContent = '';
    notice.textContent = '';

    if (result.status === 'invalid') {
      notice.textContent =
        'The saved calendar could not be read. ' +
        'It has not been overwritten.';
    }

    if (result.status === 'unavailable') {
      notice.textContent =
        'Browser storage is unavailable. ' +
        'Calendar changes may not be saved.';
    }

    render();
    dialog.showModal();
  };
}
