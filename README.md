# Krikbuzz Live

[Open Krikbuzz Live](https://krikbuzz-live-nine-beta.vercel.app) · [Backend health](https://krikbuzz-live-api-8e96.onrender.com/api/health) · [Architecture and contracts](ARCHITECTURE.md)

## Reviewer quick start

Open the live link in a private window. No login is needed to view scores. Select **Matches** for real provider snapshots or **Match centre** for the simulated game. The free backend can take time to wake up.

| Feature | Verification and limits |
|---|---|
| Public access | Fresh Chrome incognito session returned HTTP 200, opened the guest match centre and displayed 25 provider cards. Counts change with coverage. |
| Real scores | CricketData snapshots refresh at most every 15 minutes while the service is running. The simulator supplies the continuous ball stream. |
| Accounts | Email signup, session recovery and deletion passed. The owner confirmed Google sign-in. Firebase domain and Google redirect verified separately. |
| Predictions, Ask and chat | Private demo picks and stored-score answers passed on the public API. Two-account media chat passed locally. AI review depends on quota. |
| Archive, IPL and news | Public browser checks covered the six-year archive, IPL tables and GDELT-indexed links. Historical coverage depends on source files. |
| Offline and alerts | Cached score reload and Chrome push with the app tab closed passed. Physical lock-screen behavior remains unverified. |
| Store and recaps | Archive videos play. Orders continue on official merchant sites. |

## Test logins

- **Guest** — open the app without credentials.
- **Local fan** — after starting the development server, run `node scripts/test-login.mjs` in a second terminal. It creates a new local account and prints its email and one-time-generated password. Sign in at [localhost:4110](http://localhost:4110). Run it again for a second fan. Delete test accounts from Profile.
- **Hosted fan** — use Sign up with your own email or Continue with Google. Local accounts are stored separately.
- **Administrator** — use the isolated [workflow test](tests/browser/workflows.mjs) or the private seed procedure below. No shared privileged credentials are published.

## Submission checks

GitHub recorded repository creation on **26 December 2026 at 21:49:18 UTC**. The earliest local commit predates the GitHub repository. Compare the GitHub timestamp with the organizer’s official brief unlock time before claiming eligibility. The supplied brief identifies REST and WebSocket contracts. See the [exact paths and existing function names](ARCHITECTURE.md#contracts).

Gitleaks scanned the reachable Git history with redaction enabled. No leaks were detected. Recheck before publishing new commits with `gitleaks git . --log-opts="--all" --redact=100`. Never commit a populated .env file.

## Problem statement

A cricket fan on a train loses signal during a chase. Two overs later, the score has changed, a new batter is on strike and the required run rate has climbed. The fan wants to know **what changed, why it matters and whether there is still time to make a prediction**. Finding those answers can mean scrolling through commentary, checking a scorecard and piecing together messages from friends.

Krikbuzz Live brings the score, delivery history, match questions and fan participation into one match centre. Our goal is to help someone who missed part of a match catch up quickly and confidently, even on an unreliable mobile connection.

## How we addressed it

1. **Keep the match readable offline.** Save the last available scorecard on the device so the fan can reopen it during a connection drop.
2. **Recover the missing play.** When the connection returns, request deliveries after the last one the device applied. Replay them in order so a wicket or boundary is counted once.
3. **Explain the chase.** Show the scorecard, recent overs and required rate together. Ask the Match answers supported questions using recorded innings facts.
4. **Let fans rejoin fairly.** Check predictions against the server’s match state, settle them from recorded outcomes and keep moderated chat alongside the action.

**What works today.** In two local tests, 50 clients received all 12 expected deliveries each, including 20 clients that reconnected. The live experience uses a simulation called `demo`. The historical archive uses [Cricsheet](https://cricsheet.org/downloads/) under [ODC Attribution](https://opendatacommons.org/licenses/by/1-0/). The [Vercel app](https://krikbuzz-live-nine-beta.vercel.app) connects to the [Render API](https://krikbuzz-live-api-8e96.onrender.com/api/health). The public archive contains 13,357 matches. See the [deployment audit](docs/DEPLOYMENT_AUDIT.md). Authorized real-time coverage and the time fans need to catch up remain unverified.

## Where we go next

Our first priority is to measure how quickly fans can correctly explain a missed passage of play. We will compare the current experience with a short **“Since you left”** recap, then test it on real phones, weak connections and regional-language questions. Public release also depends on a permitted live feed and hosting that fits the ₹0 budget.

[Read the step-by-step solution and improvement plan](docs/PROJECT_RETROSPECTIVE.md) · [Feature comparison](docs/KRIKBUZZ_FEATURE_PARITY.md) · [Hackathon checks](docs/HACKATHON_COMPLIANCE.md)

## Explore the archive

Open Discover for IPL tables, historical results, series, teams, players and filtered records. Save comma-separated full team names in Profile to personalize the featured feed.

## Release documents

- [AI Usage Log](AI_USAGE_LOG.md)
- [Architecture](ARCHITECTURE.md), [API](docs/API_DOCUMENTATION.md) and [database](docs/DATABASE_SCHEMA.md)
- [Deployment](docs/DEPLOYMENT_GUIDE.md), [security and privacy](docs/SECURITY.md) and [known limits](docs/KNOWN_LIMITATIONS.md)
- [External integrations](docs/EXTERNAL_INTEGRATIONS.md) and [AI grounding](docs/AI_GROUNDING.md)
- [Tests](docs/TEST_REPORT.md), [performance](docs/PERFORMANCE_REPORT.md) and [walkthrough](docs/DEMO_WALKTHROUGH.md)

Global search covers archive matches, players, teams and series. Navigation labels and page headings support 12 language choices. Archive statistics include scored overs, run rates and partnerships. Profile provides password-confirmed deletion. Administrators can review service heartbeats, recent errors, moderation and jobs. ARCHIVE_ZIP optionally selects a trusted server-side Cricsheet ZIP for an administrator-triggered refresh.

## Start

Install Node.js 24, npm and Git. In a terminal run

```sh
git clone https://github.com/guptapunitgp/krikbuzz-live.git
cd krikbuzz-live
npm ci
npm run dev
```

The first run can download a MongoDB binary. No external key is required for the simulator. For configured mode, copy [`.env.example`](.env.example) to `.env` only if it does not already exist. In PowerShell use `if (!(Test-Path .env)) { Copy-Item .env.example .env }`. Replace blank secrets privately. The default local launcher creates its own settings on first run.

For verification, run `npm run build` and `npm test`. See the [test report](docs/TEST_REPORT.md) for browser and recovery checks.

Open [the local app](http://localhost:4110) after the build. Keep this terminal running. Repeating the command detects the existing instance. Use Ctrl+C in the original terminal to stop it. After UI edits run `npm run build` and refresh. Restart after backend edits.

Development uses the local MongoDB replica on 27191, the database in .local/mongo, a separate session key and optional Redis on 16381. It disables external cricket and push calls. With the unbilled Gemini configuration below, interactive questions, form analysis and chat moderation can contact Google. Local development skips automatic commentary generation to conserve quota. When the quota runs out, local text chat uses a labelled basic filter. Media always requires AI review. Data and sessions stay separate from a configured remote database. Never remove the database lock while MongoDB is running. The local launcher detects the cached Windows MongoDB 7.0.24 binary or uses MONGOMS_SYSTEM_BINARY.

## Project layout

| Directory | Contents |
| --- | --- |
| client/src | React UI, components, services, translations and styles |
| client/public | Static assets, push worker and recap files |
| server | Entrypoint, transport, auth, cricket, infra, integrations and tests |
| packages/shared | Shared types, formatting and cricket calculations |
| scripts | Development, data and maintenance commands |
| tests/browser and load-tests | Browser workflows and WebSocket tests |
| docs | API, architecture, deployment and verification reports |
| config | Safe example environment settings |

## Configured deployment

Use `npm run build` followed by `npm start` to use the connection settings in .env. This mode may target a separate database. For Docker create .env from config/env.example with a random JWT_SECRET of at least 32 characters and ORIGIN=http://localhost:4100. Run `docker compose build api` then `docker compose up -d`. Compose supplies MONGO_URI and REDIS_URL, two API nodes, simulator, AI worker and internal data services. Ports bind to loopback. The two-node stack passed a local Docker runtime test. Use separate ports or stop local services before Compose. No automatic public deployment. [Render free service sleep](https://render.com/docs/free) precludes guaranteeing a continuous demo. A persistent self-hosted computer with existing connectivity, TLS reverse proxy, WebSocket upgrade support and matching HTTPS ORIGIN is an option. No verified free always-on backend.

## Accounts and demo

Watch without login. Use Sign in → Sign up with a unique email and 8+ character password. For a new administrator set ADMIN_EMAIL and ADMIN_PASSWORD privately, run `node --import tsx server/main.ts --seed` once and remove the seed variables. No shared credentials. Public registration ignores roles.

Show the simulated score and six recent balls. Submit next-over runs, then check history and leaderboard once the over closes. Ask “Who is the top scorer?” in the current innings. Disconnect the browser, reload offline, then reconnect. Search Archive for Indian Premier League, open a match, expand its scorecard and play the timeline. Store links open original merchants in separate tabs. No orders, fees, prices or payments are handled here.

## Configuration

- JWT_SECRET, MONGO_URI (replica), ORIGIN and optional REDIS_URL. PORT defaults to 4100. ROLE is all, api, sim or ai. FORMAT=ODI switches new matches to 50 overs and FORMAT=T10 selects 10 overs. The default is T20.
- GEMINI_API_KEY, GEMINI_BILLING_DISABLED=true and GEMINI_MODEL for an eligible unbilled [Google model](https://ai.google.dev/gemini-api/docs/pricing). Set the flag only after independently verifying billing is disabled. It is an operator attestation, not a billing API. Run `npx tsx scripts/check-gemini.ts` for live moderation, commentary and intent probes on an unbilled project with stored demo deliveries. AI_DAILY_LIMIT defaults to 15 attempted calls, shared across features. Never enable billing. OLLAMA_MODEL optionally points to an installed model on localhost:11434. No model is bundled. Restart after configuration. In production with no provider, moderation fails closed, commentary is a score template and Ask uses limited English patterns. Queue growth at demo speed exceeds that default quota.
- On first setup use `node scripts/vapid.mjs` to generate keys in .env without printing them. Set VAPID_PUBLIC, VAPID_PRIVATE and VAPID_CONTACT (mailto address). Sign in on HTTPS or localhost and opt in under Alerts. Off unsubscribes. Wickets, boundaries, match starts, milestones, end of over, favourite teams, result, periodic and combined modes use a replaceable notification. Delivery and lock-screen visibility depend on device policy. [Apple Web Push](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers) requires a supported environment. No native Live Activities or Android foreground service.
- CRICKET_KEY and CRICKET_AUTHORIZED=true only after independently securing redistribution rights. [CricketData pricing](https://cricketdata.org/pricing/) advertises 100 free hits/day. The adapter requests at most one snapshot every 15 minutes in normal operation. Entitlements, ball-by-ball access and coverage are unverified. No external scores are supplied by default.
- Download all_json.zip from Cricsheet into .local and run `npm run archive:import`. The six-year refresh indexed 13,362 matches. Run `npm run archive:audit` to compare stored records with the source. See [coverage and verification](docs/ARCHIVE_COVERAGE.md). Reimport to populate Discover and updated scorecards. Data and downloaded binaries are excluded from Git. Use trusted files only. Back up Mongo separately.

## Files and verification

Run `git ls-files` for the complete tracked tree. client/src contains the React interface, styles and reconnect hook. client/public contains the icon and notification handler. packages/shared holds types and validation. server contains api, auth, db, engine, match, hub, ai, push, archive, main and match.test. scripts handles local startup, import and browser checks. load-tests/run.ts is the native ws load harness. Dockerfile and docker-compose.yml define deployment.

Run `npm run test` against the loopback replica with an unbilled test configuration. Tests create and drop a unique temporary database. Run `npm run load` with both servers running, then `node tests/browser/browser.mjs` with Chrome and Edge installed and archive populated. Run `npm audit` and `docker compose config --quiet`. See [engineering and evaluation report](docs/REPORT.md).



## Google sign-in through Firebase Authentication

Use an unbilled Spark project. In the [Firebase console](https://console.firebase.google.com/) register a Web app, enable Google under Authentication → Sign-in method and authorize 127.0.0.1 for local development, localhost plus each deployed frontend hostname under Authentication → Settings → Authorized domains. Follow the [Google sign-in setup](https://firebase.google.com/docs/auth/web/google-signin).

Copy the web config values projectId, appId and apiKey into FIREBASE_PROJECT_ID, FIREBASE_APP_ID and FIREBASE_API_KEY in the server .env. These are browser configuration values. Never supply a private key, OAuth client secret or Admin SDK JSON here. Use the default project.firebaseapp.com auth domain. Restart each Node API instance. Without configuration only email sign-in appears.

Open Profile → Continue with Google. The popup uses memory-only Firebase persistence. The server checks Firebase ID tokens using the [Admin SDK](https://firebase.google.com/docs/auth/admin/verify-id-tokens), verified email, Google provider, recent authentication and single-use exchange. A Firebase project and UID identify each fan. Existing email accounts stay separate and cannot be claimed by matching email. Signing out invalidates Krikbuzz sessions. Deletion requires confirming the same Google identity and removes the app data before requesting Firebase identity removal. Use a dedicated Firebase project because identity deletion affects other apps sharing that project.

The local test suite injects verified claims only in tests. Firefox checked the configured button and email workflow. A real popup, session restoration, logout and Google account removal must still be verified with a dedicated test user in the configured project.

## AI Usage Log

### 1. Development assistance

The developer set product requirements, supplied design references, reported bugs and made decisions about hosting, provider access and spending. AI assistance included technical research, implementation, debugging, testing, documentation, deployment checks and Git operations.

### 2. Engineering responsibilities

The project covers React and PWA functionality, Express APIs, WebSockets, MongoDB persistence, authentication, match simulation, predictions, cricket data imports, offline recovery, fan chat, notifications and Gemini integration. The developer is responsible for reviewing changes and deciding what to release. This log does not assign percentages of authorship or certify individual review of every change.

### 3. AI features in Krikbuzz Live

| Workflow | Model role |
| --- | --- |
| Match questions | Identify supported intents and select answers from recorded innings facts. |
| Commentary and translation | Select descriptions and multilingual labels for recorded events. |
| Fan chat | Review text and uploaded media before publication. |
| Highlights and historical reports | Select relevant facts from match statistics supplied by the server. |

### 4. Usage monitoring

When Gemini is configured, the backend atomically increments a shared MongoDB `usage` counter for the UTC date before checking `AI_DAILY_LIMIT` (default 15). Attempts above the limit still increment the counter without sending a Gemini request. The count therefore cannot be used to calculate successful calls or costs.

The counter stores no individual prompts, user attribution, token totals or success and failure records. Optional Ollama calls have no separate entry in this Gemini counter. With Gemini alone, background commentary pauses at 60% of the daily limit, rounded up.

### 5. Reliability and grounding

The server supplies match facts and validates model selections. Unsupported questions receive a controlled response. Production chat requires moderation approval. Local development can use a labelled basic text filter when configured for fallback. Media still requires model review.

### 6. Transparency and responsibility

Development assistance and in-app model calls are separate. The daily counter measures only application activity. It cannot establish who wrote code or how much development work involved AI.

## License

Krikbuzz Live’s original code and documentation are licensed under the [MIT License](LICENSE). Copyright © 2026 Punit Gupta.

Third-party software, media and data retain their respective licenses. [Cricsheet](https://cricsheet.org/downloads/) data is provided under the [ODC Attribution License](https://opendatacommons.org/licenses/by/1-0/).
