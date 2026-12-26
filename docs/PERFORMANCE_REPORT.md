# Performance report

Two distinct local runs used the extended load-tests/run.ts harness. Each connected 50 WebSockets across two servers. All connections observed 12 consecutive deliveries. Clients 0–9 disconnected after delivery 2 and clients 10–19 after delivery 8. Each waited 3.2 seconds before reopening with its last applied sequence. Every received ball had to match the next expected number and the demo ID.

|Measurement|Native processes|Docker Compose|
|---|---:|---:|
|Starting cursor|1982|85|
|Total receipts|600|600|
|First receipts after reconnect|20|20|
|Missing or duplicate deliveries observed|0|0|
|Median live latency|15 ms|21 ms|
|95th percentile|21 ms|131 ms|
|99th percentile|23 ms|134 ms|
|Maximum live latency|23 ms|139 ms|
|Maximum delivery interval|2,545 ms|2,575 ms|

The server stamps each ball before insertion. Clients subtract that timestamp on receipt. Latency percentiles exclude the first ball after each reconnect. Sequence checks include replay. These are same-host results, with no internet, proxy or mobile-network guarantee. The Docker run preceded the final archive detail and loading state changes. The native run used the final application build.

Run npm run load with both instances ready. URLS accepts comma-separated HTTP or HTTPS origins. The harness saves .local/receipts.json with per-client sequence, delay and replay flag. The included evidence files are snapshots from the runs above. Cross-host timing requires synchronized clocks.

During a separate Docker run Redis was stopped and restarted. The connected observer received six ordered deliveries. After restarting both API processes and simulator the test recovered sequences 58–64 and checked sessions, profile preferences and predictions. A concurrent reconnect storm, high chat throughput and prolonged slow-reader pressure still need testing.

[Native raw receipts](../evidence/native.csv) and [Docker raw receipts](../evidence/docker.csv).
