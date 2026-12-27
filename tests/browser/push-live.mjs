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
  token = (
    await request("auth/signup", {
      name: "Push verification",
      email: randomUUID() + "@example.com",
      password,
    })
  ).token;
  await p.addInitScript((t) => (localStorage.token = t), token);
  await p.goto(origin);
  await p.locator(".account[aria-label='Push verification']").waitFor();
  await p.locator("header [aria-label='Alerts']").click();
  await p.getByLabel("Notification mode").selectOption("All");
  await p.getByRole("button", { name: "Save for demo" }).click();
  await p
    .getByText("Demo match alerts saved for this device")
    .waitFor({ timeout: 120000 });
  const sub = await p.evaluate(async () =>
    (
      await (await navigator.serviceWorker.ready).pushManager.getSubscription()
    ).toJSON(),
  );
  const worker = b.serviceWorkers().find((x) => x.url().startsWith(origin));
  assert(worker);
  await p.close();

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
