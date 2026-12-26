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
    p.setDefaultTimeout(16000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(process.env.TEST_ORIGIN || "http://127.0.0.1:4110");
    await p.locator(".stadium").waitFor();
    const nav = p.locator(".quick-nav");
    const click = (el, name) =>
      el.getByRole("button", { name, exact: true }).click();
    await click(nav, "Archive");
    const year = String(new Date().getUTCFullYear() - 6);
    await click(p.getByLabel("Match year"), year);
    await p
      .locator(".directory .list")
      .first()
      .filter({ hasText: year + "-" })
      .click();
    await p.getByLabel("Match sections").waitFor();
    for (const section of [
      "Scorecard",
      "Graphs",
      "Overs",
      "Ball by ball",
      "Info & squads",
      "Overview",
    ]) {
      await click(p.getByLabel("Match sections"), section);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      assert(
        await p
          .locator(".historical")
          .evaluate((el) => el.scrollWidth <= el.clientWidth),
        section,
      );
    }
    await click(nav, "IPL table");
    await p.getByText("IPL · League standings").waitFor();
    const season = p.getByLabel("Season", { exact: true });
    const seasons = await season.locator("option").allTextContents();
    assert(seasons.length >= 6);
    for (const s of seasons) {
      await season.selectOption(s);
      await p.getByText("Season " + s, { exact: true }).waitFor();
      assert((await p.locator("tbody tr").count()) >= 8);
    }
    await p.setViewportSize({ width: 1280, height: 840 });
    await p.locator("aside button").first().click();
    await p.locator(".featured button").first().waitFor();
    await p.screenshot({ path: ".local/dashboard-" + channel + ".png" });
    await click(nav, "Series");
    await p.getByLabel("Search catalogue").fill("Ashes");
    await p.locator(".directory .list").first().click();
    await p.locator(".fixture").first().click();
    await p.getByLabel("Innings", { exact: true }).waitFor();
    const innings = p.getByLabel("Innings", { exact: true }).locator("button");
    for (let i = 0; i < (await innings.count()); i++) {
      await innings.nth(i).click();
      assert.equal(await innings.nth(i).getAttribute("aria-pressed"), "true");
    }
    await p.screenshot({ path: ".local/innings-" + channel + ".png" });
    assert.deepEqual(errors, []);
    console.log(
      channel,
      "archive, match panels, IPL seasons",
      seasons,
      "series and innings passed",
    );
  } finally {
    await browser.close();
  }
}
