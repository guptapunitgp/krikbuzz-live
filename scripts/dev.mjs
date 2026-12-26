import { startLocal, listening } from "./local.mjs";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

const port = 4110;
const origin = "http://localhost:" + port;
if (await listening(port)) {
  const status = await fetch(origin + "/api/health", {
    signal: AbortSignal.timeout(3000),
  })
    .then((r) => r.json())
    .catch(() => null);
  if (status?.app === "krikbuzz" && status.local) {
    console.log("Local Krikbuzz is already running at " + origin);
    process.exit(0);
  }
  console.error("Port 4110 is occupied. No services were changed.");
  process.exit(1);
}
const infra = await startLocal();
try {
  const key = ".local/dev-secret";
  if (!existsSync(key))
    writeFileSync(key, randomBytes(48).toString("hex"), {
      flag: "wx",
      mode: 0o600,
    });
  Object.assign(process.env, {
    KRIKBUZZ_LOCAL: "1",
    LOCAL_CHAT_RULES: "1",
    MONGO_URI: "mongodb://127.0.0.1:27191/krikbuzz?replicaSet=rs0",
    REDIS_URL: infra.redis ? "redis://127.0.0.1:16381" : "",
    PORT: String(port),
    ORIGIN: origin,
    ROLE: "all",
    JWT_SECRET: readFileSync(key, "utf8").trim(),
    ARCHIVE_ZIP: resolve(".local/all.zip"),
    LOCAL_INTERACTIVE_AI: "1",
    OLLAMA_MODEL: "",
    CRICKET_KEY: "",
    VAPID_PRIVATE: "",
  });
  const npm = process.env.npm_execpath;
  if (npm)
    execFileSync(process.execPath, [npm, "run", "build"], { stdio: "inherit" });
  else if (!existsSync("client/dist/index.html"))
    throw Error("Run npm run build first");
  const server = await import("../server/main.ts");
  server.onLocalStop(infra.stop);
} catch (error) {
  await infra.stop();
  console.error("Local startup failed", error.message);
  process.exit(1);
}
