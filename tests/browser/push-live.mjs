import { chromium } from "playwright";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const origin = "https://krikbuzz-live-nine-beta.vercel.app",
  api = "https://krikbuzz-live-api-8e96.onrender.com/api/";
if (process.env.TEST_PUBLIC_PUSH !== "1")
  throw Error("Explicit public test opt-in required");
const b = await chromium.launchPersistentContext("", {
  channel: "chrome",
  headless: true,
  ignoreDefaultArgs: ["--disable-background-networking"],
});
let token;
const password = randomUUID();
async function request(path, body, method = "POST") {
  const r = await fetch(api + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify(body),
  });
  assert(r.ok, path + " " + r.status);
  return r.status === 204 ? null : r.json();
}
try {
  await b.grantPermissions(["notifications"], { origin });
  const p = await b.newPage();
  await p.goto(origin);
  const { key } = await (await fetch(api + "vapid")).json();
  const sub = await p.evaluate(async (key) => {
    const m = (await navigator.serviceWorker.ready).pushManager;
    return (
      await m.subscribe({ userVisibleOnly: true, applicationServerKey: key })
    ).toJSON();
  }, key);
  console.log("Registered", new URL(sub.endpoint).hostname);
  token = (
    await request("auth/signup", {
      name: "Push verification",
      email: randomUUID() + "@example.com",
      password,
    })
  ).token;
  const worker = b.serviceWorkers().find((x) => x.url().startsWith(origin));
  assert(worker);
  await p.close();
  await request("push", { ...sub, team: "Both", mode: "All" });
  console.log("Subscribed with app tab closed");
  let received = false;
  for (let i = 0; i < 18 && !received; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    received = await worker.evaluate(async () =>
      (await self.registration.getNotifications()).some(
        (n) => n.tag === "demo" && n.body.includes("CRR"),
      ),
    );
  }
  console.log("Demo notification received", received);
  await request("push", { endpoint: sub.endpoint }, "DELETE");
  await worker.evaluate(async () => {
    (await self.registration.getNotifications()).forEach((n) => n.close());
    await (
      await self.registration.pushManager.getSubscription()
    )?.unsubscribe();
  });
  assert(received);
} finally {
  try {
    if (token) {
      await request("profile", { password }, "DELETE");
      console.log("Test account removed");
    }
  } finally {
    await b.close();
  }
}
