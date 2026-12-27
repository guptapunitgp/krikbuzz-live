# Krikbuzz Live architecture

The hosted app separates two score sources. **Matches** displays dated CricketData snapshots. **Match centre** follows a simulated game with ID `demo`. Only the simulator generates delivery events, commentary jobs and next-over points.

## Deployment and data flow

```mermaid
flowchart TD
  V[Vercel • React PWA] -->|static assets| B[Browser]
  B <-->|HTTPS REST and WSS| A[Render • Express API and WebSocket hub]
  B <-->|offline scorecard| I[(IndexedDB)]
  B -->|Google sign-in| F[Firebase Auth]
  A -->|verify ID token| F
  A <-->|profiles, chat, picks and archive| M[(MongoDB Atlas replica set)]
  S[Demo simulator] -->|transaction with outbox| M
  M -->|outbox| A
  M -.->|optional multi-instance deployment| R[Redis Pub/Sub]
  R -.-> A
  C[CricketData] -->|delayed snapshots| A
  D[Cricsheet import] -->|compressed innings and searchable summaries| M
  N[GDELT] -->|article links| A
  A <-->|moderation and grounded selections| G[Gemini]
  A -->|Web Push| P[Browser push service]
  P --> W[Service worker]
```

The free Render deployment runs the API, simulator and workers in one process. Local Compose can run two API nodes with Redis. The deployed frontend pins the API origin at build time. The server checks the frontend origin on browser socket upgrades.

## Data model

| Collections | Identity and relationship | Consistency rule |
|---|---|---|
| `users` | Unique email, user ID, optional Firebase identity, preferences and session version | Logout advances the version. Passwords use bcrypt. |
| `state`, `balls` | One demo state and one delivery per match ID and sequence | A cycle resets play while sequence numbers continue. |
| `picks`, `calls`, `fixturePicks` | A user’s next-over, personal event and real-fixture predictions | Only next-over picks count towards the demo leaderboard. A real fixture requires a provider-confirmed winner for settlement. |
| `chat`, `moderation` | Match messages reference users. Approved uploads live with their message. | Moderation runs before publication. Socket notifications exclude binary files. |
| `jobs`, `outbox` | Commentary work references a sequence. Outbound events carry IDs. | A transaction writes the ball and pending work. Replays may be duplicated, so clients discard applied sequences. |
| `archive` | Cricsheet filename, search fields, player summaries, scores and full innings | List queries exclude compressed payloads. Detail requests inflate a single match. |
| `providers`, `news`, `usage` | Cached source snapshots and daily provider counters | Preserve timestamps and distinguish stale data from fresh results. |
| `push`, `settings` | Device subscriptions and encrypted installation identity | Subscription delivery depends on user permission and browser support. |

## Trade-offs and failure handling

- **Cost and freshness.** Cached provider requests conserve the free allowance. Scores may lag by 15 minutes or more. An idle Render instance can sleep, delaying simulation and scheduled work.
- **Recovery and latency.** MongoDB transactions add write latency. They keep scoring and prediction settlement consistent. A reconnect passes the last applied sequence to recover missing deliveries. Redis accelerates fan-out when configured.
- **Storage and analysis.** Compressed innings reduce database usage. Separate summaries make search faster but must retain revised chase targets for accurate rain-adjusted net run rates.
- **AI and reliability.** Common answers use stored facts. Model-selected evidence is validated. Missing moderation blocks unreviewed production posts. Free quota limits automatic commentary and media review.

## Contracts

| Method | Required path |
|---|---|
| GET | `/api/health` |
| POST | `/api/auth/signup` |
| POST | `/api/auth/login` |
| GET | `/api/matches` |
| GET | `/api/matches/:id/balls?since=105` |
| POST | `/api/matches/:id/predictions` |
| GET | `/api/matches/:id/leaderboard` |
| POST | `/api/matches/:id/chat` |
| POST | `/api/matches/:id/ask` |
| POST | `/api/matches/:id/simulate` |
| WebSocket | `/ws?matchId=<id>&since=<seq>` |

Use `demo` for the supported room, for example `/ws?matchId=demo&since=105`. Simulation requires administrator credentials. Additional routes are documented in the [API reference](docs/API_DOCUMENTATION.md).

The current AI implementation uses structured intent selection. Its existing function names include [`facts`](server/cricket/engine.ts), [`inningsAnswers` and `specificQuestion`](server/cricket/questions.ts), [`model`, `moderate`, `answer`, `describe`, `batch` and `selectReport`](server/integrations/ai.ts). These are code symbols. The supplied materials do not list a separate set of mandated tool names.

See [implementation notes](docs/ARCHITECTURE.md), [database details](docs/DATABASE_SCHEMA.md) and [recovery measurements](docs/PERFORMANCE_REPORT.md).
