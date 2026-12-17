# Sweety release notes

## v1.0.0 · Initial public release

[Open Sweety](https://sweety-bmer.onrender.com) · [Reviewer guide](https://github.com/sanjvj/sweety/blob/v1.0.0/README.md) · [Download the 2-minute 24-second walkthrough](https://github.com/sanjvj/sweety/releases/download/v1.0.0/Sweety-v1.mp4)

### Patient journal

- Register, sign in and record up to four readings per day. Correct or delete an entry, filter history and jump to a page.
- Review daily results, month-to-date and previous-month statistics. Explore individual readings in the trend chart and print a report to PDF.
- Copy a patient ID from Me, approve or revoke doctor access and choose a primary doctor. Approved doctors can read notes and review reports.

### Engineering

- PostgreSQL constraints and transactions protect slot uniqueness. Redis caches versioned reports. A BullMQ worker checks opt-in daily reminders.
- The release candidate passed 107 tests across 24 files. CI checks the full workspace, Compose stack and hosted Docker image.
- Reversed History dates produce a specific validation error. Unexpected server errors log a limited diagnostic without request contents.

### Review notes

The patient and doctor demos share fictional data and reset daily. Use separate browser profiles to try both roles. The free host can sleep, so reminders are best effort. Email password recovery and timezone editing are deferred to V2. Use fictional data only.
