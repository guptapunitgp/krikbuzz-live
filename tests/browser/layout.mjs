import { chromium } from "playwright";
import assert from "node:assert/strict";
for (const channel of ["chrome", "msedge"]) {
  const browser = await chromium.launch({ channel });
  try {
    const p = await browser.newPage({ hasTouch: true, isMobile: true });
    p.setDefaultTimeout(6000);
    await p.goto(process.env.TEST_ORIGIN || "http://127.0.0.1:4110");
    await p.locator(".stadium").waitFor();
    const check = async () =>
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        JSON.stringify(p.viewportSize()),
      );
    for (const width of [1440, 1101, 1024, 821, 768, 390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await check();
      if (width >= 1101) assert(await p.locator(".figcards").isVisible());
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.locator(".account").click();
    await p.locator(".switch button").first().click();
    await p.getByLabel("Name", { exact: true }).waitFor();
    await p.getByLabel("Show password").check();
    assert.equal(
      await p.locator("input[name=password]").getAttribute("type"),
      "text",
    );
    await check();
    await p.getByText("View scores as guest", { exact: false }).click();
    for (const label of ["Predict", "Chat", "Ask AI", "Home"]) {
      await p.locator(".bottom").getByText(label, { exact: true }).click();
      await check();
    }
    await p.locator(".match-tabs").getByText("Commentary").click();
    await p.locator(".deliveries").focus();
    assert(await p.locator(".deliveries:focus").count());
    console.log(channel, "layout & guest navigation passed");
  } finally {
    await browser.close();
  }
}
