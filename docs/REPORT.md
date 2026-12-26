# Earlier engineering report

This file documents earlier builds only. See [current tests](TEST_REPORT.md), [current compliance](HACKATHON_COMPLIANCE.md) and [performance](PERFORMANCE_REPORT.md) for the latest evidence.

## Local measurements

- TypeScript and Vite production build passed. Vitest 5/5 groups passed, including Supertest against Mongo transactions and Redis, auth, simulation, predictions, chat limits, replay and grounded facts. Chat acceptance and AI highlight selection used injected test functions. No live model verification.
- Two API processes on localhost, 25 sockets each. Starting after seq 18, 50 clients each checked six consecutive sequence numbers. 300 receipts, ten timed disconnects and catch-ups, zero observed gaps or duplicates. Maximum live latency 28 ms measured from the server timestamp before insert to the client callback on the same machine, excluding the first receipt after each reconnect. Maximum interval 2,543 ms. Earlier run while Redis was unavailable used Mongo recovery and measured 333 ms and 2,560 ms. Neither is a WAN benchmark. No prolonged soak test. A subsequent native run measured 65 ms maximum latency and 2526 ms maximum interval.
- Chrome and Edge Playwright with emulated touch, dashboard width checks and axe scans passed at 375 and 1280 px with zero reported violations after fixing the mobile navigation. Archive replay and offline score reload passed. Other pages and assistive technologies need manual verification.
- npm audit reported zero known vulnerabilities. No penetration test. Docker Compose configuration parsed. Docker runtime verified on an isolated stack.

## Compliance

|Area|Status|Scope and gaps|
|---|---|---|
|M1|Implemented and verified|Core signup, login, fan restrictions, admin simulation. Profile and logout need browser tests.|
|M2|Implemented and verified|Seeded demo, extras, strike, two innings, score state and transactional delivery. Simplified outcomes, no free hits or full cricket rulebook. Restart and long-duration correctness need more testing.|
|M3|Implemented and verified|Local ordered fan-out and reconnect above. Slow clients and reconnect storms need stress tests.|
|M4|Implemented and verified|Basic lock, duplicate handling, points and leaderboard. No exhaustive concurrent submission tests.|
|M5|Implemented but awaiting credentials|Storage and limiter tested with injected moderation. Real chat cannot accept messages without a moderation provider.|
|M6|Implemented with platform limitations|Deterministic stats and durable jobs. Model chooses constrained lines and fact keys. Live Gemini, local fallback, multilingual output and quota exhaustion unverified. Batches up to eight jobs with sequence validation. Worker stops near 60% of the configured daily request budget to reserve capacity for interactive features.|
|M7|Implemented with platform limitations|Responsive panel navigation, accessible controls, replay, stats and themes. No separate routes for every page, full fixture catalogue or complete admin console.|
|G1|Implemented and verified|Two local nodes, shared Redis and Mongo, transaction-based simulator fencing. Compose and a Redis interruption tested locally.|
|G2|Implemented but awaiting credentials|Three unique fact selections tested with mocked output only.|
|Wicket push|Implemented but awaiting credentials|VAPID transport and subscription UI. No device delivery test or separate team filtering.|
|Offline|Implemented and verified|Dashboard shell and cached recent score tested. Archive caching is limited to previously fetched queries and records. Installability across devices unverified.|
|Voice|Implemented with platform limitations|Browser dictation, review and speech output. No microphone or device tests.|
|Archive and store|Implemented with platform limitations|Imported archive with search, derived stats and replay. Merchant links only. No embedded checkout or verified ordering APIs.|
|Real matches|Implemented but awaiting credentials|Snapshot adapter gated on authorization. No verified live feed.|
|Native companion, advanced highlights, public deployment|Not implemented|No native builds, automated turning-point analysis or verified public host.|

The stack uses a single npm package, native Mongo collections through Mongoose, React state, CSS and native meters to keep the local build small. Several requested UI libraries and the exact folder structure were omitted. The ws harness substitutes for k6. Low-data preference reduces initial recent history and visible feed to six balls. Replays remain complete. Regional selection applies to available commentary, with English fallback. Translation meaning is not independently verified. No claim of complete hackathon compliance.

## API and persistence

GET /api/health, GET /api/matches, POST /api/auth/signup (email, password, name), POST /api/auth/login (email, password). Use Authorization Bearer tokens for writes. Under /api/matches/demo use GET /balls?since=105, POST /predictions (innings, over, bucket), GET /leaderboard, GET or POST /chat (text), POST /ask (question) and admin POST /simulate. GET /recent bootstraps 48 deliveries. Only demo has a live room.

Each simulator transaction increments the state sequence if due, writes the embedded score, delivery and AI job, and settles picks. Predictions write the same state document to serialize eligibility. Only the next unstarted over is open. The unique key is match, cycle, innings, over and user. Any delivery opens the over. Incomplete final overs settle on actual runs, unplayed overs are void. Totals derive from settled rows across cycles. Ties use correct count then user ID. Users have unique normalized emails. Balls are unique by match and sequence. Chat is indexed by match/time. Archives use unique file IDs and date/series indexes.

A reconnect sends /ws?matchId=demo&since=lastSeq from IndexedDB. Each socket has a cursor and pending map. Redis signals raise the high-water mark. Mongo fills missing ranges in chunks, draining only consecutive deliveries and ignoring duplicates. A 300 ms poll covers missed publications. Socket buffers above 1 MiB trigger disconnect. The current release adds transactional publication records for non-ball events. The database remains authoritative.

The worker leases one job at a time, validates line indexes and summary keys and retries failures. Ask returns a deterministic current-innings fact selected by intent or a refusal, with source identifiers in X-Match-Source. The model cannot supply numeric answers. Intent misclassification remains possible. Moderation checks before persistence. JWT versions revoke sessions on logout. Protect the origin and .env, isolate Redis and Mongo, terminate TLS and configure trusted proxy handling before internet exposure. LocalStorage bearer tokens remain vulnerable to successful XSS.

## Capacity

At 34,560 balls/day and an assumed 2 KiB per snapshot, raw deliveries alone consume about 67.5 MiB/day plus indexes, jobs and replicas. Monitor disk and quotas. No automatic history deletion. At 100,000 fans, 2 KiB every 2.5 seconds implies roughly 82 MB/s or 655 Mb/s before transport, chat and replay. Socket memory, outbound bandwidth and reconnect bursts are immediate risks. Partition rooms across horizontally scaled gateways behind an upgrade-aware balancer, encode once per room, cache recent replay ranges, stagger retries and bound buffers. Separate chat, shared limits, durable outbox and AI workers. Batch AI work and provision storage before scaling. No 100,000-client test was attempted.


## Additional local deployment verification

The isolated Compose project krikbuzzcheck ran MongoDB 7, Redis 7, two API processes, a simulator and an AI worker on localhost ports 4200 and 4201. On this stack tests/browser/resilience.mjs created two test-only accounts, submitted separate predictions, stopped and started Redis and observed six consecutive deliveries. After restarting both API services and the simulator, the original sessions, language preference, both predictions and ordered replay from sequence 17 through 24 were verified. These test accounts are separate from the user-facing database. The next load run started after sequence 24 and checked 300 receipts with ten reconnects, maximum live latency 71 ms and maximum generation interval 2590 ms. This was a local Docker deployment only.

To reproduce use a disposable environment with external integrations disabled. Set COMPOSE_PROJECT_NAME=krikbuzzcheck, PRIMARY_PORT=4200, SECONDARY_PORT=4201, APP_ORIGIN=http://localhost:4200 and URLS=http://localhost:4200,http://localhost:4201. Build api, start the stack, wait for the first delivery, then run node tests/browser/resilience.mjs and npm run load. The resilience test interrupts the test stack. Never use it against a shared deployment.

Chrome and Edge checked both widths, historical replay, missing provider and read-only chat states and offline reload. No physical mobile testing or push receipt verification. Both hosting CLIs rejected the locally saved authentication. No public URL was provisioned. No paid resources were enabled. The Gemini test script requires explicit unbilled project confirmation. The API key alone does not enable generation. Never paste API secrets into chat.
