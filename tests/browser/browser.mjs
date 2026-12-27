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
    await p.goto(process.env.TEST_ORIGIN || "http://localhost:4110");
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
    p.setDefaultTimeout(9000);
    await p.locator(".featured button").first().click();
    await p.waitForSelector(".motion");
    await p.getByLabel("Search type").selectOption("Players");
    await p.getByLabel("Global search").fill("Kohli");
    await p.getByRole("button", { name: "Search", exact: true }).click();
    await p.locator(".list").first().waitFor();
    assert(
      (await p.locator(".list").first().innerText())
        .toLowerCase()
        .includes("kohli"),
    );
    await p.locator("aside button").nth(13).click();
    await p.getByRole("button", { name: "IPL", exact: true }).click();
    await p.getByText("IPL · League standings").waitFor();
    assert.equal(await p.locator("tbody tr").count(), 10);
    assert.equal(
      await p.locator("tbody td:last-child").getByText("—").count(),
      0,
    );
    await p.locator("tbody button").first().click();
    await p.getByText(/% of matches/).waitFor();
    await p.getByRole("button", { name: "Players", exact: true }).click();
    await p.getByLabel("Search catalogue").fill("Kohli");
    await p.locator(".list").first().click();
    await p.getByText(/Runs per six balls/).waitFor();
    await p.locator(".fixture").first().click();
    await p.getByText("Innings comparison").waitFor();
    await p.getByText("Innings analysis", { exact: true }).click();
    await p
      .getByText(/largest stand/)
      .first()
      .waitFor();
    await p.getByText("Run rate by over", { exact: true }).click();
    await p
      .getByText(/Over 1 · /)
      .first()
      .waitFor();
    await p.getByLabel("Highlights only").check();
    await p.getByText("← Back", { exact: true }).click();
    await p.getByRole("button", { name: "Women", exact: true }).click();
    await p.locator(".fixture").first().waitFor();
    assert(
      (await p.locator(".fixture").first().innerText()).includes("female"),
    );
    await p.getByRole("button", { name: "International", exact: true }).click();
    await p.locator("select[aria-label=Format]").selectOption("Test");
    await p.locator(".fixture").first().waitFor();
    assert((await p.locator(".fixture").first().innerText()).includes("Test"));
    await p.getByRole("button", { name: "Series", exact: true }).click();
    await p.locator(".list").first().click();
    await p.locator(".fixture").first().waitFor();
    await p.getByRole("button", { name: "Records", exact: true }).click();
    await p
      .getByText(/Most wickets/)
      .first()
      .waitFor();
    console.log(
      "Featured, IPL, Teams, Players, Women, Tests, Series, Records passed",
    );
    await p.locator("aside button").nth(9).click();
    await p.getByText(/Provider unavailable|CricketData · Updated/).waitFor({ timeout: 16000 });
    await p.locator("aside button").nth(6).click();
    await p.getByText(/Chat is read-only|Basic rule filter only|AI moderation/).waitFor({ timeout: 6000 });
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
