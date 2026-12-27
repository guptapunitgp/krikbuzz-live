# Krikbuzz Live deployment audit

Checked 27 December 2026 IST. [Vercel frontend](https://krikbuzz-live-nine-beta.vercel.app) and [Render health](https://krikbuzz-live-api-8e96.onrender.com/api/health) were accessible. Source checkout was 677a9b6. The two services are deployed. The full feature set is not ready for production.

## Follow-up deployment

- All 13,357 compact Cricsheet payloads matched the prepared package on database readback. The six-year snapshot contained 28,940 innings and 5,879,040 deliveries. The latest archived match date observed was 21 December 2026. Chrome and Edge passed six historical panels, series, innings switching and IPL season navigation from 2021 through 2026.
- The Vercel host is now authorized in Firebase. Chrome reached accounts.google.com. A real account sign-in was not completed.
- Production returned eight GDELT-indexed headlines. Search, links and layout passed in Chrome and Edge. An archive scorecard opened from News. Hourly refresh depends on Render remaining awake.
- After restoring rain-adjusted targets, all ten IPL 2026 NRR values were present. The public browser suite passed team and player searches, women’s matches, Tests, series, records, archive and offline reload in Chrome and Edge. The homepage accessibility scan reported no violations at 375 and 1280 pixels in either browser.
- VAPID configuration is enabled. The public key stayed stable across a deployment. The initial incognito profile denied registration. A disposable persistent Chrome profile registered with FCM and received a real demo score notification after the app tab closed. The test unsubscribed and deleted its temporary account. Physical lock-screen display and fully exited browsers remain unverified.
- Two signed-in local browser sessions exchanged Gemini-reviewed text, emoji, a WebP photo, a two-frame GIF and preset stickers in both directions. The receiver decoded both media files. No public test messages were posted.
- The replacement CricketData credential returned 25 matches. Chrome and Edge verified the public Matches tab against the provider snapshot, including 16 in progress, nine recent and zero upcoming. The backend checks at most every 15 minutes. The ball-by-ball simulator remains separate. No real fixture pick settlement was tested.

## Initial public checks before fixes

| Area | Result | Evidence and scope |
|---|---|---|
| API and storage | Passed | Health and match endpoints returned HTTP 200. The only match was the simulated demo. Recent deliveries returned 48 rows. Profile changes survived logout and login. |
| Live updates and offline reading | Passed | Chrome and Edge displayed the cached scorecard after an offline reload. After reconnecting, the observed delivery sequences were consecutive, including 462–468 in Chrome and 472–477 in Edge. |
| Account lifecycle | Passed | Mobile emulation in Chrome and Edge covered signup, reload, duplicate signup, incorrect password, preferences, Hindi profile heading, login, logout and deletion. Both deleted accounts returned 401 on login. |
| Permissions | Passed for checked routes | Anonymous profile, prediction and admin requests returned 401. A signed-in ordinary user received 403 for admin access. Admin operations were not executed publicly. |
| Match questions | Partial | A signed-in current-score question returned a calculated answer and source sequence. The database contained 72 commentary records at the first check. This does not test arbitrary Gemini questions or language accuracy. |
| Predictions | Partial | A private next-ball pick was accepted and settled on the next sequence. The temporary account was deleted. No public competition entries were submitted. |
| Chat and leaderboard | Partial | Both endpoints responded with empty lists. No public messages, media or leaderboard rows were created. Public multi-user moderation and ranking remain unverified. |
| Navigation | Passed for checked surfaces | Guest navigation and width checks passed at 320, 390, 768, 821, 1024, 1101 and 1440 pixels. Scorecard, analytics, highlights, predictions, chat, leaderboard, profile, alerts, news, matches, archive and discovery panels opened without uncaught page errors. Opening a panel does not establish data coverage. |
| Videos and commerce | Passed for available scope | Three archive videos played in both browsers. Official video links and four merchant destinations were present. The shopping list and live score during shopping worked. No checkout was attempted. |

## Findings at the initial audit (superseded by the follow-up above)

1. **Historical archive.** The production archive API and database both returned zero records. The archive browser test timed out on the 2020 match lookup. The current local collection had 13,004 records and approximately 973 MiB of logical data, differing from the earlier 13,362-match audit. Reconcile the source snapshot and verify capacity before import. Retest innings, series, IPL, search, records and historical form.
2. **Google login.** Firebase's authorized domain list omitted krikbuzz-live-nine-beta.vercel.app. Add the exact domain and complete a Google login with an authorized test account.
3. **Real matches.** The provider reported unavailable. Verify an authorized fixture, result and winner settlement separately from the simulator.
4. **News.** Production returned zero stories. Confirm publication rights, configure an authorized feed and verify hourly refresh and stale-data behavior.
5. **Alerts.** The service reported push disabled. Configure valid VAPID credentials and contact details and test with the browser closed on physical devices.
6. **Remaining verification.** Check chat media, live standings, admin workflows and load recovery on an isolated staging deployment. Validate speech, accessibility, regional translations and actual mobile devices. The previous 50-client load runs were local.

The isolated regression suite passed 12 tests in two files. Its intentional news outage test emits a refresh warning. See [local evidence](TEST_REPORT.md) and [performance results](PERFORMANCE_REPORT.md).
