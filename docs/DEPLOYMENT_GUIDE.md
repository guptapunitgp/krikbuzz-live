# Deployment guide

## Vercel frontend and Render backend

The [public frontend](https://krikbuzz-live-nine-beta.vercel.app) connects to the [Render backend](https://krikbuzz-live-api-8e96.onrender.com/api/health). Chrome verified HTTP 200, playback and channel links. This was a static CLI upload. Git pushes do not automatically replace it.

1. Grant the Render GitHub app access to the private repository and [open the Render blueprint](https://render.com/deploy?repo=https://github.com/guptapunitgp/krikbuzz-live). Verify a single free Docker service and no payment method. Stop if billing is required.
2. Enter MONGO_URI privately using a dedicated free MongoDB replica set with sufficient capacity. Permit the service outbound addresses. The blueprint generates JWT_SECRET and sets ORIGIN to the exact Vercel address. Keep optional service secrets on Render only. A new database needs a separate archive import. Check capacity first.
3. Verify /api/health and /api/matches on the actual Render HTTPS URL. Add the frontend hostname to Firebase authorized domains if enabling Google sign-in.
4. Link the repository root to the existing krikbuzz-live Vercel Hobby project. Set VITE_API_ORIGIN to the verified public Render HTTPS origin, without a path. Redeploy using vercel.json. Only this public address belongs in the frontend environment. For CLI uploads, build with npm run build:vercel and deploy client/dist as static files to the same project.
5. Validate sign-in and a WebSocket upgrade to /ws from the deployed frontend, delivery recovery and profile persistence after restart. For local split testing set TEST_SPLIT=1 and run node tests/browser/workflows.mjs. Ports 4200 and 4201 must be available.

 [Render free services](https://render.com/docs/free) can spin down after 15 minutes without inbound traffic. [Railway free hosting](https://docs.railway.com/pricing) is intended for apps that can sleep. The local Railway sign-in failed. No persistent zero-cost public database, Redis service and uninterrupted compute allocation were verified. Avoid paid plans and keep-alive workarounds.

## Production archive

Run `node --import tsx scripts/compact.ts prepare .local/all.zip` from the repo root to generate the local BSON package from trusted Cricsheet JSON. Review the count and storage estimate before writing. The script accepts a MongoDB SRV destination from MONGO_URI. With the intended database selected, use the same command with `upload` in place of `prepare .local/all.zip` to insert missing files. Existing records are preserved. The upload checks compressed payload hashes against the local package. Use `verify` to repeat the readback independently. Check available space across the whole cluster first. The script checks the selected database only. The Render catalogue can cache results for an hour.

On Render, when no explicit VAPID keys are provided, the app generates a pair and encrypts it in MongoDB using a key derived from JWT_SECRET. Preserve the secret across restarts. Plan key migration and device resubscription before rotating it. The public HTTPS frontend is the default push contact. Production uses GDELT article links when BBC syndication is disabled. Updates depend on the service being awake and the source responding.

## Windows development

Run npm ci once on a fresh checkout with Node 24, then npm run dev. Open http://localhost:4110. For configured mode use npm run build and npm start. The default configured port is 4100. Do not run duplicate servers on occupied ports. Set the two temporary admin variables privately, seed with node --import tsx server/main.ts --seed and remove the variables before normal operation. There is no default password.

## Docker Compose

Create .env from config/env.example if it does not exist. Set a random JWT_SECRET of at least 32 characters. Set ORIGIN to the browser origin. Keep unconfigured integrations disabled. Use a separate port pair if native servers are running.

```powershell
$env:PRIMARY_PORT = '4200'
$env:SECONDARY_PORT = '4201'
$env:APP_ORIGIN = 'http://localhost:4200'
docker compose config --quiet
docker compose build api
docker compose up -d
docker compose ps
Invoke-RestMethod http://localhost:4200/api/health
```

The shared image runs both gateways, a simulator and an AI process. Mongo uses a named volume and an internal replica address. Docker data is separate from native local data. To import a trusted archive into a running container use docker compose cp .local/all.zip api:/tmp/all.zip followed by docker compose exec api node --import tsx scripts/import.ts /tmp/all.zip. Set ARCHIVE_ZIP=/tmp/all.zip in the server environment before startup for dashboard imports. The file must exist on the specific API instance handling that request. Stop with docker compose stop. Avoid removing volumes.

## Self-hosting

Use an existing continuously powered machine and authorized network connection. Place an HTTPS reverse proxy with a valid certificate in front of both loopback API ports. Preserve Host, Upgrade and Connection headers for /ws. Keep idle timeouts above the heartbeat period. Configure the public HTTPS origin exactly and isolate database ports. Restrict admin access and monitor storage. Check the health endpoint, replay, WebSocket upgrades and PWA on the public origin before advertising it. No public verification was performed.
