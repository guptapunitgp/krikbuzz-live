import { chromium } from "playwright";
import { sendNotification } from "web-push";
import assert from "node:assert/strict";
process.loadEnvFile();
const env = process.env;
assert(env.VAPID_PUBLIC && env.VAPID_PRIVATE);
const origin = "http://localhost:4100";
for (const channel of env.TEST_EDGE ? ["msedge"] : ["chrome", "msedge"]) {
  const browser = await chromium.launchPersistentContext("", {
    channel,
    headless: true,
  });
  try {
    const ctx = browser;
    await ctx.grantPermissions(["notifications"], { origin });
    const page = await ctx.newPage();
    await page.goto(origin);
    const response = await page.evaluate(async (key) => {
      const reg = await navigator.serviceWorker.ready;
      try {
        const sub = await Promise.race([
          reg.pushManager.subscribe({
            applicationServerKey: Uint8Array.from(
              atob(key.replaceAll("-", "+").replaceAll("_", "/")),
              (ch) => ch.charCodeAt(0),
            ),
            userVisibleOnly: true,
          }),
          new Promise((_, reject) =>
            setTimeout(
              () => reject(new DOMException("Timeout", "TimeoutError")),
              12000,
            ),
          ),
        ]);
        return { subscription: sub.toJSON() };
      } catch (e) {
        return { error: e.name + " " + e.message };
      }
    }, env.VAPID_PUBLIC);
    if (!response.subscription) {
      console.log(channel, "registration failed", response.error);
      process.exitCode = 1;
      continue;
    }
    console.log(channel, "registered temporary browser");
    if (!env.VAPID_CONTACT) {
      console.log("Delivery skipped, no VAPID contact");
      continue;
    }
    const ball = (
      await (await fetch(origin + "/api/matches/demo/recent")).json()
    ).at(-1);
    const second = await ctx.newPage();
    await page.close();
    await sendNotification(
      response.subscription,
      JSON.stringify({
        title: "Krikbuzz · demo test",
        body:
          ball.score.team + " " + ball.score.runs + "/" + ball.score.wickets,
      }),
      {
        TTL: 30,
        vapidDetails: {
          subject: env.VAPID_CONTACT,
          publicKey: env.VAPID_PUBLIC,
          privateKey: env.VAPID_PRIVATE,
        },
      },
    );
    await new Promise((resolve) => setTimeout(resolve, 4000));
    await second.goto(origin);
    await second.waitForFunction(
      async () =>
        (
          await (
            await navigator.serviceWorker.ready
          ).getNotifications({ tag: "demo" })
        ).length > 0,
      undefined,
      { timeout: 15000 },
    );
    console.log(channel, "delivery verified");
  } catch (e) {
    process.exitCode = 1;
    console.log(channel, "probe failed", e.name, e.statusCode || "");
  } finally {
    await browser.close();
  }
}
