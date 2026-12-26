import { chromium } from "playwright";
import assert from "node:assert/strict";
for (const channel of ["chrome", "msedge"]) {
  const browser = await chromium.launch({ channel });
  try {
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    p.setDefaultTimeout(8000);
    await p.goto(process.env.TEST_ORIGIN || "http://127.0.0.1:4110");
    await p
      .locator(".quick-nav")
      .getByRole("button", { name: "Videos" })
      .click();
    for (let i = 0; i < 3; i++) {
      await p.locator(".cinema > div button").nth(i).click();
      await p.locator("video").evaluate((v) => v.play());
      await p.waitForFunction(
        () => document.querySelector("video")?.currentTime > 0.6,
      );
      assert(
        await p
          .locator("video")
          .evaluate((v) => v.videoWidth === 960 && !v.error),
      );
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      if (!i) await p.screenshot({ path: ".local/videos-mobile.png" });
      await p.setViewportSize({ width: 1280, height: 850 });
      if (i === 2) await p.screenshot({ path: ".local/videos-wide.png" });
    }
    await p.getByText("Official channels", { exact: true }).click();
    assert.equal(await p.locator(".channel[target=_blank]").count(), 3);
    console.log(channel, "3 videos played, 3 official links present");
  } finally {
    await browser.close();
  }
}
