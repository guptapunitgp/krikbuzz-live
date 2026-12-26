# Six-year archive verification

The local MongoDB import used the [Cricsheet JSON archive](https://cricsheet.org/downloads/) under [ODC Attribution](https://opendatacommons.org/licenses/by/1-0/). The window includes matches whose first recorded date falls from 26 December 2020 through 26 December 2026 UTC. The latest match in the local ZIP starts on 21 December 2026.

| Metric | Verified |
|---|---:|
| Matches | 13,362 |
| Innings | 28,955 |
| Recorded deliveries, including extras | 5,885,655 |
| Event groups by name, season, gender and format | 1,288 |
| Missing files in the database | 0 |
| Metadata or innings mismatches | 0 |

| Start year | Matches |
|---|---:|
| 2020, partial | 21 |
| 2021 | 1,640 |
| 2022 | 1,991 |
| 2023 | 2,009 |
| 2024 | 2,441 |
| 2025 | 2,546 |
| 2026, partial | 2,714 |

Source format counts are T20 9,520, ODI 1,151, Test 258, MDM 1,201, ODM 1,231 and IT20 1. The event groups include bilateral series and may combine competitions with the same identifiers. The audit covers the supplied ZIP. It cannot establish worldwide completeness, fill missing deliveries or certify derived statistics. No T10 records were present.

## Reproduction

1. Place a trusted Cricsheet all_json.zip at `.local/all.zip` and configure the local database.
2. Run `node --import tsx scripts/import.ts .local/all.zip`. The window rolls with the system date. Reimports update records by filename and retain older records.
3. Run `node scripts/audit-archive.mjs .local/all.zip` on the same UTC date. The audit independently scans the JSON files and compares metadata and complete innings against MongoDB. The Discover cache lasts up to five minutes.
4. Open Archive to choose a start year. Use Series for events and individual innings. IPL table opens the latest recorded season and allows season switching.

## Local regression checks

- Chrome and Edge passed scripts/sections.mjs, browser.mjs, layout.mjs and store.mjs. Coverage includes the earliest year, six historical panels, IPL seasons 2021–2026, Ashes innings switching, mobile layout, guest navigation, offline restoration, search and shopping links. Automated accessibility checks on the home page reported no violations at 375 and 1280 pixels.
- scripts/workflows.mjs ran on an isolated MongoDB replica and port 4200. Chrome passed account registration, stored-stat questions, prediction submission, leaderboard navigation, preferences, sign-in and deletion. Admin login, simulated scoring and the health, moderation, archive and incident panels passed. External providers were disabled. The admin import button was not exercised.
- All 12 Vitest tests passed. The two-instance local load test received 600 events across 50 clients, including 20 replays. Measured p95 was 23 ms, maximum 25 ms. This is a local measurement.
- Physical-device delivery, public hosting, live provider access, AI responses, native widgets and embedded commerce remain outside this verification. The admin console operates the demo. It does not create real tournaments or support the full editorial and role-management workflow depicted in the design boards.
