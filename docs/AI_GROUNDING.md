# Grounded AI

The local launcher reserves Gemini for interactive features. Questions, chat text and processed image previews can reach the configured provider. Preset stickers use a fixed allowlist. Photos and GIFs require approval before storage. Run node tests/browser/engagement.mjs against the local development server for a two-session smoke test. Setting TEST_FREE_GEMINI=1 also exercises moderation and uploads and consumes quota.

Personal predictions on demo deliveries, wickets, innings totals, sixes and the winner settle separately from the next-over leaderboard. The archive form comparison describes past results. Real winner picks require an authorized upcoming fixture and a structured winner for settlement.

The live engine writes one durable job per sequence. The worker leases up to eight jobs, assembles permitted lines and asks for one selection per sequence. It rejects duplicate or missing associations and invalid indexes. Commentary text is persisted once and broadcast with its sequence. The default live feed uses the underlying batter, bowler and result when no commentary is available.

Questions are restricted to current demo innings facts. Supported subjects include current score, top scorer, leading wicket taker, current and required rates, sixes, completed over, partnership, chase, balls remaining, strike rate and powerplay. Common questions use stored facts directly. For other questions the provider can select up to three fact keys. The server returns the corresponding calculated value or refuses. Without a model a limited phrase matcher remains available. Intent interpretation can still be wrong. Language labels are structurally validated, not independently verified translations.

Innings-end summaries select three distinct approved fact keys. The historical report endpoint accepts a zero-based innings index and only renders three distinct stored-fact indexes, cached by file and index. Its statistical inputs include runs, wickets, peak over and recorded partnerships. Factual text stays available independently.

Chat text is untrusted. Local patterns reject some obvious abuse and instructions. Other messages require a valid affirmative model verdict. A rejected message never enters accepted chat. Outages fail closed.

At 34,560 deliveries/day even perfect eight-ball batches require 4,320 requests per day before retries, chat or questions. The default app limit is 15 attempts per UTC day, with background work paused near 60 percent when no local provider is configured. This cap is not a provider quota. Check [Google AI Studio limits](https://ai.google.dev/gemini-api/docs/rate-limits) for the active model and project. No project quota could be checked without authorized access. Monitor queue growth. Never enable billing to clear it.
