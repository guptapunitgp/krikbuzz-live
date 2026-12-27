import assert from "node:assert/strict";
import { chromium } from "playwright";

for (const channel of ["chrome", "msedge"]) {
  const browser = await chromium.launch({ channel });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 840 },
    });
    const response = page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/provider") && r.request().method() === "GET",
    );
    await page.goto("https://krikbuzz-live-nine-beta.vercel.app");
    await page
      .locator(".quick-nav")
      .getByRole("button", { name: "Matches", exact: true })
      .click();
    const { matches } = await (await response).json();
    assert(matches?.length, "No current provider snapshot");
    const cards = page.locator(".provider-match");
    await cards.first().waitFor({ timeout: 15000 });
    for (const phase of ["All", "Recent", "In progress", "Upcoming"]) {
      await page
        .getByRole("group", { name: "Match status" })
        .getByRole("button", { name: phase, exact: true })
        .click();
      const expected = matches.filter(
        (m) => phase === "All" || m.phase === phase,
      );
      const actual = await cards.allTextContents();
      assert.equal(actual.length, expected.length);
      for (const m of expected) {
        assert(
          actual.some(
            (s) =>
              s.includes(m.name) &&
              s.includes(m.status) &&
              (m.score || []).every((x) =>
                s.includes(x.r + "/" + x.w + " (" + x.o + " ov)"),
              ),
          ),
        );
      }
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      console.log(channel, phase, actual.length);
    }
  } finally {
    await browser.close();
  }
}
