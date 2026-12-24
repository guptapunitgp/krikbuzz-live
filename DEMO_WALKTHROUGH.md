# Evaluation walkthrough

1. Open the match centre at http://localhost:4100. Show the simulated label, innings number, over and recent balls. Watch the sequence continue without an active tab.
2. Create a fan account and predict the next over. Show its pending state, first-ball lock and settled score. Correct, adjacent and opposite buckets award 10, 3 and 0 virtual points. A partial final over uses actual runs.
3. Ask for the current score. Compare the response with X-Match-Source and the corresponding persisted ball. Try an unsupported request. Without an AI provider demonstrate read-only chat and the factual fallback explicitly.
4. Visit Discover, choose IPL and open a team. Use global player search, open a match and select an innings. Show recorded participants, innings analysis, the run-rate view and the highlights switch. These are archived matches.
5. Open the store, save a list and wait for the next delivery. Close the panel without placing an order. In browser offline mode reload the previously opened match centre, check its status, then reconnect.
6. In a seeded admin session open Profile and expand the dashboard. Show connected nodes, sequence and pending jobs. Run npm run load with the second API node listening. Only run destructive recovery scenarios in the disposable test project.

## How does a reconnecting fan get missed balls?

IndexedDB stores the last applied delivery with recent score snapshots. Reconnection sends that sequence with exponential backoff and jitter. The hub registers a peer, keeps a map of pending events and reads persisted missing ranges up to its current high-water mark. Only the next contiguous sequence advances the cursor. Redis advances the watermark quickly. Mongo polling every 300 ms repairs missed signals. Repeated events do not advance the cursor twice.

## How do you stop AI from inventing statistics?

The cricket engine computes authoritative facts. A model may select a permitted fact, commentary choice or three approved highlights. The server validates keys and sequence numbers and formats numeric answers itself. Unsupported questions are refused. Language or intent errors are still possible. Real provider verification remains pending.

## What breaks first at 100,000 fans?

At an assumed 2 KiB per event every 2.5 seconds, 100,000 sockets require about 82 MB/s or 655 Mb/s before TLS, chat, retransmission and replay. Measure socket memory and outbound capacity first. Partition gateways by match behind an upgrade-aware balancer. Encode once per room, keep shared hot snapshots, coalesce identical replay reads and stagger reconnections. Bound slow clients and chat fan-out. Keep storage, moderation and commentary workers independently provisioned. Mongo remains durable and Redis accelerates fan-out. This capacity is an estimate only.
