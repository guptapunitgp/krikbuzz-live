import { chromium } from "playwright";
import { randomBytes, randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const origin = "http://127.0.0.1:4110";
const status = await (await fetch(origin + "/api/health")).json();
assert(status.local && status.app === "krikbuzz", "Run only on local Krikbuzz");
const browser = await chromium.launch({ channel: "chrome" });
const email = randomUUID() + "@example.com",
  password = randomBytes(20).toString("hex");
let created = false;
try {
  const ctx = await browser.newContext();
  ctx.setDefaultTimeout(11000);
  const first = await ctx.newPage(),
    other = await ctx.newPage();
  const pages = [first, other];
  await Promise.all(pages.map((p) => p.goto(origin)));
  const account = (p) => p.locator(".account");
  const wait = async (name) =>
    Promise.all(
      pages.map((p) =>
        p.locator(".account[aria-label='" + name + "']").waitFor(),
      ),
    );
  await wait("Sign in");
  await account(first).click();
  await first.locator(".switch button").first().click();
  const form = first.locator("form.account-form");
  await form.getByLabel("Name", { exact: true }).fill("Session test");
  await form.getByLabel("Email").fill(email);
  await form.getByLabel("Password", { exact: true }).fill(password);
  const response = first.waitForResponse(
    (r) =>
      r.url().endsWith("/api/auth/signup") && r.request().method() === "POST",
  );
  await form.locator("button[type=submit]").click();
  created = (await response).ok();
  assert(created);
  await wait("Session test");
  await first.reload();
  await wait("Session test");
  await account(other).click();
  await other.getByText("Log out", { exact: true }).click();
  await wait("Sign in");
  await account(first).click();
  await form.getByLabel("Email").fill(email.toUpperCase());
  await form.getByLabel("Password", { exact: true }).fill(password);
  await form.locator("button[type=submit]").click();
  await wait("Session test");
  await account(first).click();
  await first.getByText("Delete my account").click();
  await first.getByLabel("Current password").fill(password);
  await first.getByLabel("I understand this cannot be undone.").check();
  const deleted = first.waitForResponse(
    (r) =>
      r.request().method() === "DELETE" && r.url().endsWith("/api/profile"),
  );
  await first.getByText("Delete permanently").click();
  assert((await deleted).ok());
  created = false;
  await wait("Sign in");
  console.log(
    "Local signup, reload, two-tab logout, uppercase login and deletion passed",
  );
} finally {
  await browser.close();
  if (created) {
    const headers = { "Content-Type": "application/json" };
    const login = await fetch(origin + "/api/auth/login", {
      method: "POST",
      headers,
      body: JSON.stringify({ email, password }),
    });
    assert(login.ok);
    headers.Authorization = "Bearer " + (await login.json()).token;
    assert(
      (
        await fetch(origin + "/api/profile", {
          method: "DELETE",
          headers,
          body: JSON.stringify({ password }),
        })
      ).ok,
    );
  }
}
