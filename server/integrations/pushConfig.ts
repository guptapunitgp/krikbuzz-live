import {
  randomBytes,
  createCipheriv,
  createDecipheriv,
  hkdfSync,
} from "node:crypto";
import { generateVAPIDKeys } from "web-push";
import { db, env, log } from "../infra/db";

// Keep a stable installation identity across free-host restarts. Explicit operator keys take priority.
export async function configurePush() {
  if (
    env.VAPID_PRIVATE ||
    env.VAPID_PUBLIC ||
    !env.RENDER ||
    !env.ORIGIN?.startsWith("https://") ||
    !env.JWT_SECRET
  )
    return;
  try {
    const key = Buffer.from(
      hkdfSync("sha256", env.JWT_SECRET, "krikbuzz", "webpush-storage-v1", 32),
    );
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    const body = Buffer.concat([
      cipher.update(JSON.stringify(generateVAPIDKeys())),
      cipher.final(),
    ]);
    const row = await db("settings").findOneAndUpdate(
      { _id: "vapid-v1" },
      {
        $setOnInsert: {
          iv: iv.toString("base64"),
          body: body.toString("base64"),
          tag: cipher.getAuthTag().toString("base64"),
        },
      },
      { upsert: true, returnDocument: "after" },
    );
    const decrypt = createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(row!.iv, "base64"),
    );
    decrypt.setAuthTag(Buffer.from(row!.tag, "base64"));
    const pair = JSON.parse(
      Buffer.concat([
        decrypt.update(row!.body, "base64"),
        decrypt.final(),
      ]).toString(),
    );
    env.VAPID_PUBLIC = pair.publicKey;
    env.VAPID_PRIVATE = pair.privateKey;
    env.VAPID_CONTACT ||= env.ORIGIN;
  } catch {
    log.warn("Web Push configuration unavailable");
  }
}
