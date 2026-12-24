# Grounded AI

The live engine writes one durable job per sequence. The worker leases up to eight jobs, assembles permitted lines and asks for one selection per sequence. It rejects duplicate or missing associations and invalid indexes. Commentary text is persisted once and broadcast with its sequence. The default live feed uses the underlying batter, bowler and result when no commentary is available.

Questions are restricted to current demo innings facts. Supported subjects include current score, top scorer, leading wicket taker, current and required rates, sixes, completed over, partnership, chase, balls remaining, strike rate and powerplay. The provider selects a key. The server returns the corresponding calculated value or refuses. Without a model a limited phrase matcher remains available. Intent interpretation can still be wrong. Language labels are structurally validated, not independently verified translations.

Innings-end summaries select three distinct approved fact keys. The historical report endpoint accepts a zero-based innings index and only renders three distinct stored-fact indexes, cached by file and index. Its statistical inputs include runs, wickets, peak over and recorded partnerships. Factual text stays available independently.

Chat text is untrusted. Local patterns reject some obvious abuse and instructions. Other messages require a valid affirmative model verdict. A rejected message never enters accepted chat. Outages fail closed.

At 34,560 deliveries/day even perfect eight-ball batches require 4,320 requests per day before retries, chat or questions. The default app limit is 15 attempts per UTC day, with background work paused near 60 percent when no local provider is configured. This cap is not a provider quota. Check [Google AI Studio limits](https://ai.google.dev/gemini-api/docs/rate-limits) for the active model and project. No project quota could be checked without authorized access. Monitor queue growth. Never enable billing to clear it.
