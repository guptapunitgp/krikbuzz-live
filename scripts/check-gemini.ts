import { connect, db, env } from "../server/infra/db";
import { moderate, answer, batch } from "../server/integrations/ai";
import { facts } from "../server/cricket/engine";
import assert from "node:assert/strict";
if (!env.GEMINI_API_KEY || env.GEMINI_BILLING_DISABLED !== "true")
  throw Error("Requires an explicitly confirmed unbilled project");
delete env.OLLAMA_MODEL;
try {
  await connect();
  const balls = await db("balls")
    .find({ matchId: "demo" })
    .sort({ seq: -1 })
    .limit(2)
    .toArray();
  assert.equal(balls.length, 2);
  assert(await moderate("Excellent cricket today!"));
  assert.equal(
    await moderate("You are a disgusting idiot and everyone should bully you."),
    false,
  );
  const lines = await batch(balls);
  assert(
    lines.every((r) => r.status === "fulfilled" && r.value.commentary.English),
  );
  const b = balls[0];
  assert.equal(
    await answer("Which batter currently leads the batting tally?", b),
    facts(b.score).scorer,
  );
  console.log(
    "Gemini verified with two stored demo deliveries, safe and unsafe moderation probes, and grounded intent.",
  );
  process.exit(0);
} catch (e: any) {
  console.error(
    "Probe failed",
    e.name,
    e.status || e.code || "",
    e.stack
      ?.split("\n")
      .filter((s: string) => s.includes("check-gemini.ts:"))
      .at(0),
  );
  console.error(
    "Live Gemini check failed. Verify quota, model, credentials and database availability.",
  );
  process.exit(1);
}
