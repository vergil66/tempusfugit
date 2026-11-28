import { RECOVERY_KEY, readRecovery } from './recovery';
import './style.css';
import { mountRoomLevel } from './room-level';
import { mountScheduleEditor } from './schedule-editor';
import { version } from './package.json';
import {
  defaultPlan,
  validatePlan,
  newSession,
  times,
  toggle,
  advance,
  autoAdvance,
  clock,
  movementDuration,
  adjustMovementDuration,
  type ClassPlan
} from './model';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const escape = (s: string) => s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
let plan = structuredClone(defaultPlan), session = newSession(), student = false, storageMessage = '';
try { const saved = localStorage.getItem('class-clock-plan-v1'); if (saved) plan = validatePlan(JSON.parse(saved)); } catch { storageMessage = 'Saved settings could not be loaded. Using the default rhythm.'; }
// Class names identify presets. One storage write keeps the selected class and library together.
let presets: ClassPlan[] = [structuredClone(plan)];
const presetKey = (name: string) => name.trim().toLocaleLowerCase();
try {
  const raw = localStorage.getItem('tempusfugit-presets-v1');
  if (raw) {
    const saved = JSON.parse(raw);
    if (!Array.isArray(saved.plans) || saved.plans.length === 0) throw new Error('Invalid presets');
    const loaded: ClassPlan[] = saved.plans.map(validatePlan);
    if (new Set(loaded.map(p => presetKey(p.className))).size !== loaded.length) throw new Error('Duplicate presets');
    presets = loaded;
    plan = structuredClone(presets.find(p => presetKey(p.className) === saved.selected) ?? presets[0]);
  }
} catch { storageMessage = 'Saved classes could not be loaded. Your current rhythm is still available.'; }
function savePresets() {
  try {
    localStorage.setItem('tempusfugit-presets-v1', JSON.stringify({ plans: presets, selected: presetKey(plan.className) }));
    storageMessage = '';
  } catch { storageMessage = 'Changes work now, but this browser cannot save them. Keep this tab open.'; }
}
$('app').innerHTML = `
<header><a class="brand" href="./" aria-label="Tempus fugit home"><span class="brand-icon">◷</span> TEMPUS FUGIT <span class="beta">BETA</span></a><div class="view-tools"><button id="fullscreen">⛶ <span>Full screen</span></button><button id="view">Projection View ↗</button></div></header>
<main><section class="class-heading"><div><p class="eyebrow">OUR TIME TOGETHER</p><h1 id="class-name"></h1></div><button id="edit" class="teacher-only">Edit class & rhythm <span>↗</span></button></section>
<section id="projection" class="projection-view" aria-label="Classroom projection status">
  <div class="projection-primary">

    <div class="projection-class-block">
      <span class="projection-kicker">CLASS</span>
      <strong id="projection-class"></strong>
    </div>

    <div class="projection-movement-block">
      <span class="projection-kicker">NOW</span>
      <strong id="projection-movement"></strong>
      <span id="projection-instruction" class="projection-instruction"></span>
    
      <div class="projection-movement-track">
        <div id="projection-movement-progress"></div>
      </div>
    </div>

    <div
      id="projection-countdown"
      class="projection-countdown"
      role="timer"
      aria-label="Movement time remaining"
    ></div>

    <div id="projection-noise" class="projection-noise" data-level="off">
      <span class="projection-kicker">ROOM</span>
      <strong id="projection-noise-reading">OFF</strong>

      <div class="projection-noise-meter">
        <div id="projection-noise-fill"></div>
      </div>
    </div>

  </div>

  <ol id="projection-rhythm" class="projection-rhythm"></ol>
</section>
<section class="preset-bar teacher-only" aria-label="Saved classes"><label for="class-preset">Saved classes<select id="class-preset"></select></label><button id="new-class">＋ New class</button><button id="delete-class" class="quiet">Remove saved class</button><p id="preset-note" role="status">Saved on this browser only.</p></section>
<div class="workspace"><section class="clock-panel" aria-label="Current movement"><div class="clock-top"><span id="movement-number" class="eyebrow"></span><span id="state" class="status" role="status"></span></div><h2 id="movement-title"></h2><p id="description"></p><div id="countdown" class="countdown" role="timer" aria-label="Movement time remaining"></div><p id="clock-caption" class="clock-caption"></p><div class="movement-track"><div id="movement-progress"></div></div><div class="up-next"><span class="eyebrow">UP NEXT</span><strong id="next-title"></strong><span id="next-duration"></span></div></section>
<aside class="period-panel"><div class="period-top"><p class="eyebrow">CLASS TIME LEFT</p><span id="period-length"></span></div><div id="total-countdown" class="total-countdown" role="timer" aria-label="Class time remaining"></div><p id="period-caption">A little structure. Room to learn.</p><div class="period-track"><div id="period-progress"></div></div><div class="rhythm-title"><h2>Today’s rhythm</h2><span id="planned-total"></span></div><ol id="rhythm"></ol><p id="allocation"></p><section id="room-level" class="room-level" aria-label="Room level"></section></aside></div>
<section class="controls" aria-label="Timer controls"><div class="control-buttons"><button id="start" class="primary">▶ Start class</button><button id="next">Next movement →</button><button id="reset" class="quiet teacher-only">↺ Reset</button></div><p id="control-note">You set the pace. Movements advance only when you say so.</p></section>
<footer><span class="footer-brand">Vergil’s Coffee Table <span class="footer-version">· Tempus fugit v${version}</span></span><span id="save-note">Settings saved on this browser</span></footer></main>
<dialog id="editor"><form id="plan-form"><div class="dialog-heading"><div><p class="eyebrow">MAKE IT YOURS</p><h2>Class & rhythm</h2></div><button type="button" id="close-editor" aria-label="Close editor">✕</button></div><p>Saving starts a fresh class. Use a new class name to save another preset; an existing name updates that preset.</p><div class="form-top"><label>Class name<input id="name-input" name="className" maxlength="100" required></label><label>Period (minutes)<input id="period-input" name="period" type="number" min="1" max="240" step="1" required></label></div><div id="movement-fields"></div><p id="draft-allocation" role="status"></p><p id="form-error" role="alert"></p><div class="dialog-actions"><button type="button" id="cancel-editor">Cancel</button><button class="primary" type="submit">Save class preset</button></div></form></dialog>
<dialog id="reset-dialog"><h2>Start this class again?</h2><p>Both clocks return to the beginning. Your class name and rhythm stay saved.</p><div class="dialog-actions"><button id="cancel-reset">Keep class</button><button id="confirm-reset" class="primary">Reset clocks</button></div></dialog>`;
mountRoomLevel($('room-level'));
// Automatic advancement is the default for each new tab.
let automatic = true;

try {
  automatic = sessionStorage.getItem('tempusfugit-auto') !== 'off';
} catch {
  // Automatic mode still works if storage is unavailable.
}

const autoButton = document.createElement('button');
autoButton.type = 'button';
autoButton.id = 'auto-advance';
document.querySelector('.preset-bar')!.append(autoButton);
mountScheduleEditor(
  document.querySelector<HTMLElement>('.preset-bar')!
);

function updateAutoButton() {
  autoButton.textContent = automatic
    ? 'Auto-advance: On'
    : 'Auto-advance: Off';
  
  autoButton.setAttribute('aria-pressed', String(automatic));
  
  $('control-note').textContent = automatic
    ? 'Phases advance automatically. Pause or skip whenever you need.'
    : 'You set the pace. Click Next to advance each phase.';
}

autoButton.onclick = () => {
  automatic = !automatic;
  
  try {
    sessionStorage.setItem(
      'tempusfugit-auto',
      automatic ? 'on' : 'off'
    );
  } catch {
    // Keep the selected mode for this page.
  }
  
  updateAutoButton();
  renderClock();
};

// Live movement adjustments belong to Teacher View only.
const timeControls = document.createElement('div');
timeControls.className = 'time-adjust-controls teacher-only';

timeControls.innerHTML = `
  <span class="time-adjust-label">ADJUST CURRENT MOVEMENT</span>
  <button id="subtract-minute" type="button"
    aria-label="Shorten current movement by one minute">
    − 1 min
  </button>
  <span id="live-duration" role="status"></span>
  <button id="add-minute" type="button"
    aria-label="Extend current movement by one minute">
    + 1 min
  </button>
`;

document.querySelector('.controls')!.append(timeControls);

function changeMovementTime(change: number) {
  // Settle any automatic transition before changing time.
  renderClock();
  
  if (session.complete) return;
  
  const movement = plan.movements[session.index];
  
  try {
    session = adjustMovementDuration(
      session,
      movement,
      change,
      Date.now()
    );
    
    renderClock();
    persistSession(true);
  } catch (error) {
    $('control-note').textContent =
      error instanceof Error
        ? error.message
        : 'Unable to adjust movement time.';
  }
}

$('subtract-minute').onclick = () => changeMovementTime(-1);
$('add-minute').onclick = () => changeMovementTime(1);

updateAutoButton();

function renderPlan() {
  $('class-name').textContent = plan.className;
  $('projection-class').textContent = plan.className;
  
  $('projection-rhythm').innerHTML = plan.movements
    .map(
      (m, i) => `
        <li style="--row-color:${m.color}">
          <span class="projection-step-number">${String(i + 1).padStart(2, '0')}</span>
          <span class="projection-step-title">${escape(m.title)}</span>
          <span class="projection-step-duration">${m.minutes}m</span>
        </li>
      `
    )
    .join('');
  $<HTMLSelectElement>('class-preset').innerHTML = presets.map(p => `<option value="${escape(presetKey(p.className))}">${escape(p.className)}</option>`).join('');
  $<HTMLSelectElement>('class-preset').value = presetKey(plan.className);
  $<HTMLButtonElement>('delete-class').disabled = presets.length < 2;
  $('preset-note').textContent = storageMessage || 'Saved on this browser only.';
  $('period-length').textContent = `${plan.periodMinutes} min period`;
  $('planned-total').textContent = `${plan.movements.reduce((a,m)=>a+m.minutes,0)} min`;
  $('rhythm').innerHTML = plan.movements.map((m,i)=>`<li style="--row-color:${m.color}"><span class="step">${String(i+1).padStart(2,'0')}</span><span>${escape(m.title)}</span><strong>${m.minutes}<small> min</small></strong></li>`).join('');
  $('allocation').textContent = allocation(plan.periodMinutes, plan.movements.reduce((a,m)=>a+m.minutes,0));
  $('save-note').textContent = storageMessage || 'Settings saved on this browser';
  renderClock();
}
function allocation(period:number, sum:number) { return sum===period ? 'Every minute has a place.' : sum<period ? `${period-sum} min unallocated · room to flex` : `${sum-period} min over the period · adjust or advance early`; }
function renderClock() {
  const now = Date.now();
  
  // Sound the ending chime before changing phases.
  const current = plan.movements[session.index];
  const before = times(session, now);
  checkChime(
    movementDuration(session, current) * 60000 - before.movement
  );
  
  // Carry any elapsed extra time into the next phase.
  if (automatic) {
    session = autoAdvance(session, plan.movements, now);
  }
  
  // Save the updated phase for refresh recovery.
  persistSession();
  
  const m = plan.movements[session.index];
  const next = plan.movements[session.index + 1];
  const t = times(session, now);
  const liveMinutes = movementDuration(session, m);
  const remaining = liveMinutes * 60000 - t.movement;
  const totalRemaining = plan.periodMinutes * 60000 - t.total;
  
  // Show the live allocation without altering the saved plan.
  const adjusted = liveMinutes !== m.minutes;
  
  $('live-duration').textContent = adjusted
    ? `${liveMinutes} min · planned ${m.minutes}`
    : `${liveMinutes} min`;
  
  const minus = $<HTMLButtonElement>('subtract-minute');
  const plus = $<HTMLButtonElement>('add-minute');
  
  minus.disabled =
    session.complete ||
    liveMinutes <= 1 ||
    (liveMinutes - 1) * 60000 < t.movement;
  
  plus.disabled =
    session.complete ||
    liveMinutes >= 240;
  
  // Keep both agenda displays synchronized with live durations.
  document.querySelectorAll('#rhythm li').forEach((row, i) => {
    const duration = row.querySelector('strong');
    
    if (duration) {
      duration.textContent =
        `${movementDuration(session, plan.movements[i])} min`;
    }
  });
  
  document.querySelectorAll('#projection-rhythm li').forEach((row, i) => {
    const duration = row.querySelector('.projection-step-duration');
    
    if (duration) {
      duration.textContent =
        `${movementDuration(session, plan.movements[i])}m`;
    }
  });
  
  document.documentElement.style.setProperty('--movement',m.color);
  document.documentElement.style.setProperty('--next-color', !session.complete && next ? next.color : '#263d33');
  $('movement-number').textContent = `MOVEMENT ${String(session.index+1).padStart(2,'0')} / ${String(plan.movements.length).padStart(2,'0')}`;
  $('state').textContent = session.complete?'Class complete':session.startedAt!==null?'● In progress':t.total>0?'Ⅱ Paused':'Ready when you are';
  $('movement-title').textContent = session.complete?'Nicely done.':m.title;
  $('description').textContent = session.complete?'A little time to reflect. A fresh start next class.':m.description;
  $('countdown').textContent = clock(remaining);
  $('clock-caption').textContent = session.complete?'CLASS COMPLETE':remaining<=0?`WRAP UP · ${clock(-remaining)} over · advance when ready`:'REMAINING IN THIS MOVEMENT';
  $('total-countdown').textContent = clock(totalRemaining);
  $('period-caption').textContent = totalRemaining<=0?`Period ended · ${clock(-totalRemaining)} over`:session.complete?'Class finished. See you next time.':'A little structure. Room to learn.';
  $('movement-progress').style.width =
    `${Math.min(100, t.movement / (liveMinutes * 60000) * 100)}%`;
  $('projection-movement').textContent =
    session.complete ? 'Class complete' : m.title;
    $('projection-instruction').textContent =
      session.complete
        ? 'Take a moment to reflect before you leave.'
        : m.description;
  
  $('projection-countdown').textContent =
    session.complete ? '00:00' : clock(remaining);
  
  $('projection-movement-progress').style.width =
    `${session.complete
      ? 100
      : Math.min(100, t.movement / (liveMinutes * 60000) * 100)
    }%`;
  $('period-progress').style.width = `${Math.min(100,t.total/(plan.periodMinutes*60000)*100)}%`;
  $('next-title').textContent = session.complete?'Ready for a new class':next?.title ?? 'A moment to reflect';
  $('next-duration').textContent = !session.complete&&next?`${next.minutes} min`:'';
  $('start').textContent = session.complete?'Class complete':session.startedAt!==null?'Ⅱ Pause':t.total>0?'▶ Resume':'▶ Start class';
  ($('start') as HTMLButtonElement).disabled=session.complete;
  ($('next') as HTMLButtonElement).disabled=session.complete;
  $('next').textContent=next?'Next movement →':'Finish class ✓';
  document.querySelectorAll('#rhythm li').forEach((row,i)=>{row.classList.toggle('current',i===session.index&&!session.complete); row.classList.toggle('done',i<session.index||session.complete); if(i===session.index&&!session.complete)row.setAttribute('aria-current','step');else row.removeAttribute('aria-current');});
  document.querySelectorAll('#projection-rhythm li').forEach((row, i) => {
    row.classList.toggle(
      'current',
      i === session.index && !session.complete
    );
    
    row.classList.toggle(
      'done',
      i < session.index || session.complete
    );
    
    if (i === session.index && !session.complete) {
      row.setAttribute('aria-current', 'step');
    } else {
      row.removeAttribute('aria-current');
    }
  });
  
  // Projection View reuses the existing room-level engine.
  // This mirrors only its presentation, not its audio processing.
  const roomHost = $('room-level');
  
  const roomReading =
    roomHost.querySelector<HTMLElement>('.room-reading')?.textContent ?? 'OFF';
  
  const roomFill =
    roomHost.querySelector<HTMLElement>('.room-fill')?.style.width ?? '0%';
  
  const projectionNoise = $('projection-noise');
  
  projectionNoise.dataset.level =
    roomHost.dataset.level ?? 'off';
  
  $('projection-noise-reading').textContent =
    roomReading;
  
  $('projection-noise-fill').style.width =
    roomFill;
}
$('start').onclick = () => {
  renderClock();
  session = toggle(session, Date.now());
  renderClock();
};

$('next').onclick = () => {
  renderClock();
  session = advance(session, plan.movements.length, Date.now());
  renderClock();
};
$('view').onclick = () => {
  student = !student;
  
  document.body.classList.toggle('student', student);
  
  $('view').textContent = student
    ? 'Teacher View ↙'
    : 'Projection View ↗';
  
  persistSession();
};
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{$('control-note').textContent='Full screen is unavailable here. Use your browser’s full-screen command.';}};
document.addEventListener('fullscreenchange',()=>{$('fullscreen').innerHTML=document.fullscreenElement?'⛶ <span>Exit full screen</span>':'⛶ <span>Full screen</span>';});
const editor = $<HTMLDialogElement>('editor');
let draftMovements: ClassPlan['movements'] = [];

const phaseColors = [
  '#755027',
  '#32617f',
  '#34634c',
  '#745589',
  '#995344',
  '#286b70',
  '#735b76'
];

function captureDraft() {
  const data = new FormData($<HTMLFormElement>('plan-form'));
  
  draftMovements = draftMovements.map((movement, index) => ({
    ...movement,
    title: String(data.get(`title-${index}`) ?? ''),
    description: String(data.get(`description-${index}`) ?? ''),
    minutes: Number(data.get(`minutes-${index}`))
  }));
}

function renderMovementFields() {
  $('movement-fields').innerHTML = draftMovements.map((movement, index) => `
    <fieldset>
      <legend>
        <span style="color:${movement.color}">●</span>
        Phase ${index + 1}
      </legend>

      <div class="form-top">
        <label>
          Phase name
          <input
            name="title-${index}"
            value="${escape(movement.title)}"
            maxlength="100"
            required
          >
        </label>

        <label>
          Minutes
          <input
            name="minutes-${index}"
            type="number"
            min="1"
            max="240"
            step="1"
            value="${movement.minutes || ''}"
            required
          >
        </label>
      </div>

      <label>
        Student instruction
        <input
          name="description-${index}"
          value="${escape(movement.description)}"
          maxlength="300"
        >
      </label>

      <div class="phase-actions">
        <button
          type="button"
          data-phase-action="up"
          data-index="${index}"
          aria-label="Move phase ${index + 1} up"
          ${index === 0 ? 'disabled' : ''}
        >↑ Move up</button>

        <button
          type="button"
          data-phase-action="down"
          data-index="${index}"
          aria-label="Move phase ${index + 1} down"
          ${index === draftMovements.length - 1 ? 'disabled' : ''}
        >↓ Move down</button>

        <button
          type="button"
          data-phase-action="remove"
          data-index="${index}"
          aria-label="Remove phase ${index + 1}"
          ${draftMovements.length === 1 ? 'disabled' : ''}
        >Remove</button>
      </div>
    </fieldset>
  `).join('') + `
    <button
      type="button"
      data-phase-action="add"
      ${draftMovements.length >= 20 ? 'disabled' : ''}
    >＋ Add phase</button>
  `;
  
  draftAllocation();
}

$('movement-fields').addEventListener('click', event => {
  const target = event.target as HTMLElement;
  const button = target.closest<HTMLButtonElement>(
    'button[data-phase-action]'
  );
  
  if (!button || button.disabled) return;
  
  captureDraft();
  
  const action = button.dataset.phaseAction;
  const index = Number(button.dataset.index);
  let focusIndex = index;
  
  if (action === 'add' && draftMovements.length < 20) {
    const usedColors = new Set(draftMovements.map(item => item.color));
    const color =
      phaseColors.find(candidate => !usedColors.has(candidate)) ??
      phaseColors[draftMovements.length % phaseColors.length];
    
    draftMovements.push({
      id: crypto.randomUUID(),
      title: 'New phase',
      description: '',
      minutes: 5,
      color
    });
    
    focusIndex = draftMovements.length - 1;
  } else if (action === 'remove' && draftMovements.length > 1) {
    draftMovements.splice(index, 1);
    focusIndex = Math.min(index, draftMovements.length - 1);
  } else if (action === 'up' && index > 0) {
    [draftMovements[index - 1], draftMovements[index]] =
      [draftMovements[index], draftMovements[index - 1]];
    
    focusIndex = index - 1;
  } else if (
    action === 'down' &&
    index < draftMovements.length - 1
  ) {
    [draftMovements[index], draftMovements[index + 1]] =
      [draftMovements[index + 1], draftMovements[index]];
    
    focusIndex = index + 1;
  }
  
  renderMovementFields();
  
  document.querySelector<HTMLInputElement>(
    `[name="title-${focusIndex}"]`
  )?.focus();
});

function openEditor(newClass = false) {
  if (session.startedAt !== null) {
    session = toggle(session, Date.now());
  }
  
  renderClock();
  
  draftMovements = structuredClone(plan.movements);
  
  $<HTMLInputElement>('name-input').value =
    newClass ? '' : plan.className;
  
  $<HTMLInputElement>('period-input').value =
    String(plan.periodMinutes);
  
  $('form-error').textContent = '';
  renderMovementFields();
  editor.showModal();
}
$('edit').onclick=()=>openEditor();
$('new-class').onclick=()=>openEditor(true);
$('class-preset').onchange=()=>{
  const select = $<HTMLSelectElement>('class-preset');
  const chosen = presets.find(p => presetKey(p.className) === select.value);
  if (!chosen || presetKey(chosen.className) === presetKey(plan.className)) return;
  if (!session.complete && (session.startedAt !== null || session.elapsed > 0 || session.index > 0)) {
    if (session.startedAt !== null) session = toggle(session, Date.now());
    renderClock();
    if (!window.confirm(`Switch to ${chosen.className}? This resets both clocks. Cancel keeps the current class paused.`)) {
      select.value = presetKey(plan.className); return;
    }
  }
  plan = structuredClone(chosen); session = newSession(); savePresets(); renderPlan();
};
$('delete-class').onclick=()=>{
  if (presets.length < 2) return;
  if (session.startedAt !== null) session = toggle(session, Date.now());
  renderClock();
  if (!window.confirm(`Remove the saved class “${plan.className}” from this browser? Another saved class will load with fresh clocks.`)) return;
  presets = presets.filter(p => presetKey(p.className) !== presetKey(plan.className));
  plan = structuredClone(presets[0]); session = newSession(); savePresets(); renderPlan();
};
function draftAllocation() {
  const data = new FormData($<HTMLFormElement>('plan-form'));
  
  const total = draftMovements.reduce(
    (sum, _, index) =>
      sum + Number(data.get(`minutes-${index}`) || 0),
    0
  );
  
  $('draft-allocation').textContent = allocation(
    Number($<HTMLInputElement>('period-input').value),
    total
  );
}

$('plan-form').addEventListener('input', draftAllocation);

$('close-editor').onclick =
  $('cancel-editor').onclick = () => editor.close();
  
$('plan-form').onsubmit = event => {
  event.preventDefault();
  
  const data = new FormData($<HTMLFormElement>('plan-form'));
  
  try {
    captureDraft();
    
    const updated = validatePlan({
      ...plan,
      className: String(data.get('className')).trim(),
      periodMinutes: Number(data.get('period')),
      movements: draftMovements.map(movement => ({
        ...movement,
        title: movement.title.trim(),
        description: movement.description.trim()
      }))
    });
    
    const existing = presets.findIndex(
      preset =>
        presetKey(preset.className) === presetKey(updated.className)
    );
    
    if (
      existing >= 0 &&
      presetKey(updated.className) !== presetKey(plan.className) &&
      !window.confirm(
        `Replace the saved rhythm for ${presets[existing].className}?`
      )
    ) {
      return;
    }
    
    plan = updated;
    
    if (existing >= 0) {
      presets[existing] = structuredClone(plan);
    } else {
      presets.push(structuredClone(plan));
    }
    
    savePresets();
    session = newSession();
    renderPlan();
    editor.close();
  } catch {
    $('form-error').textContent =
      'Use a class name, a name for every phase, and whole minutes ' +
      'from 1 to 240. Keep between 1 and 20 phases.';
  }
};
$('reset').onclick=()=>{$<HTMLDialogElement>('reset-dialog').showModal();};
$('cancel-reset').onclick=()=>$<HTMLDialogElement>('reset-dialog').close();
$('confirm-reset').onclick=()=>{session=newSession();renderClock();$<HTMLDialogElement>('reset-dialog').close();};
// Optional movement-ending chime.
let chimeEnabled = false;
let audioContext: AudioContext | null = null;
let chimeIndex = -1;
let chimePlayed = false;

try {
  chimeEnabled = localStorage.getItem('tempusfugit-chime') === 'on';
} catch {
  // The chime still works if browser storage is unavailable.
}

const chimeButton = document.createElement('button');
chimeButton.type = 'button';
chimeButton.className = 'teacher-only';
document.querySelector('.view-tools')!.prepend(chimeButton);

function updateChimeButton() {
  chimeButton.textContent = chimeEnabled ? '♪ Chime on' : '♪ Chime off';
  chimeButton.setAttribute('aria-pressed', String(chimeEnabled));
  chimeButton.title = 'Play a gentle sound when a movement ends';
}

async function prepareAudio(): Promise<boolean> {
  try {
    audioContext ??= new AudioContext();
    
    if (audioContext.state !== 'running') {
      await audioContext.resume();
    }
    
    return audioContext.state === 'running';
  } catch {
    return false;
  }
}

function playChime() {
  if (!audioContext || audioContext.state !== 'running') return;
  
  const now = audioContext.currentTime;
  
  // Two soft sine-wave notes with a gradual fade.
  for (const [offset, frequency] of [[0, 660], [0.3, 880]]) {
    const oscillator = audioContext.createOscillator();
    const volume = audioContext.createGain();
    const start = now + offset;
    
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(0.12, start + 0.03);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.9);
    
    oscillator.connect(volume);
    volume.connect(audioContext.destination);
    
    oscillator.start(start);
    oscillator.stop(start + 1);
    
    oscillator.onended = () => {
      oscillator.disconnect();
      volume.disconnect();
    };
  }
}

function checkChime(remaining: number) {
  if (chimeIndex !== session.index || remaining > 0) {
    chimeIndex = session.index;
    chimePlayed = false;
  }
  
  if (remaining <= 0 && !chimePlayed && !session.complete) {
    chimePlayed = true;
    
    if (chimeEnabled) {
      playChime();
    }
  }
}

chimeButton.onclick = async () => {
  if (chimeEnabled) {
    chimeEnabled = false;
  } else {
    const ready = await prepareAudio();
    
    if (!ready) {
      chimeButton.textContent = 'Sound unavailable — try again';
      return;
    }
    
    chimeEnabled = true;
    playChime(); // Preview the sound when enabled.
  }
  
  try {
    localStorage.setItem(
      'tempusfugit-chime',
      chimeEnabled ? 'on' : 'off'
    );
  } catch {
    // Keep the current setting for this tab.
  }
  
  updateChimeButton();
};

// Browsers require a click to enable audio after loading a page.
// This runs alongside the existing Start/Pause handler.
$('start').addEventListener('click', () => {
  if (chimeEnabled) void prepareAudio();
});

// Recovery belongs to this tab, so separate classroom tabs do not overwrite each other.
let lastSnapshot = '';
function persistSession(force = false) {
  const snapshot = JSON.stringify({ plan, session, student });
  if (!force && snapshot === lastSnapshot) return;
  try {
    sessionStorage.setItem(RECOVERY_KEY, JSON.stringify({ version: 1, savedAt: Date.now(), plan, session, student }));
    lastSnapshot = snapshot;
  } catch {
    $('save-note').textContent = 'Refresh recovery unavailable in this browser. Keep this page open.';
  }
}
try {
  const restored = readRecovery(sessionStorage.getItem(RECOVERY_KEY), Date.now());
  if (restored) {
    plan = restored.plan;
    session = restored.session;
    student = restored.student;
    document.body.classList.toggle('student', student);
    $('view').textContent = student
      ? 'Teacher View ↙'
      : 'Projection View ↗';
    // A phase that expired during reload must not replay an old chime.
    chimeIndex = session.index;
    
    chimePlayed =
      times(session, Date.now()).movement >=
      movementDuration(
        session,
        plan.movements[session.index]
      ) * 60000;
    
    const notice = document.createElement('div');
    notice.className = 'recovery-notice';
    notice.setAttribute('role', 'status');
    const text = document.createElement('span');
    text.textContent = session.complete ? 'Finished class restored.' : session.startedAt !== null ? 'Class restored. Both clocks kept running.' : 'Class restored. Both clocks are paused.';
    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.textContent = chimeEnabled ? 'Continue & enable chime' : 'Continue';
    dismiss.onclick = async () => {
      if (chimeEnabled && !await prepareAudio()) {
        text.textContent = 'Class restored. Sound could not be enabled; use the Chime button to try again.';
        dismiss.textContent = 'Dismiss';
        dismiss.onclick = () => notice.remove();
        return;
      }
      notice.remove();
    };
    notice.append(text, dismiss);
    document.querySelector('main')!.prepend(notice);
  }
} catch { /* Storage unavailable: the existing fresh-class workflow still works. */ }
window.addEventListener('pagehide', () => persistSession(true));
document.addEventListener('visibilitychange', () => { if (document.hidden) persistSession(true); });
updateChimeButton();
renderPlan();setInterval(renderClock,200);
