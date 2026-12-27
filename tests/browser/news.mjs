import { chromium } from "playwright";
import assert from "node:assert/strict";
for (const channel of ["chrome", "msedge"]) {
  const browser = await chromium.launch({ channel });
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(20000);
    await p.goto(process.env.TEST_ORIGIN || "http://localhost:4110");
    await p.locator(".quick-nav").getByRole("button", { name: "News" }).click();
    const stories = p.locator(".news-story");
    await stories.first().waitFor();
    const n = await stories.count();
    assert.match(
      await stories.first().getAttribute("href"),
      process.env.TEST_ORIGIN ? /^https:\/\// : /^https:\/\/www\.bbc\./,
    );
    const search = p.getByRole("searchbox", {
      name: "Search cricket headlines",
    });
    await search.fill("zzzzzzzzzzz");
    await p.getByText("Clear search").click();
    await stories.first().waitFor();
    assert.equal(await stories.count(), n);
    for (const width of [390, 1280]) {
      await p.setViewportSize({ width, height: 844 });
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    console.log(channel, n, "headlines, links, layout and search passed");
  } finally {
    await browser.close();
  }
}
