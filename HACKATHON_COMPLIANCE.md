# Krikbuzz Live · hackathon verification

This is a local evidence report, not a score prediction. No verified public deployment. No paid service was enabled. Features without live verification remain partial or pending.

## Mandatory requirements

|Area|Status|Source and implementation|Verification and gaps|
|---|---|---|---|
|M1 Accounts and roles|Partial|Mongo users, bcrypt, bearer JWT, version revocation, seed script|Supertest signup, duplicate, login, bad password, invalid token, fan denial, admin simulation, logout and profile persistence. Seed CLI and full browser account flow need independent checks.|
|M2 Score model|Partial|Mongo state, atomic sequence, seeded demo and embedded innings|Engine tests cover extras, wickets, legal overs, rates, chase, ODI and ten-over tie. No full umpiring or Test simulator.|
|M2 Continuous worker|Verified locally|Mongo transaction and due timestamp|Two servers received consecutive deliveries. Prior container restart resumed the sequence. No hosted uptime evidence.|
|M3 Transport|Verified locally|Native ws, Redis, Mongo replay and browser IndexedDB|50 clients, 300 ordered receipts, ten reconnects. No WAN latency guarantee, prolonged slow-client or reconnect storm test.|
|M4 Predictions|Partial|Unique compound pick, transactional state revision, over lock, derived leaderboard|Supertest duplicate, invalid, late, settlement, all three awards in unit tests. Concurrent lock race and all final-over cases need dedicated stress tests.|
|M5 Chat|Partial|Mongo history, Redis rolling window and pre-write moderation|Tested fifth/sixth boundary with injected moderation, rejection and actual fail-closed 503. No accepted live AI-moderated chat verification.|
|M6 Commentary|Awaiting credentials|Gemini SDK or configured Ollama, leased Mongo jobs and sequence-specific choices|Injected batch output verifies reordered and missing items. No live generation. Labels have structural checks only. Template commentary remains available.|
|M6 Ask|Partial|Deterministic demo innings facts and optional model intent|Refusal and known fact paths tested. Regex fallback is limited and model intent remains unverified.|
|M6 Regional languages|Partial|Shared twelve-language list, translated label cache and English fallback|Selector available. Linguistic accuracy and speech recognition unverified.|
|M7 UX|Partial|React responsive panels, theme, accessible controls and status states|Chrome and Edge emulated touch, archive detail, discovery, mobile and desktop dashboard checks. Not every action or device tested.|

## Good-to-have and bonus

|Requirement|Status|Data/service|Evidence and limits|
|---|---|---|---|
|G1 Multiple servers|Verified locally|Two API processes with Mongo replica and Redis|Latest native ws run below. Earlier Docker outage test delivered six sequential balls through Redis interruption. Docker unavailable for this revision.|
|G2 Three highlights|Awaiting credentials|Selected keys from computed facts|Injected three-key check only. No real provider result.|
|Wicket push|Unverified|web-push, VAPID, subscription records, service worker|Private keys generated locally. Contact, supported-device consent and closed-app receipt pending. No native widget.|
|Offline PWA|Partial|Workbox shell and IndexedDB|Both browsers restored the score offline. Installation and physical-device history replay not verified.|
|Voice Ask|Unverified|Browser dictation and speech synthesis|No microphone or playback check. Typed questions remain available.|

## Contract and evidence

GET /api/health, POST /api/auth/signup and /login, GET /api/matches, GET /api/matches/demo/balls?since=N, POST /api/matches/demo/predictions, GET /api/matches/demo/leaderboard, POST /api/matches/demo/chat, /ask and /simulate under that same prefix remain exercised by server/match.test.ts. The native endpoint is /ws?matchId=demo&since=N. Only the demo runs these interactive contracts. New catalogue reads use GET /api/explore and GET /api/archive/:file.

The latest production build succeeded. npm run test passed 10 tests across two files. npm run load started after sequence 633 on two local nodes. All 50 clients received six consecutive deliveries, including ten replayed receipts. Maximum measured live latency was 29 ms and maximum interval was 2,591 ms. No missing or duplicate sequence numbers were observed. The measurement excludes each reconnect's first replay and uses a shared machine clock. npm audit found no known vulnerabilities during this revision. No security certification is implied.

Run node scripts/browser.mjs against the seeded local environment with external integrations disabled. The test expects unavailable provider and read-only moderation states. See README.md for local startup, REPORT.md for the earlier Docker run and CRICBUZZ_FEATURE_PARITY.md for browsing and data limits.
