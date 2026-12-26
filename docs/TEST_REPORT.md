# Local test and verification report

## Automated checks

|Procedure|Observed result|Boundary|
|---|---|---|
|npm run build|Passed|TypeScript and production PWA build. Bundler warnings about library directives did not fail compilation.|
|npm run test|12 passed in 2 Vitest files|Real local replica and Redis. Tests isolate data, inject moderation and model answers for deterministic cases, and exercise actual fail-closed behavior.|
|node tests/browser/browser.mjs|Chrome and Edge passed|Touch emulation at 375 and 1280 px, dashboard axe scans returned no violations, global search, IPL standings, teams, player profile, analysis, rate breakdown, highlights, women, Test filter, series, records, provider outage and offline score reload.|
|node tests/browser/store.mjs|Chrome and Edge passed|Verified four merchant URLs, saved list, score advancing while shopping, Escape and return path. No merchant purchase or cart integration.|
|node tests/browser/fan.mjs|Passed in Chrome against disposable Docker service on 4200|Mobile emulation, signup, current score question, prediction, standings navigation, preferences, logout/login, Hindi heading, confirmed account deletion.|
|node tests/browser/resilience.mjs|Passed in isolated Compose project|Two accounts on different nodes, Redis interruption and API plus simulator restarts. See performance report.|
|npm run load|Passed on two native and two Docker nodes|50 simultaneous sockets, 12 deliveries, 20 replays and no observed gap or duplicate per run.|
|node --import tsx scripts/wicket.ts|Passed in Edge|Temporary browser subscription via UI, real Web Push of a persisted simulated wicket at seq 3, match tab closed, notification found after reopening, unsubscribed and checked database removal. Browser process remained running.|
|node scripts/push-probe.mjs|Mixed|Initial private profiles failed with AbortError. A temporary persistent Edge profile registered and received an alert. Chrome registration timed out.|
|npm audit|Zero reported vulnerabilities|Current dependency graph only.|

## Reproduction and exclusions

Start the replica and Redis per README.md. Use separate local test credentials, no external AI or score provider for deterministic tests, and both API processes. The live probe scripts require their own configured services. The wicket test uses the loopback Mongo host only, a random test database, a temporary Edge context, generated VAPID keys and a localhost test subject. Apple requires an appropriate non-local contact. No production contact was configured.

For Docker recovery and fan tests use only the disposable krikbuzzcheck Compose project with PRIMARY_PORT=4200, SECONDARY_PORT=4201, APP_ORIGIN=http://localhost:4200 and URLS=http://localhost:4200,http://localhost:4201. The recovery test interrupts those services. Keep the production database separate.

The integration suite verifies signup, duplicate email, role enforcement, malformed JWTs, profile retention, deletion, concurrent prediction attempts, settlement, chat limits and rejection, durable outbox contents through a Redis subscriber and increasing sequences after reconnect. Engine tests include legal-ball counting, free hits, limited-overs ties, recorded multi-innings calculations, interrupted-match rates and archive statistics. AI tests validate sequence association and approved fact choices with injected outputs.

## Follow-up checks

- The live Gemini probe covered text moderation, a commentary batch and a batting question. Two local Chrome sessions exchanged emoji, stickers and moderated media. Media persisted after reload.
- Chrome and Edge displayed 25 BBC Sport headlines and passed search and layout checks. A server test simulated an hourly refresh failure and verified that stored headlines survived.
- The 12 server tests passed after adding duplicate and stale pick checks, settlement verification and news outage coverage.

Unverified areas include continuous AI generation, Ollama output, licensed cricket snapshots, dedicated slow-client saturation, simultaneous pick and first-ball stress, public networking, real phones, microphone, installation and external checkout. A desktop browser notification does not prove a phone lock screen will display it.
