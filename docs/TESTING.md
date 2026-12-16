# Planned checks
| Layer | Cases and expected behavior |
|---|---|
| Shared | Reject blank, decimal, 39 and 601. Accept 40 and 600. Reject tomorrow in patient timezone. |
| Reports | For 15 Oct 2026 include Oct 1–15 and Sep 1–30 separately. Test January rollover, leap February, empty results and 100, 100, 101 averaging 100.3. |
| PostgreSQL | Concurrent duplicate inserts persist one row. Conflicting moves leave the original intact. |
| API | Another patient cannot see or mutate a reading. Pending, revoked and expired doctors cannot read cached reports. |
| Worker | Retry creates one reminder. Four readings suppress it. |
| React | Keyboard entry, inline errors, failed save preserves input, delete cancellation preserves record. |
| Browser | Register, add, edit, verify reports, delete, sign out. Repeat doctor approval and revocation across separate browser contexts. |
