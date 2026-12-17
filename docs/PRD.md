# Sweety · Product requirements for V1

**Baseline 17 Dec 2026 · Assignment due Saturday 19 Dec 2026 · Exact submission hour unconfirmed.** The brief estimates 10–15 hours across three days. The expanded scope exceeds that estimate. Protect a runnable submission at each milestone and describe unfinished items honestly.

[Start here](../README.md) · [System architecture](HLD.md) · [Contracts](LLD.md) · [Design rules](DESIGN.md) · [Tests](TESTING.md) · [Decision history](DECISIONS.md)

## 1. Product outcome

A patient should be able to answer three questions without reconstructing their day from a spreadsheet. What did I last record? Which of four entries remain? What happened over a particular reporting period? A doctor can review the same history after the patient grants access. The patient keeps the journal when they switch doctors.

**Example journey.** A patient enters a fasting value on a phone, forgets lunch and adds it that evening. They correct yesterday's date, check that both summaries changed, then approve a second opinion for 24 hours. The consulting doctor sees historical reports during the grant. The regular doctor's grant remains independent. Neither doctor changes a reading.

This is an educational demonstration for synthetic information. Do not promise clinical monitoring, diagnosis, medication guidance, emergency response, a callback, regulatory compliance or safe storage of real patient records.

### Who uses it

| Person | Need | Successful outcome |
|---|---|---|
| Patient, including someone unfamiliar with technology | Large readable numbers, few steps, confidence about who can see notes | From a missing slot, enter a value and save without reselecting the date or slot |
| Returning patient | Repair an error without losing the original on failure | A conflicting edit explains the conflict, keeps the draft and leaves stored history intact |
| Regular or consulting doctor | Find only authorized people and understand access duration | Read a dated report, distinguish temporary from ongoing access and lose access on expiry |
| Evaluator or new developer | Reproduce the application without private configuration | Follow the README, run tests, load isolated examples and reproduce the core journey |

## 2. Delivery and evidence

**Journal milestone.** Patients can now manage readings with optional notes and time, view a seven-day trend, filter paginated history and switch among all three reports. See [verification](TESTING.md) and [running screens](../README.md). Local demo entry, fixture controls and a doctor roster are implemented. Doctor requests, approval, revocation, primary selection and read-only reports now work locally. The care inbox covers requests, decisions, primary changes and expiry. Patient reminders are available through the local worker. Summary shows general glucose guidance and a comparison with the nearest earlier same-slot entry in the seven-day window. Primary doctors can acknowledge manual review requests. Hosted delivery remains open. The table preserves the original estimate and starting point.

Priority describes the agreement. Status describes the repository at [87ef5a3](https://github.com/sanjvj/sweety/tree/87ef5a3). A mockup, database migration or proposed API alone does not complete a feature.

| Priority | Scope | Evidence at baseline |
|---|---|---|
| Required first | Patient signup, login, ownership, reading CRUD, validation, three reports and empty states | Registration, login, session restoration and logout work locally. Shared reading validation and database constraints exist. Signed-in screen shows account information. Reading routes, ownership flows and reports remain open. |
| All seven bonuses targeted | Paginated history, monthly line chart, Compose, React Testing Library, Redis invalidation, BullMQ, assigned doctors | Compose starts PostgreSQL. Worker parses a job payload. Doctor profiles and grant constraints exist. Remaining integration and user workflows pending. |
| Agreed V1 additions | Two themes, onboarding, summary, measurement time, consistency, comparisons, calendar, Care Team, primary doctor, reminders, notification center and demo access | Authentication adapts to system theme. Demo buttons show explanatory dialogs. No interactive seed experience yet. |
| V1 stretch after core and bonuses | Notes, printable PDF, manual review queue, forgot password and email reset | Note column and input validation exist. Keep every item on the release checklist. |
| Delivery | Public history, setup, seed, screenshots or 2–3 minute walkthrough, notes, automated checks, preview and live links | Public repository, PRs, README and CI exist. Hosting, seed, release evidence and release tag pending. |

## 3. Functional requirements and acceptance

### AUTH-01 · Identity and access

Public signup creates a patient only. Require full name, email, password and confirmation. Detect a local timezone, allow later correction and generate a unique non-sequential patient ID. No doctor, phone number, birth date or medical details are needed to start. Show password visibility controls and explain rejected fields without losing unrelated input.

A successful signup signs the patient in. Existing users sign in through the same screen. Route by server-confirmed profile. Restore a valid session on refresh. Signing out removes private screens and cached account data. An expired session returns the user to sign-in. A failed connection offers retry without presenting an empty journal.

Provision doctors through a controlled process, initially isolated demonstration accounts. Public users cannot select a doctor role. Professional verification and organizational onboarding are outside V1.

### ONB-01 · First visit

Offer three short, skippable steps once per patient account. Welcome the patient, illustrate the four daily slots, then explain sharing with a copyable patient ID. Copying an ID grants no access. Completion or skipping persists across devices. Returning patients go straight to Summary. Care Team always provides the same ID.

### LOG-01 · Record, inspect, correct and delete

A reading includes a patient-local date, slot and whole-number glucose value in mg/dL. Measurement time is optional and independent of entry time. Allow backdating before registration and any permitted slot regardless of the clock. Do not infer how long after eating the measurement occurred.

| Stored slot | Display | Daily position |
|---|---|---|
| `fasting` | Morning (fasting) | 1 |
| `breakfast` | After breakfast | 2 |
| `lunch` | After lunch | 3 |
| `dinner` | After dinner | 4 |

Selecting a missing row preselects that date and slot. A general Add action permits date and slot selection. Occupied slots offer an edit path. Permit editing date, slot, value, optional time and any enabled note. Recheck the target day, excluding the row being edited. Saving an unchanged slot on a full day must succeed. Double submissions must never duplicate entries.

**Full day and corrections.** Add reading offers only unused slots on the selected day. When all four exist, show the date, the daily limit and all four values with Edit actions. Never default to Morning. The full-day path offers editing only. Directly opening an existing row still allows separately confirmed deletion. Selecting an existing reading in Summary, History, a daily report or the full-day list asks for confirmation before opening the editor. Cancel leaves the reading untouched.

Mark a reading (edited) after the first saved change to its date, slot, glucose, measurement time or note. Keep the marker on subsequent changes, including a change back to the original value. An unchanged save leaves the flag alone. Both patients and currently authorized doctors see this status alongside individual readings. Doctors remain read-only.

Confirm deletion with date, slot, value and impact on notes. Cancel preserves the entry. A failed save preserves the draft. A successful mutation refreshes summary, history, aggregates, calendar and streaks for every affected date.

**Notes extension.** A collapsed optional text field accepts up to 250 characters. Explain before entry that authorized doctors can see notes. Use a small indicator in Summary, expandable text in history and full text in details and daily reports. Monthly views link to the relevant day. Never show a private-note promise.

### LOG-02 · Validation contract

| Condition | Patient-facing response and recovery |
|---|---|
| Missing, blank or whitespace value | “Please enter a glucose value.” Focus the value field. |
| Decimal, malformed or outside 40–600 inclusive | “Value must be a whole number between 40 and 600 mg/dL.” Keep the typed value. |
| Duplicate slot on a partially filled date | “You already have an After lunch reading for this date.” Substitute the actual slot and offer Edit. |
| Fifth reading | “You can add only 4 readings per day.” Offer that day's entries. |
| Future date in the patient's timezone | “Date cannot be in the future.” Offer the date picker. |
| Future measurement time today | “Time cannot be in the future.” Disable later hours and minutes in the clock and reject the same input at the API. |
| Missing or impossible date, missing or unknown slot | Identify the field and ask for a valid calendar date or one of the four choices. |

**Time assumption.** The assignment prohibits future dates. Sweety extends that rule to an optional measurement time on the patient’s current day. At 17:13, accept 17:13 or earlier today, and any valid time through 23:59 yesterday. Allow a blank time. This restriction does not apply to scheduling reminders. Slot names do not impose a measurement schedule.

The full-day and duplicate rules overlap. A new fifth entry receives the full-day message first. The database must also reject simultaneous conflicts. Input limits describe storage validity only.

### SUM-01 · Summary and history

Show date navigation, the latest entry for the displayed day, slot and optional measurement time, progress such as “3 of 4”, a quick-add action, a seven-day trend and a completion streak. Use the approved grouped list on mobile. Expose recent entries, pending requests and the Care Team without making daily entry depend on them. The chart opens on the selected date. Day shows the four individual measurements and 7 days compares the same four positions across the week.

History groups dates newest first and slots in daily order. Support page navigation, date range and slot filters. Reset pagination when a filter changes. The list must distinguish a new account from no matches. Editing or deleting the last item on a page returns to a valid page. A doctor receives read-only report details, never patient mutation actions.

### REP-01 · Required reports

The selected date anchors all three views. Show the exact covered dates, including the year, even when the selection changes the previous month across a year boundary.

| Tab | For 15 Oct 2026 | Inclusion |
|---|---|---|
| Daily | 15 Oct | All recorded slots and individual rows with their values |
| Month to date | 1–15 Oct | First through selected day inclusive |
| Previous month | 1–30 Sep | Entire calendar month immediately before selected month |

Each shows highest, lowest, average rounded to one decimal and number of readings. Weight each reading equally. For 100, 100 and 101 show 100, 101, 100.3 and 3 in the corresponding fields. With one entry all three value statistics coincide. With none show “No readings for this period”, zero count and no fabricated values. Patients can add or change dates. Doctors can change dates.

### REP-02 · Exploration and engagement

- Show all readings by default in monthly trends. A slot filter compares that measurement across dates. Keep averages in the report statistics. Use tap or hover details with date, slot or series, value and unit. Missing days break lines. Daily view uses individual slots.
- Show averages by slot and a calendar where shade means 0–4 recordings. Provide numeric equivalents. A date opens its daily report. Future dates are disabled.
- Compare daily against the prior day, month-to-date against the same elapsed days of the previous month clamped to its end, and a complete previous month against the one before it. Show “No previous data available” when needed. Never imply lower glucose is automatically better.
- Consistency is recorded entries divided by four times eligible completed days. 54 of 60 yields 90%. Exclude today from completed days and show today's progress separately. A new account with no eligible days gets an explanation. See [calculation assumptions](LLD.md#report-calculations) for pre-registration history.
- Four distinct slots complete a streak day. An unfinished today preserves yesterday's streak. A missed completed day breaks it. Recompute after corrections, including past deletions. Avoid guilt, competitive rankings and celebratory clinical claims.
- Stretch export uses a light A4 print view with identity, period, generation date, units, statistics, chart, history, optional notes, page breaks and disclaimer. Use browser Save as PDF and avoid server-side report files.

### EDU-01 · Educational reference

Keep this guide separate from patient-specific values and show the note alongside it. The [CDC reference](https://www.cdc.gov/diabetes/treatment/index.html) describes common pre-meal targets of 80–130 mg/dL, below 180 mg/dL two hours after the **start** of a meal, and below 70 mg/dL as low. A slot labeled after lunch does not establish elapsed time. Do not infer targets, add an arbitrary margin, label personal readings safe or trigger medical alerts.

> Your targets may be different. These ranges are general guidance. Age, health conditions, medications and other factors can affect your targets. Ask your doctor which targets apply to you. Sweety tracks readings and does not provide medical advice or emergency monitoring.

### CARE-01 · Doctor access and consent

1. The patient shares their ID directly. An authenticated doctor enters the exact ID, selects ongoing or temporary access and submits a request. No global search, phone lookup or medical details appear before approval.
2. The patient sees an in-app request showing identity, duration, full historical scope, reports, notes and read-only restrictions. Opening it does not approve it. The patient may decline and the doctor may cancel a pending request.
3. Approval starts access. Temporary access lasts exactly 24 hours **from approval**. Ongoing access lasts until revoked. Duplicate live requests are disallowed. A previously declined, cancelled, revoked or expired relationship can be requested again.
4. A doctor searches their own authorized list, sees access duration and latest reading, then opens reports. Permission must be checked even for previously cached results. A doctor at the same hospital has no inherited access.
5. The patient can approve multiple doctors, designate one optional ongoing primary doctor and confirm a change or revocation. Removing a primary clears the designation. Removing any grant leaves history and other grants intact. Revocation stops future access immediately. Previously viewed information cannot be recalled.

| Capability | Owning patient | Approved ongoing doctor | Active temporary doctor | Other account |
|---|---|---|---|---|
| Read historical reports and included notes | Yes | Yes | Yes | No |
| Create, edit or delete records | Yes | No | No | No |
| Approve, revoke or choose primary | Yes | No | No | No |
| Receive manual review request | Sends | Primary only | No | No |

**Review extension.** A patient may ask their primary doctor for review. Surface outstanding requests first, with a badge, recent trends and Mark reviewed. Notify the patient only after the action succeeds. New readings can be distinguished from reviewed ones. No automatic escalation, callback commitment or clinical triage.

### PREF-01 · Preferences and notifications

Profile shows initials, name, email and patient ID where applicable. Offer light, dark and system appearance, timezone editing, sign-out and planned password change. Use 16 Dec 2026 and localized times. Password recovery by email remains conditional on time and provider availability.

A patient can enable one daily reminder and choose its local time, initially 8 PM. Recheck whether fewer than four slots exist before creating the reminder. Offer the missing-entry path. Retries never duplicate a day's reminder. Delivery is best effort. The assignment also requires a privacy-safe background log and a reviewer demonstration.

Group notifications by day, distinguish unread items, allow mark one or all as read and refresh on focus and periodically. Include requests, grants, refusals, revocation, expiry, reminders and optional reviews. Stale links explain the current status. Marking as read never changes access.

### DEMO-01 · Review and submission

Provide Patient demo and Doctor demo entries leading to isolated contexts. Only explicit Load demo data and Clear demo data actions under Settings change fixtures. The required seed command provisions an isolated review environment and sample records on explicit invocation. Never seed on server startup, ordinary signup or a production request. Plan roughly 90 days of synthetic entries, gaps, notes, multiple doctors and patients, pending and active grants, primary and temporary examples. No real records or credentials in screenshots.

## 4. Non-functional acceptance

| ID | Requirement | Evidence needed before claiming it |
|---|---|---|
| NFR-01 | Correctness and isolation | Concurrency and cross-account tests exercise PostgreSQL and the HTTP API. Failed moves retain originals. Expired and revoked grants cannot return cached data. |
| NFR-02 | Privacy and recovery | Inspect logs, exported files and browser state after logout. Never log passwords, tokens, notes or readings. Test safe retries and lost connections. |
| NFR-03 | Accessibility | Target WCAG 2.2 AA. Test keyboard entry, focus return, assistive labels, chart alternatives, contrast, zoom and reduced motion in both themes. |
| NFR-04 | Responsive usability | Verify 320px through wide desktop, mobile keyboard and safe areas. Test current Chrome, Firefox, Safari and Edge before claiming browser coverage. |
| NFR-05 | Responsiveness and availability | Bound history queries, inspect representative query plans, compare warm and cold loads and measure cached vs uncached reports. Simulate Redis loss and confirm the journal still works. No latency guarantee has been set. |
| NFR-06 | Maintainability | Strict TypeScript, Zod boundaries, shared tested domain rules, semantic tokens, migrations and green automated checks. Keep examples and contracts synchronized. |
| NFR-07 | Operability and cost | Rehearse a clean setup, separate test and deployment data, document cold starts and verify a ₹0 path before enabling hosted services. Do not activate billing. |

## 5. Release and later work

A reviewer needs a public repository with coherent commits, tested install and database steps, client/server/test commands, variable inventory, seed instructions, assumptions, limitations, screenshots or recording and a short improvement plan. Include CI evidence and a tagged V1 release when ready. See [verification gates](TESTING.md).

V2 candidates in order of dependency are verified doctor invitations and identity, QR or single-use invitations, custom durations and history scope, hospital administration and access audit history. Personalized clinician-proposed targets require patient approval and measurement context before any clinically reviewed monitoring, escalation or follow-up. Other candidates include Google sign-in, verification and two-factor authentication, individual slot reminders, email and push delivery, CSV, custom periods, longer trends, meal and medication context, devices, caregiver access, localization and offline support. Production readiness also requires operational monitoring, tested recovery, retention and privacy review. These are recommendations rather than V1 promises.
