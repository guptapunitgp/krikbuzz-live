# Krikbuzz Live · functional comparison

## Reference inspection and scope

For Krikbuzz Live, we reviewed the reference platform’s public [homepage](https://www.cricbuzz.com/), [mobile page](https://www.cricbuzz.com/mobileapps) and [Android listing](https://play.google.com/store/apps/details?id=com.cricbuzz.android). The website combines featured fixtures and match-state filters with schedules, archives, editorial, series, teams and rankings. The mobile offering emphasizes local languages, match updates, commentary, notifications and statistics. This inventory describes accessible public functionality. No private app, subscription or installed native client was inspected. Broadcast footage, copied articles and third-party visual assets are excluded.

## Navigation and page hierarchy

- Home → featured results, followed teams and independent simulated centre
- Matches → provider snapshots / schedule / results → score detail where licensed
- Discover → international / leagues / domestic / women / IPL → series → season results → match
- Match → innings → participants, toss, ground, officials → batting / bowling → stands, wickets, overs, chart → delivery timeline
- Discover → teams / players / records → filtered appearances and performance → source match
- External resources → ICC rankings, news and schedule
- Live demo → scorecard / analysis / replay / predictions / rankings / moderated chat / questions
- Account → favourite teams, language, data settings and alerts. Store opens official merchant sites.

## Implementation checklist and data requirements

1. Run auth, engine, fan interaction and real socket regression checks first. Preserve demo contracts.
2. Extend the [Cricsheet JSON](https://cricsheet.org/format/json/) import with event, season, gender, team type, stable identities, officials, playing participants, venues, format limits, toss and outcome. Preserve missing values.
3. Index compact per-match batting and bowling summaries separately from lazy delivery detail. Restrict record claims to imported coverage. Use balls, not decimal overs, in rate calculations.
4. Build original match, team, player and series browsing. Separate observed outcomes from derived values. Use only the supported league scoring policy. Never infer rain adjustments without data.
5. Keep licensed provider data separate from the demo. Use official outbound resources if republishing rights are absent.
6. Test selectors and drill-downs against real archive rows, browser reload, keyboard controls and mobile widths. Report unverified integrations independently.

## Feature comparison after implementation

The [six-year audit](ARCHIVE_COVERAGE.md) verified 13,362 matches from the local Cricsheet ZIP. Archive and Discover share a collection. Reimporting does not delete older data. The source has gaps. Discover shows historical aggregates, never official career or world records. A heading marked partial means there is working code with unverified or absent behavior.

|Reference capability|Krikbuzz delivery|Source|Evidence and limitations|
|---|---|---|---|
|Home and featured matches|Partial|Featured archive cards and demo|First featured card opened in Chrome and Edge. No editorial curation or live feed without access.|
|Live, recent and upcoming|Partial|Demo and authorized CricketData snapshots|Unavailable state verified. Provider flags drive phase labels. External response and future coverage pending.|
|International events|Verified locally|Cricsheet team type|Test selection opened in both browsers.|
|Leagues and domestic|Partial|Competition name and club metadata|Category inferred by event name. Some club competitions can be misclassified.|
|Women’s cricket|Verified locally|Source gender|Filter returned female fixtures in both browsers.|
|IPL tournament centre|Verified locally|Cricsheet event and season|74 matches on file, 70 league and four playoff fixtures. Ten team rows and selection checked.|
|Points and NRR|Partial|League-only results and [IPL 2026 conditions, clauses 16.10–16.12](https://documents.iplt20.com/bcci/documents/1774265031558_TATA_IPL_2026_Match_Playing_Conditions.pdf#page=32)|All-out allocation, no result, playoff exclusion and revised target tested. Calculated table, no official certification. Other tournament-specific point systems unavailable.|
|Match centre|Partial|Demo score or historic match record|Featured and player drill-down passed. No unauthorised live delivery feed.|
|Ball commentary|Partial|Recorded outcomes and model-selected demo labels|Archive timeline rendered. Live model and translated labels pending.|
|Batting and bowling|Partial|Recorded deliveries|Checks for byes, illegal balls, non-bowler wickets and penalties. No exhaustive scorebook comparison, maiden or fielding tables.|
|Toss, ground and officials|Partial|Recorded info fields|Rendered where present. No separate venue reference directory.|
|Squads and playing XI|Partial|Recorded participants|Eleven participants labeled XI. Substitutions may expand lists. No wider squad inferred.|
|Partnerships and wickets|Partial|Wicket and delivery records|Stand totals and dismissal list. Retirements and replacements need additional review.|
|Over summaries and comparisons|Partial|Recorded overs and innings|Browser detail checked. Meters and progression graph derive from runs and legal balls. No tracking data.|
|Delivery highlights|Partial|Scoring events, wickets and milestones|Highlight switch tested. No fabricated shot data.|
|Videos|Partial|Three original Cricsheet score animations and external ICC, IPL and BCCI links|Chrome and Edge decoded all clips. Publisher playback and permissions vary. No broadcast content hosted.|
|Schedules|External link|[ICC fixtures](https://www.icc-cricket.com/fixtures-results)|Public page checked. No independent full fixture feed.|
|Series|Partial|Event, season, gender and format|Series selection and results passed. Older missing event names fall back to format.|
|Team profiles|Partial|Imported matches and outcomes|IPL team click and percentage checked. No official team biographies.|
|Player profiles|Partial|Cricsheet person registry identifiers|Search and profile-to-match drill-down checked. Runs, wickets, averages, strike rates, high scores and sixes limited to filtered sample.|
|Official rankings|External link|[ICC rankings](https://www.icc-cricket.com/rankings)|Public destination checked. No licensed syndicated data.|
|Records|Partial|Player aggregates over selected matches|Records page and most wickets tested. One leader per category, no exhaustive tied records.|
|Archive and filters|Verified locally|Mongo, source JSON and IndexedDB|Search, event, player, gender, IPL and format paths exercised. Pagination, exact-name following and season combinations need broader testing.|
|News|Hourly searchable headlines in local development|BBC Sport cricket RSS and ICC link|Chrome and Edge, refresh timing and outage retention passed. Public use requires permission.|
|Statistical AI analysis|Awaiting credentials|Gemini SDK and verified demo facts|On-demand archive highlights use validated fact indexes. Live generation is unverified.|
|Notifications and favourites|Partial|Mongo profile, subscription and Web Push|Preference persistence tested. Following uses comma-separated exact team names. Edge subscription, delivery with app tab closed and unsubscribe passed. No physical phone verification.|
|Themes and mobile navigation|Partial|Original React components and CSS|375 and 1280 px widths, touch emulation and dashboard axe scans passed. No physical device or exhaustive theme audit.|
|Test and multi-day formats|Partial|Recorded innings, declarations, forfeits, follow-on order, draws, ties and computed aggregate leads|Four-innings, threshold and target tests. No automated multi-day match simulator, time-loss model or umpire decisions.|
|Limited overs|Partial|T20, ODI, T10 simulator options and archival formats|ODI chase and 60-ball tie tested. Imported formats include Test, MDM, ODM, ODI and T20. No T10 historical matches in this snapshot. Super overs displayed when supplied. No independent DLS calculator.|
|Fan chat, predictions, leaderboard, voice, offline and lock screen|Mixed|Local services and optional providers|See HACKATHON_COMPLIANCE.md for separate evidence and restrictions.|
|Shopping|External links|Official Swiggy, Instamart, Zomato and Blinkit sites|No embedded ordering authorization, merchant account access or checkout tests.|

## Release checks

Run npm run build, npm run test, npm run load and node tests/browser/browser.mjs after importing the archive. The in-memory catalogue refreshes within five minutes per API process. Reimport after updating older installations. The current design reads a compact projection of the entire imported year per backend, so memory and database access should be measured before expanding to career-length datasets.

