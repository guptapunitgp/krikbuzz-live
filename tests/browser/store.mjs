import { chromium } from "playwright";
import assert from "node:assert/strict";
for (const channel of ["chrome", "msedge"]) {
  const browser = await chromium.launch({ channel });
  try {
    const p = await browser.newPage({
      viewport: { width: 360, height: 740 },
      hasTouch: true,
      isMobile: true,
    });
    p.setDefaultTimeout(8000);
    await p.goto(process.env.TEST_ORIGIN || "http://127.0.0.1:4110");
    const dialog = p.locator("dialog");
    for (const [name, url] of Object.entries({
      Swiggy: "www.swiggy.com/",
      Instamart: "www.swiggy.com/instamart",
      Zomato: "www.zomato.com/",
      Blinkit: "blinkit.com/",
    })) {
      await p.getByRole("button", { name, exact: true }).click();
      assert.equal(
        await dialog.locator("a").getAttribute("href"),
        "https://" + url,
      );
      assert(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth));
      if (name === "Swiggy") {
        await p.getByRole("button", { name: "+ Pizza", exact: true }).click();
        const seq = await p.locator(".shop-score p").textContent();
        await p.waitForFunction(
          (old) => document.querySelector(".shop-score p").textContent !== old,
          seq,
        );
      }
      await p.keyboard.press("Escape");
    }
    await p.reload();
    await p.getByRole("button", { name: "Blinkit" }).click();
    assert.equal(await p.locator("textarea").inputValue(), "Pizza");
    await p.getByText("Return to match").click();
    await p.setViewportSize({ width: 1280, height: 850 });
    await p.locator("aside").getByText("Store").click();
    await p.getByRole("button", { name: "Instamart" }).click();
    await p.getByText("Return to match").click();
    await p.locator("section").first().waitFor();
    console.log(channel, "passed");
  } finally {
    await browser.close();
  }
}
