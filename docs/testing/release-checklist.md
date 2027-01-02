# Release checklist

Run before each release. Record the result of every line in the run summary `docs/testing/runs/<YYYY-MM-DD>-<commit>/summary.md`.

- [ ] Smoke set `MT-SMOKE-001` to `MT-SMOKE-005` run on the commit under test.
- [ ] Every manual case for the stories in the release run on the commit under test.
- [ ] Tablet matrix run on the iPad and the Android tablet (`device-matrix.md`).
- [ ] Keep-awake run of 24 hours on each tablet, with the settings the admin must set recorded.
- [ ] Both orientations and the largest system text size checked on each device.
- [ ] Push on the iPhone checked only from the Home Screen. Android Chrome checked in the browser and installed.
- [ ] Two-person test with the tablet and a third scripted client editing one list and one event.
- [ ] Offline test in aeroplane mode on a phone and on the tablet. The calendar is read-only and lists are writable.
- [ ] Outside-calendar tests (Apple, ICS, Google) use a separate test calendar or feed only, never the family calendar.
- [ ] Soak run of the wall view for 24 hours with no stale screen and no reload loop.
- [ ] INP of 200 ms or less on the tablet, measured with the Chrome DevTools Performance panel or `web-vitals` on a debug build, and recorded in the run summary.
- [ ] Run summary written with cases run, passed, failed and blocked, device models and OS versions, and links to evidence.
