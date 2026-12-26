import * as webpush from "web-push";
import { db, env } from "../infra/db";
import { overs, rate } from "../cricket/engine";
import { modes } from "../../packages/shared";
import { z } from "zod";
export const subscription = z.object({
  endpoint: z.url().refine((e) => {
    const u = new URL(e);
    return (
      u.protocol === "https:" &&
      !u.port &&
      !u.username &&
      !u.password &&
      /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/.test(
        u.hostname,
      )
    );
  }),
  keys: z.object({ auth: z.string().max(200), p256dh: z.string().max(300) }),
  mode: z.enum(modes),
  team: z.enum(["India", "Australia", "Both", "Favourites"]),
});
export async function notify(b: any) {
  if (!env.VAPID_PRIVATE || !env.VAPID_CONTACT || !env.VAPID_PUBLIC) return;
  const s = b.score,
    start =
      s.innings === 1 &&
      s.legal <= 1 &&
      b.over === 1 &&
      !(await db("balls").findOne({ seq: b.seq - 1, cycle: s.cycle }));
  const events = [
    b.mark === "W",
    s.runs >= 50 && s.runs % 50 < b.runs,
    b.complete,
    !!s.result,
    b.seq % 24 === 0,
    false,
    ["4", "6"].includes(b.mark),
    !!start,
  ];
  if (!events.some(Boolean) && !start) return;
  const body = [
    s.team,
    s.runs + "/" + s.wickets,
    "(" + overs(s.legal) + ")",
    b.mark,
    "CRR " + rate(s.runs, s.legal),
    s.target
      ? "Target " +
        s.target +
        " RRR " +
        rate(Math.max(0, s.target - s.runs), s.max * 6 - s.legal)
      : "",
    s.result,
    new Date(b.time).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" }) +
      " IST",
  ].join(" ");
  for await (const p of db("push").find({})) {
    if (p.mode !== "All" && !events[modes.indexOf(p.mode)]) continue;
    if (p.team === "Favourites") {
      const owner = await db("users").findOne(
        { id: p.user },
        { projection: { preferences: 1 } },
      );
      if (
        !owner?.preferences?.teams
          ?.split(",")
          .some((team: string) =>
            /^(india|australia|ind|aus)$/i.test(team.trim()),
          )
      )
        continue;
    }
    try {
      await webpush.sendNotification(
        p,
        JSON.stringify({
          title: "Demo · India vs Australia" + (start ? " starts" : ""),
          body,
        }),
        {
          TTL: 60,
          vapidDetails: {
            subject: env.VAPID_CONTACT!,
            publicKey: env.VAPID_PUBLIC!,
            privateKey: env.VAPID_PRIVATE!,
          },
        },
      );
    } catch (e: any) {
      if ([404, 410].includes(e.statusCode))
        await db("push").deleteOne({ _id: p._id });
    }
  }
}
