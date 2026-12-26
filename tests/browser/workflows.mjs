import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { spawn, execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { chromium } from "playwright";
import { setTimeout as delay } from "node:timers/promises";
import express from "express";
import { build } from "vite";
const backend = "http://localhost:4200";
const split = process.env.TEST_SPLIT === "1";
const origin = split ? "http://localhost:4201" : backend;
let frontend;

const rs = await MongoMemoryReplSet.create({
  binary: { version: "7.0.24" },
  replSet: { count: 1, storageEngine: "wiredTiger" },
});
const env = {
  ...process.env,
  MONGO_URI: rs.getUri("test_workflows"),
  REDIS_URL: "",
  PORT: "4200",
  ORIGIN: origin,
  JWT_SECRET: randomBytes(48).toString("hex"),
  ADMIN_EMAIL: "operations@example.com",
  ADMIN_PASSWORD: randomBytes(20).toString("hex"),
  FIREBASE_PROJECT_ID: "krikbuzz-test",
  FIREBASE_APP_ID: "test",
  FIREBASE_API_KEY: "test",
  GEMINI_API_KEY: "",
  OLLAMA_MODEL: "",
  CRICKET_KEY: "",
  VAPID_PRIVATE: "",
  ROLE: "all",
  ARCHIVE_ZIP: ".local/no-test-source",
};
let child, browser;
try {
  if (split) {
    await build({
      root: "client",
      mode: "vercel",
      logLevel: "error",
      define: { "import.meta.env.VITE_API_ORIGIN": JSON.stringify(backend) },
      build: { outDir: "../.local/split-ui" },
    });
    frontend = express()
      .use(express.static(".local/split-ui"))
      .listen(4201, "localhost");
  }
  const args = ["--import", "tsx", "server/main.ts"];
  execFileSync(process.execPath, [...args, "--seed"], { env });
  child = spawn(process.execPath, args, {
    env,
    stdio: "inherit",
    windowsHide: true,
  });
  for (let i = 0; i < 60; i++) {
    await delay(500);
    if (child.exitCode !== null) throw Error("Test server stopped");
    if (
      await fetch(backend)
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
  }
  browser = await chromium.launch({ channel: "chrome" });
  const p = await browser.newPage();
  p.setDefaultTimeout(10000);
  const stream = split
    ? p.waitForEvent("websocket", (ws) =>
        ws.url().startsWith("ws://localhost:4200/ws?"),
      )
    : null;
  await p.goto(origin);
  if (stream)
    await (await stream).waitForEvent("framereceived", { timeout: 15000 });
  await p.locator(".account").click();
  await p.getByLabel("Email", { exact: true }).fill(env.ADMIN_EMAIL);
  await p.getByLabel("Password", { exact: true }).fill(env.ADMIN_PASSWORD);
  await p.getByRole("button", { name: "Login", exact: true }).click();
  await p.locator(".stadium").waitFor();
  await p.locator(".account").click();
  await p.getByText("Admin dashboard", { exact: true }).click();
  await p.getByText("Add delivery", { exact: true }).click();
  await p.getByText("Delivery recorded", { exact: true }).waitFor();
  for (const [name, title] of [
    ["Health", "Service health"],
    ["Moderation", "Moderation"],
    ["Archive", "Archive ·"],
    ["Incidents", "Recent errors"],
  ]) {
    await p
      .getByLabel("Operations", { exact: true })
      .getByText(name, { exact: true })
      .click();
    await p.getByRole("heading", { name: title }).first().waitFor();
  }
  console.log("Admin panels and scoring passed");
  await browser.close();
  await import("./fan.mjs");
} finally {
  await browser?.close();
  child?.kill();
  frontend?.close();
  await rs.stop();
}
