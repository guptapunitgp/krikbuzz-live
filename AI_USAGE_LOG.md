# AI Usage Log

## 1. Development assistance

The developer set product requirements, supplied design references, reported bugs and made decisions about hosting, provider access and spending. AI assistance included technical research, implementation, debugging, testing, documentation, deployment checks and Git operations.

## 2. Engineering responsibilities

The project covers React and PWA functionality, Express APIs, WebSockets, MongoDB persistence, authentication, match simulation, predictions, cricket data imports, offline recovery, fan chat, notifications and Gemini integration. The developer is responsible for reviewing changes and deciding what to release. This log does not assign percentages of authorship or certify individual review of every change.

## 3. AI features in Krikbuzz Live

| Workflow | Model role |
| --- | --- |
| Match questions | Identify supported intents and select answers from recorded innings facts. |
| Commentary and translation | Select descriptions and multilingual labels for recorded events. |
| Fan chat | Review text and uploaded media before publication. |
| Highlights and historical reports | Select relevant facts from match statistics supplied by the server. |

## 4. Usage monitoring

When Gemini is configured, the backend atomically increments a shared MongoDB `usage` counter for the UTC date before checking `AI_DAILY_LIMIT` (default 15). Attempts above the limit still increment the counter without sending a Gemini request. The count therefore cannot be used to calculate successful calls or costs.

The counter stores no individual prompts, user attribution, token totals or success and failure records. Optional Ollama calls have no separate entry in this Gemini counter. With Gemini alone, background commentary pauses at 60% of the daily limit, rounded up.

## 5. Reliability and grounding

The server supplies match facts and validates model selections. Unsupported questions receive a controlled response. Production chat requires moderation approval. Local development can use a labelled basic text filter when configured for fallback. Media still requires model review.

## 6. Transparency and responsibility

Development assistance and in-app model calls are separate. The daily counter measures only application activity. It cannot establish who wrote code or how much development work involved AI.
