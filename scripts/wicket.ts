import { chromium } from "playwright";
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { connect, env, db, cache } from "../server/infra/db";
import { api } from "../server/transport/api";
import { notify } from "../server/integrations/push";
import { tick } from "../server/cricket/match";
import { hub } from "../server/transport/hub";
import { createServer } from "node:http";
import assert from "node:assert/strict";
const name = "push_test_" + crypto.randomUUID(),
  uri = new URL(env.MONGO_URI!);
assert.equal(uri.hostname, "127.0.0.1");
uri.pathname = "/" + name;
env.MONGO_URI = uri.href;
env.ORIGIN = "http://localhost:4372";
env.VAPID_CONTACT = "https://localhost:4372";
delete env.GEMINI_API_KEY;
delete env.CRICKET_KEY;
delete env.OLLAMA_MODEL;
assert(env.VAPID_PUBLIC && env.VAPID_PRIVATE);
await connect();
const server = createServer(api());
const room = await hub(server);
await new Promise<void>((done) => server.listen(4372, "127.0.0.1", done));
const context = await chromium.launchPersistentContext("", {
  channel: "msedge",
  headless: true,
});
try {
  await context.grantPermissions(["notifications"], { origin: env.ORIGIN });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  await tick(true);
  await page.goto(env.ORIGIN);
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await click("Sign in");
  await click("Create account");
  await page.getByLabel("Name", { exact: true }).fill("Push test");
  await page.getByLabel("Email", { exact: true }).fill(name + "@example.com");
  await page
    .getByLabel("Password", { exact: true })
    .fill(randomBytes(16).toString("hex"));
  await click("Sign up");
  await page.locator(".big").waitFor();
  await click("Alerts");
  await page.getByLabel("Notification mode").selectOption("Wickets only");
  const response = page.waitForResponse(
    (r) => r.url().endsWith("/api/push") && r.request().method() === "POST",
  );
  await click("Save for demo");
  const r = await response;
  assert.equal(r.status(), 204);
  assert.equal(await db("push").countDocuments({ mode: "Wickets only" }), 1);
  const blank = await context.newPage();
  await page.close();
  let ball = await tick(true);
  for (let i = 0; i < 150 && ball!.mark !== "W"; i++) ball = await tick(true);
  assert(ball && ball.mark === "W");
  console.log("Stored wicket", ball.seq);
  await notify(ball);
  await new Promise((resolve) => setTimeout(resolve, 4000));
  await blank.goto(env.ORIGIN);
  await blank.waitForFunction(
    async () =>
      (
        await (
          await navigator.serviceWorker.ready
        ).getNotifications({ tag: "demo" })
      ).some((n) => n.body.includes(" W ")),
    undefined,
    { timeout: 20000 },
  );
  console.log("Edge wicket received");
  await blank
    .getByRole("button", { name: "Alerts", exact: true })
    .first()
    .click();
  await blank.getByLabel("Notification mode").selectOption("Off");
  await blank.getByRole("button", { name: "Save for demo" }).click();
  await blank.getByText("Alerts updated").waitFor();
  assert.equal(await db("push").countDocuments(), 0);
  console.log("Unsubscribed");
} finally {
  await context.close();
  room.close();
  server.close();
  if (mongoose.connection.name === name)
    await mongoose.connection.dropDatabase();
  if (cache.isOpen) cache.destroy();
  await mongoose.disconnect();
}
