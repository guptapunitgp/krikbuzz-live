import { chromium } from "playwright";
import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import sharp from "sharp";
const origin = "http://localhost:4110";
const get = async (path) => (await fetch(origin + "/api/" + path)).json();
assert((await get("health")).local);
const useModel = process.env.TEST_FREE_GEMINI === "1";
if (useModel) assert((await get("services")).remaining >= 4);
const email = randomUUID() + "@example.com",
  password = randomBytes(20).toString("hex");
const headers = { "Content-Type": "application/json" };
const r = await fetch(origin + "/api/auth/signup", {
  method: "POST",
  headers,
  body: JSON.stringify({ name: "Local QA", email, password }),
});
assert(r.ok);
const token = (await r.json()).token;
headers.Authorization = "Bearer " + token;
let browser, receiver;
try {
  const receiverPassword = randomBytes(20).toString("hex");
  const account = await fetch(origin + "/api/auth/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Local Receiver",
      email: randomUUID() + "@example.com",
      password: receiverPassword,
    }),
  });
  assert(account.ok);
  receiver = {
    token: (await account.json()).token,
    password: receiverPassword,
  };

  browser = await chromium.launch({ channel: "chrome" });
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const other = await browser.newPage();
  await other.addInitScript((t) => (localStorage.token = t), receiver.token);
  const err = [];
  p.on("pageerror", (e) => err.push(e.message));
  p.setDefaultTimeout(17000);
  await p.addInitScript((t) => (localStorage.token = t), token);
  await Promise.all([p.goto(origin), other.goto(origin)]);
  await p.locator(".account[aria-label='Local QA']").waitFor();
  await other.locator(".account[aria-label='Local Receiver']").waitFor();
  const click = (el, name) =>
    el.getByRole("button", { name, exact: true }).click();
  const tab = (name) => click(p.locator(".bottom"), name);
  await tab("Ask AI");
  await click(p, "Current score?");
  await p.locator(".exchange").first().waitFor();
  await click(p, "Who is batting?");
  await p.locator(".exchange").nth(1).waitFor();
  assert.match(
    await p.locator(".exchange").first().innerText(),
    /on strike|Innings complete/,
  );
  await p.screenshot({ path: ".local/ask-fans.png" });
  console.log("Conversation and live facts passed");
  await tab("Predict");
  await click(p.locator(".calls"), "Boundary");
  await click(p, "Lock my pick");
  await p.locator(".calls .pickrow").first().waitFor();
  await p
    .locator(".calls .pickrow")
    .filter({ hasText: /correct|missed/ })
    .first()
    .waitFor();
  await p.getByLabel("Team 1", { exact: true }).selectOption("India");
  await p.getByLabel("Team 2", { exact: true }).selectOption("Australia");
  await p
    .getByText(/head-to-head decisions/)
    .first()
    .waitFor();
  await p.screenshot({ path: ".local/predict-fans.png" });
  if (useModel) {
    await click(p, "Ask Gemini about form");
    await p.getByText("Gemini-selected evidence").waitFor();
  }
  console.log("Prediction settlement and form guide passed");
  await tab("Chat");
  await click(other.locator("aside"), "Fan chat");
  const room = p.locator(".room");
  await click(room, "Stickers");
  await click(room, "HOWZAT!");
  await other.locator(".bubble .sticker").first().waitFor();
  console.log("Sticker received in second browser context");
  if (useModel) {
    const post = async () => {
      const response = p.waitForResponse(
        (x) =>
          x.url().endsWith("/demo/chat") && x.request().method() === "POST",
        { timeout: 45000 },
      );
      await click(room, "Send message");
      const res = await response;
      if (!res.ok())
        throw Error(
          "Send failed " + res.status() + " " + (await res.json()).error,
        );
    };
    await click(room, "Emoji");
    await click(room, "🏏");
    await p.getByLabel("Message", { exact: true }).press("End");
    await p.keyboard.type(" What an over!");
    await post();
    await other
      .getByText(/What an over!/)
      .first()
      .waitFor();
    console.log("Gemini moderated text and emoji delivered");
    const a = Buffer.alloc(64 * 64 * 3, 64),
      b = Buffer.alloc(64 * 64 * 3, 210);
    const gif = await sharp(Buffer.concat([a, b]), {
      raw: { width: 64, height: 128, channels: 3, pageHeight: 64 },
    })
      .gif({ delay: [240, 240], loop: 0 })
      .toBuffer();
    const photo = await sharp(a, {
      raw: { width: 64, height: 64, channels: 3 },
    })
      .jpeg()
      .toBuffer();
    for (const [name, mimeType, buffer] of [
      ["sample.jpg", "image/jpeg", photo],
      ["sample.gif", "image/gif", gif],
    ]) {
      await click(room, "Photo / GIF");
      await p
        .getByLabel("Select photo or GIF")
        .setInputFiles({ name, mimeType, buffer });
      await post();
      const img = other
        .locator(".bubble")
        .filter({ hasText: "Local QA" })
        .getByRole("img", {
          name: name.endsWith("gif") ? "GIF" : "Photo",
          exact: true,
        })
        .last();
      await img.waitFor();
      const src = await img.getAttribute("src");
      const mediaUrl = new URL(src, origin);
      assert.equal(mediaUrl.origin, origin);
      await img.evaluate((image) => image.decode());
      const stored = await fetch(mediaUrl);
      assert.equal(stored.status, 200);
      const meta = await sharp(
        Buffer.from(await stored.arrayBuffer()),
      ).metadata();
      assert.equal(meta.format, name.endsWith("gif") ? "gif" : "webp");
      if (name.endsWith("gif")) assert.equal(meta.pages, 2);
      console.log("Media persisted", meta.format, meta.pages || 1);
    }
  }
  await click(other.locator(".room"), "Stickers");
  await click(other.locator(".room"), "WELL PLAYED!");
  await p
    .locator(".bubble .sticker")
    .filter({ hasText: "WELL PLAYED!" })
    .first()
    .waitFor();
  console.log("Reply received by original sender");
  await p.screenshot({ path: ".local/chat-fans.png" });
  assert.deepEqual(err, []);
} finally {
  await browser?.close();
  const deleted = await fetch(origin + "/api/profile", {
    method: "DELETE",
    headers,
    body: JSON.stringify({ password }),
  });
  if (receiver) {
    const removed = await fetch(origin + "/api/profile", {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + receiver.token,
      },
      body: JSON.stringify({ password: receiver.password }),
    });
    assert.equal(removed.status, 204);
  }
  assert.equal(deleted.status, 204);
  console.log("Test accounts removed");
}
