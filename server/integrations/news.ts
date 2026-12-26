import { XMLParser } from "fast-xml-parser";
import { db, env, log } from "../infra/db";
const id = { _id: "bbc-cricket" };
export const enabled = () =>
  env.KRIKBUZZ_LOCAL === "1" || env.BBC_NEWS_ENABLED === "true";
export function headlines(xml: string) {
  if (xml.length > 1500000 || /<!DOCTYPE/i.test(xml))
    throw Error("Unexpected RSS");
  const items = new XMLParser({ parseTagValue: false }).parse(xml)?.rss?.channel
    ?.item;
  const seen = new Set<string>();
  const rows = [items]
    .flat()
    .flatMap((item) => {
      try {
        const url = new URL(item.link);
        const title = typeof item.title === "string" ? item.title.trim() : "";
        const published = Date.parse(item.pubDate);
        if (
          !/^https:\/\/www\.bbc\.(co\.uk|com)\/sport\/cricket\//.test(
            url.href,
          ) ||
          !title ||
          !Number.isFinite(published) ||
          seen.has(url.pathname)
        )
          return [];
        seen.add(url.pathname);
        return [{ title, url: url.href, published }];
      } catch {
        return [];
      }
    })
    .sort((a, b) => b.published - a.published)
    .slice(0, 40);
  if (!rows.length) throw Error("No cricket headlines");
  return rows;
}
export async function refreshNews(now = Date.now()) {
  const news = db("news");
  await news.updateOne(id, { $setOnInsert: { due: 0 } }, { upsert: true });
  // Claim the refresh across API replicas. A failed or interrupted check retries in five minutes.
  const claim = await news.findOneAndUpdate(
    { ...id, due: { $lte: now } },
    { $set: { due: now + 300000, attempt: now } },
  );
  if (!claim) return;
  try {
    const response = await fetch(
      "https://feeds.bbci.co.uk/sport/cricket/rss.xml",
      { signal: AbortSignal.timeout(10000), redirect: "error" },
    );
    if (!response.ok) throw Error("Feed unavailable");
    const items = headlines(await response.text());
    await news.updateOne(
      { ...id, attempt: now },
      { $set: { items, checked: now, due: now + 3600000, failed: false } },
    );
  } catch {
    await news.updateOne({ ...id, attempt: now }, { $set: { failed: true } });
    log.warn("Cricket news refresh failed");
  }
}
export function startNews() {
  if (!enabled()) return;
  const run = () =>
    refreshNews().catch(() => log.warn("News storage unavailable"));
  run();
  setInterval(run, 60000).unref();
}
