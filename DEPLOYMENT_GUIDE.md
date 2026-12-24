# Deployment guide

No public deployment or verified public URL exists. [Render free services](https://render.com/docs/free) can spin down after 15 minutes without inbound traffic. [Railway free hosting](https://docs.railway.com/pricing) is intended for apps that can sleep. The local Railway sign-in failed. No persistent zero-cost public database, Redis service and uninterrupted compute allocation were verified. Avoid paid plans and keep-alive workarounds.

## Windows development

Use Node 24 and PowerShell in the repository root. Run npm ci, then npm run build. In one terminal start node scripts/local.mjs. On this machine set MONGOMS_SYSTEM_BINARY to the cached Mongo binary if needed. The launcher creates .env only when absent. Keep the launcher running. In another terminal run npm run dev. For a second API node run the following in a separate terminal with shared REDIS_URL.

```powershell
$env:ROLE = 'api'
$env:PORT = '4101'
npm run dev
```

Open http://localhost:4100. Do not run duplicate servers on occupied ports. Set the two temporary admin variables privately, seed with node --import tsx server/main.ts --seed and remove the variables before normal operation. There is no default password.

## Docker Compose

Create .env from .env.example if it does not exist. Set a random JWT_SECRET of at least 32 characters. Set ORIGIN to the browser origin. Keep unconfigured integrations disabled. Use a separate port pair if native servers are running.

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
