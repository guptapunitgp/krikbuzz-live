# Security and privacy

Keep .env private and excluded from Git and Docker build context. Use different random JWT secrets for each deployment. Do not paste tokens in chat or expose private VAPID keys. Revoke previously disclosed credentials before use. Never enable paid billing.

Passwords use bcrypt cost 12 with input length checks. Email addresses are normalized. Public signup assigns fan. Token verification uses HS256, an expiry and a database version check. Logout increments the version. Admin routes check the current database role. Account deletion requires the current password and explicit UI confirmation. Linked messages, picks, subscriptions and the user are removed in one transaction. Older messages without an ownership ID, backups, historical sporting records and previously delivered notifications can remain.

Chat is public. Moderation may send message text to the configured AI service. Questions may also be sent for intent selection. Do not enter sensitive details. Deletion does not recall content sent to outside providers. Shopping notes are device-local. Merchant links open external sites and payment information stays with those services. IndexedDB retains recent scores and visited historical records. Clear browser site data on shared devices.

Helmet, configured CORS, origin checks, bounded bodies, text rendering and validation reduce exposure. Redis windows limit login attempts and chat. A Redis outage with REDIS_URL configured blocks new rate-limited operations while score replay uses Mongo. Logs use sanitized categories. Admin imports are restricted to a server-configured file. Only supply trusted Cricsheet archives. Keep MongoDB and Redis private.

Before public service, terminate TLS, set the correct ORIGIN, configure trusted proxy addressing for per-IP limits, isolate admin credentials, plan backups and audit retention, and review browser bearer-token storage. LocalStorage tokens remain accessible to script running in the origin. A clean dependency audit is not a penetration test.
