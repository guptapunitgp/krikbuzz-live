# Persistent storage

MongoDB must run as a replica set. Mongoose manages the connection and sessions. Native collections and Zod handle data access and validation. Index creation lives in server/infra/db.ts.

|Collection|Stored data and indexes|
|---|---|
|users|Unique normalized email and unique ID, bcrypt hash, role, token version, preferences|
|state|Unique match key, sequence, next due time, revision and active innings|
|balls|Unique matchId and seq, complete embedded score, teams, players, cycle, illegal events, commentary and highlights. Additional score.done and seq index|
|picks|Unique matchId, cycle, innings, over and user. Settlement status and points, indexed by matchId/user/points. Leaderboard is derived|
|chat, moderation|Approved text with time and linked user, indexed by match/time. Moderation decisions contain timestamp and verdict|
|jobs|Unique delivery sequence for demo, due index, attempts and lease|
|outbox|Event ID, payload and due date indexed for claims|
|archive|Unique source file, event, teams, participant registry, innings, summaries, stats and search text. Date and series index|
|providers, usage|Unique provider key for cache, UTC date for daily attempt counters|
|push|Unique endpoint, browser encryption keys, account, team choice and mode|
|instances, incidents, imports|Heartbeats expire after 60 seconds, error categories after seven days, server import status and lease|
|limits|Mongo rolling-window fallback if Redis is intentionally unconfigured|

Only operational telemetry expires automatically in Mongo. Delivery history is never silently pruned. At 34,560 balls daily, a 2 KiB assumption gives 67.5 MiB/day for raw balls alone. Add indexes, history, jobs, delayed outbox events and backups. Provision disk alerts and expand or archive before saturation. When writes fail the simulator retries and the UI labels old data as delayed. Restore from a consistent replica backup, then verify sequence continuity before reopening writes.
