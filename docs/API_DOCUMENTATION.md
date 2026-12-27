# REST and socket contracts

Use https://krikbuzz-live-api-8e96.onrender.com in production or http://localhost:4110 in development. JSON bodies are limited to 12 KiB. Protected calls use Authorization: Bearer TOKEN. Match paths below use M = /api/matches/demo. No other live delivery room is currently configured.

|Method and path|Access and request|Result|
|---|---|---|
|GET /api/health|Public|{"status":"ok"}|
|POST /api/auth/signup|Public email, password, name|token and user containing id, email, name, role|
|POST /api/auth/login|Public email and password|Same as signup|
|POST /api/auth/logout|Bearer|204, revokes existing sessions|
|GET /api/profile|Bearer|Public identity and saved preferences|
|PUT /api/profile|Bearer language, teams string and low boolean|Saved preferences|
|DELETE /api/profile|Bearer and current password|204, removes account and linked data|
|GET /api/matches|Public|Array including demo, simulated flag, sequence and state|
|GET M/balls?since=105|Public nonnegative integer|Object with balls array, every stored seq above cursor up to captured maximum in ascending order|
|GET M/recent|Public|Latest 48 in order or six with low=1|
|GET M/summaries|Public|Four latest ended innings including available highlights|
|POST M/predictions|Bearer innings, over, bucket, optional cycle|New prediction. Bucket is 0-5, 6-10 or 11+|
|GET M/predictions|Bearer|Latest 100 own predictions|
|GET M/leaderboard|Public|Ordered array with points, correct, total and accuracy|
|GET M/chat|Public|Latest 80 approved messages|
|POST M/chat|Bearer text, 1–280 characters|Approved chat item|
|POST M/ask|Bearer question, 1–240 characters|Object with answer. X-Match-Source identifies demo/cycle/innings/sequence|
|POST M/simulate|Admin|One additional persisted ball|
|GET /api/services, /api/provider|Public|AI and push configuration state, or delayed licensed scores and freshness|
|GET /api/archive?q=India&page=0|Public|Up to 15 source records without delivery payload|
|GET /api/archive/:file|Public|One historical record including available innings|
|POST /api/archive/:file/report|Bearer zero-based index|Three stored-fact selections if configured|
|GET /api/explore|Public group, view, value, season, format, q, teams and page|Facets, counts, standings, profile, records and up to 15 results|
|GET /api/vapid|Public|Public push key or null|
|POST and DELETE /api/push|Bearer browser subscription with mode and team, or endpoint for deletion|204|
|GET /api/admin|Admin|Operational counters and recent sanitized errors|
|POST /api/admin/import|Admin|202 for fixed server ZIP, 409 if missing or busy|
|DELETE /api/admin/chat/:id|Admin|204 and removal event|

Open /ws?matchId=demo&since=105 with ws or wss. The server streams JSON containing type=ball, matchId=demo, integer seq, time in milliseconds, cycle, innings, over, mark, participants and score snapshot. Non-ball messages include commentary, chat, chat-removed, leaderboard and provider refresh signals. Do not advance the ball cursor for those events. Application messages from clients are disallowed. Use REST for writes.

Typical status codes include 400 invalid input, 401 missing or invalid session, 403 insufficient role, 409 conflict, 422 rejected chat, 429 rate limit and 503 unavailable AI. Some errors use plain HTTP status text.
