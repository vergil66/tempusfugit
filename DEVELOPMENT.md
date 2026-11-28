# Tempus Fugit — Development Guide

Last reviewed: November 5, 2026.

## Purpose and evidence

Tempus Fugit makes classroom time visible: what we are doing, how much time remains, and where we are in the period. It supports predictable routines and responsive teaching while leaving room for sustained student thinking, practice, conversation, and reflection.

**The clock shows the shape of the lesson without controlling the lesson.** This is a project design principle developed in conversation, not a quotation from either pedagogical text.

This guide combines project conversations, the supplied book photographs, and inspection of the local repository. Status labels mean:

- **Implemented locally:** present in the inspected source; not necessarily deployed or classroom-verified.
- **Requested:** explicitly described by the user, but not implemented in the inspected source.
- **Proposed:** a design interpretation or possible next step, not an approved implementation contract.
- **Unknown:** not established by the reviewed evidence.

Repository: `vergil66/tempusfugit`, inspected at `/Users/chrisjudson/tempusfugit`. Local HEAD was `cbab4c9e5f2dd8f2fd3145c48d169b665594a52b` (“Document Room Level prototype”). The working tree already contained modifications to `main.ts`, `model.ts`, `model.test.ts`, `package.json`, `package-lock.json`, and `style.css`, plus untracked `recovery.ts`. The package identifies itself as `0.3.0`. These local changes are included in this guide's implementation assessment; release and production parity are unknown.

The ChatGPT project mirror's `sources/` directory was empty. No synced reference files were changed. This is a documentation task, not authorization to complete the roadmap below.

## Pedagogical foundations

### Gallagher and Kittle: 180 Days

Kelly Gallagher and Penny Kittle's *180 Days: Two Teachers and the Quest to Engage and Empower Adolescents* informs recurring daily practice: **Read · Write · Study · Create · Share**. The user identifies this book as a source of classroom activity allocations. The supplied photograph of page 26, Figure 2.1, shows a 53-minute example:

| Practice | Example allocation |
| --- | ---: |
| Read: book talk | 2 minutes |
| Read: independent reading | 10 minutes |
| Write: notebook writing | 10 minutes |
| Study: text study or minilesson | 8 minutes |
| Create: work on a draft | 20 minutes |
| Share: debrief | 3 minutes |

These are a source example, not the app's defaults or universal prescriptions. The design implication is to protect recurring opportunities to read, write, study, create, and share while allowing teachers to adapt the rhythm to their classes.


### No More Telling as Teaching

**Bibliographic reference**

Tovani, Cris, and Elizabeth Birr Moje. *No More Telling as Teaching: Less Lecture, More Engaged Learning*. Heinemann, 2017. First edition, published April 12, 2017. Part of the *Not This, But That* series, with Ellin Oliver Keene and Nell K. Duke also credited.

**Pedagogical contribution**

The book provides a flexible model of student engagement that shifts the classroom's emphasis from extended teacher explanation to meaningful student work.

The supplied pages (48–51, 58–60) describe an instructional cycle:

1. **Opening:** Establish purpose, learning targets, and expectations.
2. **Minilesson or microlecture:** Provide concise instruction and modeling.
3. **Work time:** Protect sustained opportunities for independent and collaborative thinking.
4. **Catch and release:** Briefly regather students when emerging needs warrant intervention, then return them to work.
5. **Debriefing:** Make learning visible through reflection, conversation, and synthesis.

The cycle is a planning and reflection framework, not a prescribed sequence. It may begin at different points, repeat within a lesson, or extend across multiple class periods.

**Implications for Tempus Fugit**

- Instructional movements represent purposes, not merely countdown intervals.
- The largest portion of instructional time should generally support meaningful student engagement.
- Teachers retain authority to pause, extend, shorten, or redirect movements.
- Catch-and-release interventions should eventually be possible without destroying the continuity of the larger work session.
- Time elapsed does not measure learning achieved.
- Room noise should not be interpreted as a direct measure of engagement or classroom quality.

The application should support the teacher's responsiveness rather than impose rigid compliance with an instructional schedule.

### Two complementary dimensions — proposed vocabulary

**Orient → Model → Work → Regather → Reflect** describes instructional purpose. It is a project synthesis, not the book's exact terminology or an enforced sequence.

**Read · Write · Study · Create · Share** describes recurring practices. These dimensions overlap: reading can occur during Work, sharing during Reflect, and modeling during Study. Do not equate them one-to-one or require every lesson to traverse all five purposes.

The current data model stores free-text movements. It does not implement these categories, nesting, or catch-and-release interruptions.

## Principles

1. Preserve teacher agency. Make timing mode and its consequences clear; allow pausing and early transitions.
2. Protect sustained student work and reflection. Avoid designing every interval around teacher talk.
3. Make the classroom display calm and immediately readable. Current activity and remaining time take priority.
4. Share one live session across display modes. A presentation change must not reset or duplicate clocks.
5. Keep basic classroom use local and inexpensive. No account, external API, or AI call is required for timers or Room Level.
6. Treat room sound as contextual information. Quiet is not inherently better than discussion; volume is not a behavior score.
7. Keep changes small and classroom-testable. Inspect existing code, reuse it, and avoid unrelated refactoring.
8. Separate evidence from aspiration. Update this guide when implementation, defaults, or verification change.

## Current architecture and status

The inspected app uses TypeScript with direct DOM rendering, CSS, and Vite. It is not a React application. There is no application backend, database, authentication, or implemented service integration.

| File | Verified responsibility |
| --- | --- |
| `index.html` | Browser entry document |
| `main.ts` | DOM UI, plan/session ownership, presets, editing, timing mode, views, chime, recovery wiring |
| `model.ts` | Versioned plan types, validation, defaults, pure timing transitions and formatting |
| `recovery.ts` | Parsing and validation of tab-local recovery snapshots |
| `room-level.ts` | Microphone lifecycle, relative amplitude, smoothing, sensitivity, local meter UI |
| `style.css` | Teacher/student presentation and responsive styling |
| `model.test.ts` | Timing, validation, and recovery tests |
| `browser.mjs` | Browser verification script; currently contains stale assumptions |
| `package.json`, `tsconfig.json` | Tooling scripts and strict TypeScript configuration |
| `vercel.json` | Static build configuration; deployment itself was not verified |

### Implemented locally

- Editable class name, period, movement titles, instructions, and whole-minute durations.
- One to twenty movements; adding, removing, and reordering phases in the editor.
- Browser-local named class presets. Names are matched after trimming and case normalization. Saving edits starts a fresh session; class switches also reset clocks.
- Total-class and current-movement clocks; pause/resume, manual Next, Finish, and confirmed Reset.
- Automatic advancement, currently **on by default in a new tab**, with a teacher toggle stored in session storage.
- Teacher View, Student View, fullscreen, progress indicators, current/next movement, and agenda.
- Optional movement-ending chime, browser-local preference, and audio activation handling.
- Refresh recovery with a 12-hour validity window from the saved snapshot; running sessions include time spent reloading, paused sessions remain paused.
- Room Level with explicit microphone enable/disable, sensitivity, and QUIET / GOOD / LOUD labels.

### Not implemented in the inspected source

The dedicated shallow Classroom Projection View; semantic movement categories; live catch-and-release insertion/resumption; live duration adjustment that preserves the session; movement-specific sound expectations; timing history; Threshold import or write-back; Passage synchronization; cross-tab or cross-device session synchronization.

### Documentation and verification discrepancies

The README describes manual-only progression, but `main.ts` enables automatic progression by default and calls `autoAdvance()` while rendering. Preserve this distinction until the intended default is explicitly settled; do not silently change code to match the pedagogical proposal.

`npm test` passed all **13 tests** on November 5, 2026. These cover manual timing, plan validation, and recovery. They do not directly test `autoAdvance()`. A recovery unit test that preserves an index does not establish that the UI will preserve it: the next render can advance an overdue running session.

`browser.mjs` expects manual overtime on a fresh tab and a button named “Save rhythm”; the current UI defaults to automatic progression and says “Save class preset.” Its earlier success report in the README is historical evidence, not current verification. The browser script, production build, projection readability, and microphone behavior were not rerun for this documentation task.

## Movement and timing model

### Existing contract

`ClassPlan` has `version: 1`, `className`, `periodMinutes`, ordered `movements`, and optional `source.classId` / `source.lessonId`. Each `Movement` has stable `id`, `title`, `description`, integer `minutes`, and hex `color`.

`validatePlan(unknown)` checks the main plan and movement fields, requires unique movement IDs, and returns a clone. Period and movement durations must be 1–240 whole minutes; movement count must be 1–20. Movement totals may differ from the period length. Optional provenance is typed but not runtime-validated by the current validator; an external adapter will need stronger boundary validation.

The default 50-minute rhythm is:

| Movement | Minutes |
| --- | ---: |
| Latin Phrase Interaction | 3 |
| Independent Reading | 10 |
| Course Work | 25 |
| Flex Time | 10 |
| Record What We Did | 2 |

These are app defaults, not a transcription of the 53-minute book example. Changing period length does not redistribute movement durations. The UI reports unallocated time or over-allocation.

### Existing clock semantics

`Session` stores movement index, accumulated total and movement elapsed milliseconds, an optional running timestamp, and completion state. Elapsed time is calculated from timestamps rather than interval counts; the 200 ms rendering interval does not define elapsed time. Background/reload time and computer sleep count while running. Changes to the system clock can affect results.

| Action or condition | Current behavior |
| --- | --- |
| Pause/resume | Both clocks pause/resume together; paused time is excluded |
| Manual Next | Preserve total elapsed time; reset the next movement's elapsed time; retain running/paused state |
| Final manual Next | Mark complete and freeze both clocks |
| Manual mode at zero | Clamp countdown to zero, display overtime, await teacher action |
| Automatic mode at zero | Advance through elapsed movements, carrying excess time forward |
| Automatic final boundary | Complete at the end of the movement sequence, excluding elapsed time after that boundary |
| Period reaches zero | Does not independently force a transition; sequence total and period length may differ |
| Open editor | Pause running class; cancel leaves it paused; save creates a fresh session |
| Switch view | Retain the same live session |

Plans/presets and chime preference use `localStorage`; recovery and automatic-mode preference use `sessionStorage`. Independent tabs/devices do not share a live timer. Microphone permission is requested explicitly; refresh leaves capture off and sensitivity at its default.

### Proposed responsive timing extensions

Allow a teacher to extend or shorten a live movement without resetting the class, and briefly regather students before returning to sustained work. Keep planned allocation distinct from actual elapsed time. Before implementation, decide whether a regathering interval consumes the work allocation, suspends it, or adds time; how it affects the period budget; and what recovery must preserve. No event log or nested-session schema is selected yet.

## Feature requirements

### Requested next feature: Classroom Projection View

Source: “Design Classroom Projection View.” This is distinct from the existing Student View.

- Occupy approximately the bottom 20–25% of a 16:9 projected screen, leaving the upper area available for lesson content and Passage (called Crossing in the original request).
- Use a horizontal arrangement: compact class identity, prominent current movement, largest-type remaining time, simple movement progress, and compact room-level status.
- Include a compact movement sequence distinguishing completed, current, and upcoming movements.
- Hide editing, setup, detailed audio controls, debugging information, and secondary statistics; retain a clear way back to Teacher View.
- Render the same session and microphone reading. Switching modes must preserve both clocks, movement, progress, class, and capture state.
- Respond to shallow viewport height as well as width. Reduce secondary information before sacrificing activity/timer readability.
- Reuse existing sound categories first. The request's examples of “appropriate” or “too loud” do not establish new implemented thresholds.

Acceptance: run a class, switch both ways without any state reset, confirm a single capture stream, exercise paused/overtime/completed states, and assess legibility on the actual classroom projector. The smallest implementation may reuse the existing DOM rather than introduce a component framework. Automatic placement alongside another app or a second synchronized window is not established by the request and remains a design question.

### Room Level: preserve the prototype boundary

Implemented signal path: microphone → Web Audio analyser → relative amplitude → smoothing/hysteresis → QUIET / GOOD / LOUD display. Sensitivity adjusts the reading. Processing stays in memory in the browser; it does not record, upload, retain audio history, or play microphone input through speakers.

The meter is not calibrated dB SPL and does not know the pedagogical expectations of a movement. Future movement-specific expectations are proposed only. Logging, automatic warnings, historical graphs, and service integrations were explicitly deferred in the original prototype discussion. OFF, permission failure, and PAUSED states must remain intelligible and must not interfere with timing.

## Threshold and Passage boundaries

The related repositories' development documents describe Threshold as a reflective classroom daybook for planning, noticing, and remembering teaching, and Passage as a discussion/reflection environment that makes student thinking visible. Passage was formerly Crossing; its development history records the name change with v1.1 in October 2026. These are documented product roles, not an audit of those applications' current runtime behavior.

The proposed division of responsibility is:

| Product | Role in the classroom workflow |
| --- | --- |
| Threshold | Prepare plans and retain teacher reflection/teaching memory |
| Tempus Fugit | Present and facilitate the live temporal rhythm |
| Passage | Facilitate discussion, responses, and reconsideration |

**No integration is implemented.** The existing `ClassPlan` boundary and optional source IDs are preparation for a future Threshold adapter, not proof of a working connection.

Proposed first integration: map a selected Threshold lesson to a validated local plan, preserve provenance, and allow Tempus Fugit to run independently afterward. Specify transport, schema/version compatibility, ownership, failure behavior, and handling of local edits before building it. If credentials are needed, they belong behind an authenticated server boundary, never in the browser bundle.

The immediate Passage relationship is display coexistence. Do not assume shared accounts, state, APIs, iframe support, or event synchronization. Any later write-back of actual timing or reflection to Threshold requires an explicit contract and user-visible behavior. Do not couple clock transitions to student scores, confidence, or microphone readings.

## Roadmap — proposed order, no promised dates

| Stage | Outcome and completion evidence |
| --- | --- |
| 1. Reconcile baseline | Decide intended automatic/manual default; align README and browser checks; add tests for automatic catch-up, completion, mode changes, and recovery through the UI |
| 2. Projection strip | Deliver the requested shallow view using existing live state; verify with a real classroom display | Done
| 3. Responsive movements | Define and test live duration changes and regather/resume semantics without losing total elapsed time |
| 4. Optional pedagogical metadata | Trial purpose/practice labels and, only if useful, movement-specific sound expectations; preserve free-text flexibility and migrate saved plans explicitly |
| 5. Threshold adapter | Define and validate a one-way plan contract; verify standalone operation when the source is unavailable |
| 6. Evaluate further connections | Decide whether Passage coordination or reflective timing summaries solve a demonstrated classroom need before adding them |

## Development conventions

Use small, focused changes. Preserve unrelated working-tree edits and read-only project references. Inspect code and current behavior before introducing abstractions. Keep pure timing transitions in `model.ts`; keep browser, storage, rendering, and audio effects outside that model. Preserve stable movement IDs and explicit plan versions. Use one source of session truth across views and one microphone capture lifecycle.

Treat imported or stored plans as untrusted data. Validate before use, handle invalid storage gracefully, and render teacher-entered text through safe text insertion or escaping. Keep timer operation independent of network access and microphone availability. Preserve keyboard access, visible focus, meaningful labels, and text alongside color indicators. Avoid announcing every timer tick to assistive technology.

The repository currently declares Node `>=22.12.0` and these commands:

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

`npm run dev` binds to `127.0.0.1`. `npm run build` runs TypeScript checking and Vite and produces `dist/`. `vercel.json` configures `npm test && npm run build`; that configuration does not establish a successful deployment. No deployment or dependency update is part of this document's creation.

For timing changes, test elapsed-time boundaries, pause/resume, manual/automatic transitions, multi-movement background catch-up, period/allocation mismatch, completion, and recovery. For projection or audio changes, supplement automated checks with targeted browser and classroom checks. The user has offered to handle classroom/browser testing to conserve credits; provide a short checklist and report exactly which checks remain unperformed. Do not repeat costly broad verification without a reason.

Before using `node browser.mjs`, update its stale expectations. It requires Chrome and a local app on port 5173 and writes screenshots to `test-results/`. Passing model tests alone does not establish UI or microphone correctness.

Update this file and the README when behavior changes. Record implementation evidence and verification separately from release/deployment claims. Avoid committing build outputs, secrets, or `node_modules/`.

## Open decisions and unknowns

- Should teacher-led/manual progression or automatic progression be the default? Current code and older documentation disagree.
- Which local changes have been committed, released, or deployed? Production state was not checked.
- How should catch-and-release and live duration changes affect planned and actual time?
- Should semantic categories remain optional labels, become templates, or be omitted after classroom trials?
- What window arrangement best supports the bottom-quarter display? Separate-window synchronization is not implemented.
- Does movement-specific sound feedback improve instruction without becoming a compliance signal?
- What exact Threshold export contract and Passage display boundary should be supported?

## Source register


1. **Classroom Time Architecture:** User-supplied photographs from *180 Days: Two Teachers and the Quest to Engage and Empower Adolescents* (Gallagher and Kittle) and *No More Telling as Teaching: Less Lecture, More Engaged Learning* (Tovani and Moje, 2017). The former informs recurring classroom practices and sample time allocations; the latter informs the flexible student-engagement cycle. The project synthesis and accompanying discussion distinguish source terminology from proposed Tempus Fugit design vocabulary.

2. [Design Classroom Projection View](https://chatgpt.com/c/6ac19ac6-9720-83e9-a310-8e9d6e47aa30): explicit user requirements for the bottom-quarter classroom display and focused implementation approach.
3. [Classroom Decibel Meter Apps](https://chatgpt.com/c/6ac01563-8180-83e9-b755-873e3f6b9d59): local-only prototype scope and preference for economical development with user-led classroom testing.
4. Local Tempus Fugit files listed in the architecture table, plus `README.md`; inspected November 5, 2026. Source behavior takes precedence over conflicting prose when describing this checkout.
5. Sibling repository `../threshold-web/DEVELOPMENT.md`, opening project overview: Threshold's conceptual role. Its release claims were not independently verified here.
6. Sibling repository `../passage/DEVELOPMENT.md`, opening history and version table: Passage's purpose and Crossing rename. Its implementation was not audited here.

Conversation links may require access to the user's ChatGPT account. This register describes the sources actually reviewed; it is not a claim that all historical project conversations were exhaustively searched.


---

### v0.5b — School Calendar Editor and Persistence

November 27, 2026

Status: Implemented and browser-tested.

#### New capabilities

- Create, edit, duplicate, and delete bell schedules.
- Configure scheduled block titles, types, and times.
- Assign bell schedules to weekdays.
- Configure date-specific schedule exceptions.
- Explicitly designate dates as No School.
- Save calendars in browser-local storage.
- Import and export complete calendars as JSON.
- Preserve unsaved changes in an independent editor draft.
- Validate calendar data before saving or importing.
- Protect existing calendar data from invalid imports.

#### New files

- schedule-storage.ts
- schedule-storage.test.ts
- schedule-editor.ts

#### Modified files

- main.ts
- style.css
- tsconfig.json

#### Architectural decisions

- Native HTML dialog using direct DOM rendering.
- No additional dependencies.
- School calendar storage remains independent of class
presets and classroom session recovery.
- Opening the School Day Editor does not intentionally
pause or reset instructional timing.
- Import replaces the calendar draft, not saved storage.
- Explicit saving is required to persist imported changes.
- Export includes the current calendar draft.
- JSON import size is limited to 2 MB.
- Date-specific exceptions take precedence over weekday
assignments.

#### Verification

- 23 additional persistence and JSON exchange tests.
- 94 total automated tests at the last verified build.
- Bell Schedule Editor browser-tested by the developer.
- Weekly schedule assignments confirmed working.
- Schedule Exceptions interface added.
- JSON import and export confirmed working.
- No new dependencies introduced.

#### Remaining limitations

- School calendar is not yet connected to live countdowns.
- Date exceptions are configured individually.
- No automatic association with class presets.
- No cross-device synchronization.
- No external school calendar integrations.

The next milestone is v0.5c, connecting the school-day
timing engine to the live application and Projection View.
------------------------------------------------------------
## Development milestone — November 27, 2026

### v0.4 — Classroom Projection and Responsive Timing

Completed prior to the v0.5 development branch.

The existing classroom timing model supports responsive
movement duration adjustments while preserving elapsed
classroom time and the original class plan.

Verified baseline:

- 26 automated tests passed.
- TypeScript compilation passed.
- Vite production build passed.
- Session recovery preserves movement adjustments.
- Automatic movement advancement respects adjusted durations.

### v0.5 — The Autonomous School Day

**Guiding principle:**

The clock shows the shape of the lesson without controlling
the lesson.

**Development philosophy:**

Engage · Reduce · Persist

Tempus Fugit is developing two complementary dimensions
of time:

1. School Day Clock — anchored to the computer's local
wall clock and configured bell schedules.
2. Classroom Clock — responsive to instructional movements
and teacher decisions.

The School Day Clock does not automatically mutate the
existing classroom session. Pausing instructional time
does not pause the school day.

### v0.5a — Bell Schedule Engine

Status: Implemented and locally verified.

Development branch: `v0.5-autonomous-day`

New files:

- `schedule.ts`
- `schedule.test.ts`

Modified configuration:

- `package.json`
- `tsconfig.json`

No existing classroom application source files were changed.

#### Data contract

The version 1 SchoolCalendar contains:

- Named bell schedules with stable IDs.
- Ordered scheduled blocks with stable IDs.
- Recurring weekday assignments.
- Date-specific schedule overrides.
- Explicit null assignments representing no school.

Scheduled blocks support:

- Class
- Lunch
- Passing
- Other

Times use local 24-hour HH:mm notation.

Date-specific overrides take precedence over recurring
weekday assignments. Unassigned weekdays have no
scheduled school day.

#### Automatic school-day construction

The engine generates:

- A 20-minute before-school block.
- Passing periods from unscheduled gaps.
- A 20-minute after-school block.

Explicitly scheduled passing periods are preserved.
Adjacent scheduled blocks do not generate additional
passing periods.

Internally generated block IDs use a reserved @ prefix.

#### Timing engine

The getSchoolDayState() function determines:

- Applicable bell schedule.
- Current school-day status.
- Current block.
- Next block.
- Elapsed milliseconds.
- Remaining milliseconds.
- Complete daily block sequence.

School-day states:

- noSchool
- notStarted
- active
- finished

Scheduled boundaries use inclusive start times and
exclusive end times.

The engine recalculates its state from the supplied local
date and time rather than accumulating timer ticks.

This supports opening the application during an active
period, browser refreshes, background throttling, and
recalculation after computer sleep.

The engine has no browser, storage, DOM, microphone,
network, or classroom-session dependencies.

#### Verification

November 27, 2026:

- 26 existing classroom tests passed.
- 45 new schedule tests passed.
- 71 total tests passed.
- Zero test failures.
- TypeScript compilation passed.
- Vite production build passed.
- Production asset hashes unchanged from v0.4.

Tests include validation, weekday resolution, date-specific
overrides, holidays, weekends, split classes, passing
periods, countdown precision, exact bell boundaries,
time jumps, and calendar immutability.

#### Current limitations

- No Schedule Editor yet.
- No school-calendar persistence yet.
- No actual school bell schedules bundled.
- No Projection View integration yet.
- No association between periods and class presets.
- Holidays require explicit calendar overrides.
- Before-school and after-school buffers are fixed
at 20 minutes.
- Unscheduled gaps are interpreted as passing periods.
- Overnight schedules are outside the current scope.

The current user-facing classroom experience is unchanged.

### Remaining v0.5 roadmap

| Version | Scope | Status |
| --- | --- | --- |
| v0.5a | Schedule model, validation, timing engine | Verified |
| v0.5b | Schedule Editor, local persistence, JSON exchange | Next |
| v0.5c | Autonomous countdowns and Projection View integration | Planned |
| v0.5d | Between Bells content | Planned |

Future possibilities:

- Associate class presets with scheduled periods.
- Preserve instructional continuity across split periods.
- Support editable Between Bells content.
- Explore appropriate Threshold integration.

All development remains local-first. No accounts,
external databases, or network services are required.
