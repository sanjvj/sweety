# V1 acceptance criteria
1. Patients register with name, email and password, sign in and sign out. Registration cannot grant doctor privileges. Onboarding is skippable.
2. Create, browse, edit and confirm deletion of personal readings. Require a real nonfuture calendar date, one of Morning (fasting), After breakfast, After lunch or After dinner, and a whole number from 40 through 600 mg/dL. Distinguish missing value, invalid value, future date, duplicate slot and full day. Allow backdating, optional time and edits across days.
3. Show highest, lowest, count and average to one decimal for the selected day, month through that date and entire preceding month. List daily readings by slot. Offer a first-entry action for empty reports.
4. Deliver paginated history, interactive monthly charts, Docker Compose, form tests, Redis invalidation, BullMQ reminders and assigned doctor reports after core flows work.
5. Patients approve exact-ID requests for ongoing or 24-hour read-only history including notes. Support multiple doctors, one optional ongoing primary, decline, cancellation and confirmed revocation.
6. Include themes, streaks, completion calendar, period comparisons, daily averages and slot series, adjustable local reminders and notifications. Missing values remain gaps. Show general reference guidance separately with individual-target caveat.
7. Stretch goals include notes, PDF printing, manual review queue and password recovery. V2 includes Google sign-in, clinician-proposed targets, reviewed escalation rules and hospital administration.
