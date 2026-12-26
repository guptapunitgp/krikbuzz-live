# Krikbuzz Live · hackathon verification

This is a local evidence report, not a score prediction. No verified public deployment. No paid service was enabled. Features without live verification remain partial or pending.

## Mandatory requirements

|Area|Status|Source and implementation|Verification and gaps|
|---|---|---|---|
|M1 Accounts and roles|Partial|Mongo users, bcrypt, bearer JWT, version revocation, seed script|Supertest signup, duplicate, login, bad password, invalid token, fan denial, admin simulation, logout and profile persistence. Mobile Chrome account flow including password-confirmed deletion passed. Seed CLI not independently checked.|
|M2 Score model|Partial|Mongo state, atomic sequence, seeded demo and embedded innings|Engine tests cover extras, wickets, legal overs, rates, chase, ODI and ten-over tie. No full umpiring or Test simulator.|
|M2 Continuous worker|Verified locally|Mongo transaction and due timestamp|Two servers received consecutive deliveries. Prior container restart resumed the sequence. No hosted uptime evidence.|
|M3 Transport|Verified locally|Native ws, Redis, Mongo replay and browser IndexedDB|50 clients, 600 ordered receipts, 20 reconnects. No WAN latency guarantee, prolonged slow-client or reconnect storm test.|
|M4 Predictions|Partial|Unique compound pick, transactional state revision, over lock, derived leaderboard|Supertest duplicate, invalid, late, settlement, all three awards in unit tests. Concurrent duplicate submission passed. First-ball race and no-ball chase settlement passed on the isolated replica. More game-state coverage remains.|
|M5 Chat|Partial|Mongo history, Redis rolling window and pre-write moderation|Tested fifth/sixth boundary with injected moderation, rejection and actual fail-closed 503. Two local sessions exchanged Gemini-reviewed text and media.|
|M6 Commentary|Partial|Gemini SDK or configured Ollama, leased Mongo jobs and sequence-specific choices|Injected batch output verifies reordered and missing items. A live Gemini batch probe passed. Continuous generation remains unverified. Labels have structural checks only. Template commentary remains available.|
|M6 Ask|Partial|Deterministic demo innings facts and optional model intent|Refusal and known fact paths tested. A live Gemini intent probe passed for a batting question. Broader phrasing needs evaluation.|
|M6 Regional languages|Partial|Shared twelve-language list, translated label cache and English fallback|Translated navigation and heading dictionaries are present. Hindi switching was tested. Linguistic accuracy and speech recognition unverified.|
|M7 UX|Partial|React responsive panels, theme, accessible controls and status states|Chrome and Edge emulated touch, archive detail, discovery, mobile and desktop dashboard checks. Six archive panels and six IPL seasons passed in both browsers. Isolated Chrome tests verified fan signup, prediction, preferences, admin scoring and dashboard navigation. Not every action or device tested.|

## Good-to-have and bonus

|Requirement|Status|Data/service|Evidence and limits|
|---|---|---|---|
|G1 Multiple servers|Verified locally|Two API processes with Mongo replica and Redis|Latest native ws run below. Earlier Docker outage test delivered six sequential balls through Redis interruption. Docker recovery and cross-node tests repeated with the new outbox.|
|G2 Three highlights|Awaiting credentials|Selected keys from computed facts|Injected three-key check only. No real provider result.|
|Wicket push|Implemented and verified in Edge|web-push, VAPID, subscription records, service worker|Subscribed through Alerts, verified delivery with the app tab closed, then removed the subscription. No production VAPID contact, physical device or native widget.|
|Offline PWA|Partial|Workbox shell and IndexedDB|Both browsers restored the score offline. Installation and physical-device history replay not verified.|
|Voice Ask|Unverified|Browser dictation and speech synthesis|No microphone or playback check. Typed questions remain available.|

## Contract and evidence

GET /api/health, POST /api/auth/signup and /login, GET /api/matches, GET /api/matches/demo/balls?since=N, POST /api/matches/demo/predictions, GET /api/matches/demo/leaderboard, POST /api/matches/demo/chat, /ask and /simulate under that same prefix remain exercised by server/tests/match.test.ts. The native endpoint is /ws?matchId=demo&since=N. Only the demo runs these interactive contracts. New catalogue reads use GET /api/explore and GET /api/archive/:file.

The production build passed. Twelve tests passed across two files. The two-server native run delivered 600 messages including 20 replays, with a maximum live latency of 23 ms and a 2,545 ms maximum interval. The corresponding Docker measurements were 139 ms and 2,575 ms. See [tests](TEST_REPORT.md) and [receipts](PERFORMANCE_REPORT.md).

## Classification key

Verified locally means implemented and verified only for the described scope. Partial means implemented with platform or coverage limitations. Awaiting credentials means implemented but awaiting credentials. Chrome push registration failed verification. Voice controls remain unverified. Native lock-screen apps, licensed news syndication and public deployment are not implemented. No score claimed.

