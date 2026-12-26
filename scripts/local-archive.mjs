import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
if (!["audit", "import"].includes(process.argv[2]))
  throw Error("Choose audit or import");
const action = process.argv[2];
process.argv[2] = resolve(process.argv[3] || ".local/all.zip");
Object.assign(process.env, {
  MONGO_URI: "mongodb://127.0.0.1:27191/krikbuzz?replicaSet=rs0",
  REDIS_URL: "",
  JWT_SECRET: randomBytes(48).toString("hex"),
});
if (action === "audit") await import("./audit-archive.mjs");
else await import("./import.ts");
