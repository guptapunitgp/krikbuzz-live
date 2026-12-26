import { chromium, firefox } from "playwright";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
const useFirefox = process.env.TEST_BROWSER === "firefox";
const browser = useFirefox
  ? await firefox.launch()
  : await chromium.launch({
      channel: process.env.TEST_BROWSER === "edge" ? "msedge" : "chrome",
    });
try {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 840 },
    isMobile: !useFirefox,
    hasTouch: true,
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(10000);
  const btn = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const email = crypto.randomUUID() + "@example.com",
    password = randomBytes(18).toString("hex");
  const credentials = async () => {
    await p.getByLabel("Email", { exact: true }).fill(email);
    await p.getByLabel("Password", { exact: true }).fill(password);
  };
  await p.goto(
    process.env.TEST_SPLIT === "1"
      ? "http://localhost:4201"
      : "http://localhost:4200",
  );
  await btn("Sign in");
  if (useFirefox)
    await p.getByText("Continue with Google", { exact: true }).waitFor();
  await btn("Sign up");
  await p.getByLabel("Name", { exact: true }).fill("Test fan");
  await credentials();
  const submit = p.locator("form.account-form .green");
  const bounds = await submit.boundingBox();
  assert(
    bounds && bounds.y + bounds.height < 775,
    "Signup submission should be visible above mobile navigation",
  );
  await submit.click();
  await p.locator(".account[aria-label='Test fan']").waitFor();
  await p.reload();
  await p.locator(".account[aria-label='Test fan']").waitFor();
  await p.locator(".big").waitFor();
  await p
    .getByLabel("Question", { exact: true })
    .fill("What is the current score?");
  await btn("Ask");
  await p
    .getByText(/after [0-9]+\.[0-5] overs/)
    .first()
    .waitFor();
  await btn("Predict");
  const pick = p.getByRole("button", { name: "6-10", exact: true });
  await pick.waitFor({ timeout: 30000 });
  await pick.click();
  await btn("Submit prediction");
  await p.getByText("Prediction saved").waitFor();
  await btn("Leaderboard");
  await p.locator("h1").getByText("Leaderboard").waitFor();
  await p.locator(".account").click();
  await p.getByLabel("Favourite teams").fill("India, Australia");
  await btn("Save preferences");
  await p.getByText("Saved", { exact: true }).waitFor();
  await btn("Log out");
  await p.locator(".account[aria-label='Sign in']").click();
  await btn("Sign up");
  await p.getByLabel("Name", { exact: true }).fill("Test fan");
  await credentials();
  await submit.click();
  await p.getByText(/already registered/).waitFor();
  await p.locator(".switch button").last().click();
  await p.getByLabel("Password", { exact: true }).fill("invalidPass");
  await btn("Login");
  await p.getByText(/Email or password is incorrect/).waitFor();
  await credentials();
  await btn("Login");
  await p.locator(".big").waitFor();
  await p.locator(".account").click();
  assert.equal(
    await p.getByLabel("Favourite teams").inputValue(),
    "India, Australia",
  );
  await p.getByLabel("Language", { exact: true }).selectOption("Hindi");
  await p.locator("h1").getByText("प्रोफ़ाइल").waitFor();
  await p.getByLabel("Language", { exact: true }).selectOption("English");
  await p.getByText("Delete my account").click();
  await p.getByLabel("Current password").fill(password);
  await p.getByLabel("I understand this cannot be undone.").check();
  await btn("Delete permanently");
  await p.locator(".account[aria-label='Sign in']").waitFor();
  await p.locator(".account").click();
  await credentials();
  await btn("Login");
  await p.getByText(/Email or password is incorrect/).waitFor();
  console.log(
    process.env.TEST_BROWSER || "chrome",
    "signup, reload, duplicate, invalid password, login, preferences, prediction, deletion passed",
  );
} finally {
  await browser.close();
}
