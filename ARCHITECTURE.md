# System design

Krikbuzz Live serves static Vite output and a same-origin Express API from each API node. The React client persists snapshots in IndexedDB. A native WebSocket supplies demo events. Public viewing does not require a session. Only the synthetic match uses ID demo.

## Components

|Path|Responsibility|
|---|---|
|client/src/main.tsx, live.ts, languages.ts|Responsive views, session, theme, navigation dictionary, REST and socket recovery|
|client/src/Explore.tsx, Store.tsx, Operations.tsx|Archive, commerce handoff, restricted operator tools|
|client/public and vite.config.ts|Install metadata, cached shell and push handler|
|server/auth.ts, api.ts|Authentication, permission checks and API handlers|
|server/engine.ts, match.ts|Seeded events, cricket state, prediction locks, settlement and standings|
|server/db.ts, hub.ts, main.ts|Mongo connection, shared limits, outbox, sockets, worker loops|
|server/ai.ts, push.ts|Moderation, intent selection, commentary, Web Push|
|server/archive.ts, explore.ts, operations.ts|Source ingestion, snapshot adapter, aggregate filters, telemetry and import supervision|
|packages/shared|Shared schemas, scoring, archive analysis and competition rules|
|scripts, load-tests, server/*.test.ts|Setup, probes, isolated recovery scenarios, benchmarks and automated tests|

## Commit and delivery

A worker atomically claims a due demo state, advances the sequence, applies one delivery, writes ball and job, updates affected predictions and enqueues events within one replica-set transaction. The due timestamp prevents two ordinary ticks from winning the same slot. Admin ticks explicitly bypass timing. Normal generation targets 2.5 seconds with 80 ms polling. A completed innings transitions on the next tick. A second-innings result advances the cycle without resetting sequence.

Outbox consumers claim due records for ten seconds, publish on a database-specific Redis channel, then delete published records. A crash may cause duplicate sends. Each hub remembers 4,096 event IDs and also enforces per-socket sequence ordering. Redis publication does not guarantee subscriber receipt. Mongo polling repairs missed balls, while state reads reconcile chat and standings. Push delivery is best effort.

Prediction and delivery writers contend on the same state document. Only the next unopened over qualifies. An illegal first ball still opens it. A terminal partial over uses actual runs, with any never-started selection voided. Settlement only touches null points. Standings aggregate across cycles, sorted by points, exact hits and user ID.

See [walkthrough](DEMO_WALKTHROUGH.md) for recovery and scaling, [schema](DATABASE_SCHEMA.md) and [contracts](API_DOCUMENTATION.md).
