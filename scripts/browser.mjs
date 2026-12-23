import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import assert from "node:assert";
for (const channel of ["chrome", "msedge"]) {
  console.log(channel);
  const browser = await chromium.launch({ channel, headless: true });
  try {
    const c = await browser.newContext({
      viewport: { width: 375, height: 800 },
      isMobile: true,
      hasTouch: true,
    });
    const p = await c.newPage();
    p.on("pageerror", console.error);
    await p.goto("http://localhost:4100");
    await p.waitForSelector("section", { timeout: 5000 });
    for (const width of [375, 1280]) {
      await p.setViewportSize({ width, height: 800 });
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      console.log(
        width,
        (await new AxeBuilder({ page: p }).analyze()).violations.map(
          (x) => x.id,
        ),
      );
    }
    await p.locator("aside button").nth(9).click();
    await p.getByText("Provider unavailable").waitFor({ timeout: 6000 });
    await p.locator("aside button").nth(6).click();
    await p.getByText(/Chat is read-only/).waitFor({ timeout: 6000 });
    await p.locator("aside button").nth(8).click();
    await p.waitForSelector(".list", { timeout: 5000 });
    await p.locator(".list").first().click();
    await p.waitForSelector(".motion");
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await c.setOffline(true);
    await p.reload();
    await p.waitForSelector("section", { timeout: 5000 });
    console.log("Archive and offline score passed");
  } finally {
    await browser.close();
  }
}
