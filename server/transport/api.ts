import { newsId, useIndex, enabled as newsEnabled } from "../integrations/news";
import { unpack } from "../cricket/archive";
import { forecast, upcoming, realPick } from "../cricket/forecast";
import { makeCall } from "../cricket/calls";
import { prepareMedia, reviewMedia } from "../integrations/media";
import { firebaseConfig } from "../auth/google";
import { inningsAnalysis } from "../../packages/shared/cricket";
import { selectReport } from "../integrations/ai";
import { operations, incident, startImport } from "../infra/operations";
import { explore } from "../cricket/explore";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { z } from "zod";
import { accounts, auth, admin } from "../auth/auth";
import { db, env, cache, limit, enqueue, log } from "../infra/db";
import { board, predict, current, tick } from "../cricket/match";
import { since } from "./hub";
import { answer, moderate, localChatSafe } from "../integrations/ai";
import { subscription, notify } from "../integrations/push";
import { real } from "../cricket/archive";
import mongoose from "mongoose";
import { resolve } from "node:path";
export function api(count = () => 0, check = moderate) {
  const devRules =
    env.KRIKBUZZ_LOCAL === "1" &&
    env.LOCAL_CHAT_RULES === "1" &&
    env.NODE_ENV !== "production" &&
    !env.OLLAMA_MODEL;
  const remaining = async () => {
    const usage = await db("usage").findOne({
      _id: new Date().toISOString().slice(0, 10),
    });
    return env.GEMINI_API_KEY
      ? Math.max(0, Number(env.AI_DAILY_LIMIT || 15) - (usage?.calls || 0))
      : 0;
  };
  const app = express(),
    base = "/api/matches/demo";
  app.use(
    cors({ origin: env.ORIGIN }),
    helmet({
      crossOriginOpenerPolicy: {
        policy: firebaseConfig() ? "same-origin-allow-popups" : "same-origin",
      },
      referrerPolicy: { policy: "strict-origin-when-cross-origin" },
      strictTransportSecurity: env.ORIGIN?.startsWith("https:")
        ? undefined
        : false,
      contentSecurityPolicy: {
        directives: {
          "upgrade-insecure-requests": null,
          ...(firebaseConfig()
            ? {
                "script-src": ["'self'", "https://apis.google.com"],
                "frame-src": [
                  "'self'",
                  "https://" + firebaseConfig()!.authDomain,
                ],
                "connect-src": [
                  "'self'",
                  "https://identitytoolkit.googleapis.com",
                  "https://securetoken.googleapis.com",
                  "https://www.googleapis.com",
                  "https://apis.google.com",
                  "https://" + firebaseConfig()!.authDomain,
                ],
              }
            : {}),
        },
      },
    }),
    express.json({ limit: "12kb" }),
  );
  app.use("/api", (_, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  accounts(app);
  app.get("/api/news", async (_, res) => {
    const data = newsEnabled()
      ? await db("news").findOne({ _id: newsId() })
      : null;
    res.set("Cache-Control", "no-store").json({
      source: useIndex() ? "GDELT" : "BBC Sport",
      items: data?.items || [],
      checked: data?.checked || null,
      delayed:
        !!data?.failed || !data?.checked || Date.now() - data.checked > 3660000,
    });
  });
  app.get("/api/services", async (_, res) => {
    const budget = await remaining(),
      gemini = budget > 0,
      localRules = devRules && !gemini;
    res.json({
      media: gemini,
      remaining: budget,
      firebase: firebaseConfig(),
      ai: gemini
        ? "Gemini configured"
        : env.OLLAMA_MODEL
          ? "Local model configured"
          : "AI unavailable",
      localRules,
      moderation:
        (localRules || !!(gemini || env.OLLAMA_MODEL)) &&
        (!env.REDIS_URL || cache.isReady),
      push: !!(env.VAPID_PUBLIC && env.VAPID_PRIVATE && env.VAPID_CONTACT),
    });
  });
  app.get("/api/health", (_, res) =>
    res.json(
      env.KRIKBUZZ_LOCAL === "1"
        ? { status: "ok", app: "krikbuzz", local: true }
        : { status: "ok" },
    ),
  );
  app.get("/api/matches", async (_, res) => {
    const r = await current();
    res.json([
      {
        id: "demo",
        name: "India vs Australia",
        simulated: true,
        seq: r!.seq,
        score: r!.score,
      },
    ]);
  });
  app.get(base + "/balls", async (req, res) => {
    const n = since(req.query.since ?? "0");
    if (isNaN(n)) return res.sendStatus(400);
    const high = (await current())!.seq;
    res.type("json").write('{"balls":[');
    let first = true;
    for await (const b of db("balls")
      .find({ matchId: "demo", seq: { $gt: n, $lte: high } })
      .sort({ seq: 1 })) {
      if (res.destroyed) break;
      if (!res.write((first ? "" : ",") + JSON.stringify(b)))
        await new Promise<void>((done) => {
          const release = () => {
            res.off("drain", release);
            res.off("close", release);
            done();
          };
          res.once("drain", release);
          res.once("close", release);
          if (res.destroyed) release();
        });
      first = false;
    }
    res.end("]}");
  });
  app.get(base + "/recent", async (_, res) =>
    res.json(
      (
        await db("balls")
          .find({ matchId: "demo" })
          .sort({ seq: -1 })
          .limit(_.query.low === "1" ? 6 : 48)
          .toArray()
      ).reverse(),
    ),
  );
  app.get(base + "/summaries", async (_, res) =>
    res.json(
      await db("balls")
        .find({ "score.done": true })
        .sort({ seq: -1 })
        .limit(4)
        .toArray(),
    ),
  );
  app.post(base + "/calls", auth, async (req, res) => {
    if (!(await limit("calls:" + res.locals.user.id, 40, 60000)))
      return res.sendStatus(429);
    res.json(await makeCall(res.locals.user.id, req.body));
  });
  app.get(base + "/calls", auth, async (_, res) =>
    res.json(
      await db("calls")
        .find({ user: res.locals.user.id })
        .sort({ seq: -1 })
        .limit(30)
        .toArray(),
    ),
  );
  app.get(base + "/leaderboard", async (_, res) => res.json(await board()));
  app.get(base + "/predictions", auth, async (_, res) =>
    res.json(
      await db("picks")
        .find({ user: res.locals.user.id })
        .sort({ _id: -1 })
        .limit(100)
        .toArray(),
    ),
  );
  app.post(base + "/predictions", auth, async (req, res) =>
    res.json(await predict(res.locals.user, req.body)),
  );
  app.post(base + "/simulate", auth, admin, async (_, res) => {
    const b = await tick(true);
    void notify(b);
    res.json(b);
  });
  app.get(
    base + "/chat",
    (req, res, next) =>
      req.query.personal === "1" ? auth(req, res, next) : next(),
    async (_, res) => {
      const rows = await db("chat")
        .find({ matchId: "demo" }, { projection: { binary: 0 } })
        .sort({ time: -1, _id: -1 })
        .limit(80)
        .toArray();
      res.json(
        rows.map(({ user, ...row }) =>
          res.locals.user ? { ...row, mine: user === res.locals.user.id } : row,
        ),
      );
    },
  );
  app.get(base + "/chat/media/:id", async (req, res) => {
    const id = z
      .string()
      .regex(/^[a-f0-9]{24}$/)
      .parse(req.params.id);
    const record = await db("chat").findOne(
      { _id: new mongoose.Types.ObjectId(id), matchId: "demo" },
      { projection: { binary: 1, media: 1 } },
    );
    if (!record?.binary) return res.sendStatus(404);
    res.type(record.media).send(Buffer.from(record.binary.buffer));
  });
  app.post(
    base + "/chat",
    auth,
    express.raw({
      type: ["image/jpeg", "image/png", "image/webp", "image/gif"],
      limit: "2mb",
    }),
    async (req, res) => {
      const u = res.locals.user;
      if (!(await limit("chat:" + u.id, 5, 10000))) return res.sendStatus(429);
      const upload = Buffer.isBuffer(req.body);
      const budget = await remaining();
      const localRules = devRules && !budget;
      if (upload && budget < 1)
        return res
          .status(503)
          .json({ error: "Image review needs available Gemini quota." });
      if (upload && !(await limit("media:" + u.id, 10, 3600000)))
        return res.sendStatus(429);
      const media = upload
        ? await prepareMedia(req.body).catch(() => null)
        : null;
      if (upload && !media)
        return res.status(400).json({
          error: "Try a smaller photo or a GIF with up to 48 frames.",
        });
      const sticker =
        req.body?.sticker === undefined
          ? null
          : z
              .enum(["SIX!", "HOWZAT!", "WHAT A CATCH!", "WELL PLAYED!"])
              .parse(req.body.sticker);
      const text = media
        ? media.format === "image/gif"
          ? "GIF"
          : "Photo"
        : sticker || z.string().trim().min(1).max(280).parse(req.body?.text);
      const safe = media
        ? await reviewMedia(media)
        : sticker
          ? true
          : localRules
            ? localChatSafe(text)
            : await check(text);
      const mode = sticker ? "preset" : localRules ? "local-rules" : "ai";
      await db("moderation").insertOne({
        safe,
        mode,
        time: Date.now(),
      });
      if (!safe) return res.status(422).json({ error: "Message rejected" });
      const msg = {
        type: "chat",
        mode,
        sticker,
        media: media?.format || null,
        matchId: "demo",
        text,
        time: Date.now(),
        name: u.name,
      };
      await mongoose.connection.transaction(async (session) => {
        const u2 = await db("users").updateOne(
          { id: u.id, version: u.version },
          { $set: { lastChatAt: msg.time } },
          { session },
        );
        if (!u2.matchedCount) throw Object.assign(Error(), { status: 401 });
        const saved = await db("chat").insertOne(
          { ...msg, user: u.id, ...(media ? { binary: media.data } : {}) },
          { session },
        );
        await enqueue({ ...msg, _id: saved.insertedId }, session, u.id);
      });
      res.json(msg);
    },
  );
  app.post(base + "/ask", auth, async (req, res) => {
    if (!(await limit("ask:" + res.locals.user.id, 10, 60000)))
      return res.sendStatus(429);
    const question = z
      .string()
      .trim()
      .min(1)
      .max(240)
      .parse(req.body?.question);
    const b = await db("balls").findOne(
      { matchId: "demo" },
      { sort: { seq: -1 } },
    );
    res
      .set(
        "X-Match-Source",
        "demo/" + b?.cycle + "/" + b?.innings + "/" + b?.seq,
      )
      .json({
        answer: await answer(question, b),
        source: b
          ? {
              matchId: "demo",
              cycle: b.cycle,
              innings: b.innings,
              seq: b.seq,
              team: b.score.team,
            }
          : null,
      });
  });
  app.get("/api/explore", async (req, res) =>
    res.json(await explore(req.query)),
  );
  app.get("/api/archive", async (req, res) => {
    const q = z
      .string()
      .max(80)
      .parse(req.query.q ?? "")
      .toLowerCase()
      .replace(/[^\p{L}\p{N} -]/gu, "");
    const page = z.coerce
      .number()
      .int()
      .min(0)
      .max(10000)
      .parse(req.query.page ?? 0);
    res.json(
      await db("archive")
        .find(q ? { search: { $regex: q } } : {}, {
          projection: { packed: 0, innings: 0, search: 0, people: 0, info: 0 },
        })
        .sort({ date: -1, file: 1 })
        .skip(page * 15)
        .limit(15)
        .toArray(),
    );
  });
  app.post("/api/archive/:file/report", auth, async (req, res) => {
    const file = z
      .string()
      .regex(/^\d+\.json$/)
      .parse(req.params.file);
    const index = z.int().min(0).max(30).parse(req.body?.index);
    const m = unpack(await db("archive").findOne({ file }));
    if (!m?.innings[index]) return res.sendStatus(404);
    if (m.reports?.[index]) return res.json(m.reports[index]);
    const verified = inningsAnalysis(m.innings[index]);
    if (verified.length < 3)
      return res.status(422).json({ error: "Insufficient innings data" });
    if (!(await limit("report:" + res.locals.user.id, 4, 60000)))
      return res.sendStatus(429);
    const report = await selectReport(verified);
    const key = "reports." + index;
    await db("archive").updateOne(
      { file, [key]: { $exists: false } },
      { $set: { [key]: report } },
    );
    res.json(
      (await db("archive").findOne({ file }, { projection: { reports: 1 } }))!
        .reports[index],
    );
  });
  app.get("/api/archive/:file", async (req, res) =>
    res.json(unpack(await db("archive").findOne({ file: req.params.file }))),
  );
  app.get("/api/form-guide", async (req, res) =>
    res.json(await forecast(req.query)),
  );
  app.post("/api/form-guide", auth, async (req, res) => {
    if (!(await limit("form:" + res.locals.user.id, 4, 60000)))
      return res.sendStatus(429);
    res.json(await forecast(req.body, true));
  });
  app.get("/api/fixture-picks", auth, async (_, res) =>
    res.json(
      await db("fixturePicks")
        .find({ user: res.locals.user.id })
        .sort({ time: -1 })
        .limit(30)
        .toArray(),
    ),
  );
  app.post("/api/fixture-picks", auth, async (req, res) => {
    if (!env.CRICKET_KEY || env.CRICKET_AUTHORIZED !== "true")
      return res.status(503).json({ error: "No authorized fixture feed." });
    res.json(await realPick(res.locals.user.id, req.body));
  });
  app.get("/api/provider", async (_, res) => {
    const r: any = await real();
    res.json({
      ...r,
      matches: r.matches?.map((m: any) => ({
        ...m,
        open: Date.now() - r.time < 900000 && upcoming(m),
      })),
    });
  });
  app.get("/api/vapid", (_, res) =>
    res.json({
      key:
        env.VAPID_PRIVATE && env.VAPID_CONTACT
          ? env.VAPID_PUBLIC || null
          : null,
    }),
  );
  app.post("/api/push", auth, async (req, res) => {
    const p = subscription.parse(req.body);
    await db("push").updateOne(
      { endpoint: p.endpoint, user: res.locals.user.id },
      { $set: p },
      { upsert: true },
    );
    res.sendStatus(204);
  });
  app.delete("/api/push", auth, async (req, res) => {
    await db("push").deleteOne({
      user: res.locals.user.id,
      endpoint: z.string().parse(req.body?.endpoint),
    });
    res.sendStatus(204);
  });
  app.post("/api/admin/import", auth, admin, async (_, res) => {
    if (!(await startImport()))
      return res.status(409).json({ error: "Archive source missing or busy" });
    res.status(202).json({ status: "started" });
  });
  app.get("/api/admin", auth, admin, async (_, res) =>
    res.json({
      ...(await operations()),
      connections: count(),
      redis: cache.isReady,
      queue: await db("jobs").countDocuments(),
      ai: !!(env.GEMINI_API_KEY || env.OLLAMA_MODEL),
      mongo: "connected",
      seq: (await current())!.seq,
      moderation: await db("moderation")
        .aggregate([{ $group: { _id: "$safe", count: { $sum: 1 } } }])
        .toArray(),
      archive: await db("archive").estimatedDocumentCount(),
      provider: (await real()).status,
    }),
  );
  app.delete("/api/admin/chat/:id", auth, admin, async (req, res) => {
    await mongoose.connection.transaction(async (session) => {
      const id = new mongoose.Types.ObjectId(
        z
          .string()
          .regex(/^[a-f0-9]{24}$/)
          .parse(req.params.id),
      );
      await db("chat").deleteOne({ _id: id }, { session });
      await db("outbox").deleteMany({ "event._id": id }, { session });
      await enqueue({ type: "chat-removed", matchId: "demo", id }, session);
    });
    res.sendStatus(204);
  });
  app.use("/api", (_, res) => res.sendStatus(404));
  app.use(express.static("client/dist"));
  app.get("/{*path}", (_, res) =>
    res.sendFile(resolve("client/dist/index.html")),
  );
  app.use(((e: any, _req, res, _next) => {
    if (res.headersSent) return res.destroy();
    const status =
      e.code === 11000 ? 409 : e instanceof z.ZodError ? 400 : e.status || 500;
    if (status === 500) incident("API failure");
    if (status === 500) log.error({ kind: e.name }, "Request failed");
    res.status(status).json({
      error:
        e.code === 11000
          ? "Already registered or prediction entered"
          : status === 503
            ? "AI unavailable. Try again later."
            : status === 409
              ? e.message
              : status === 400
                ? "Invalid input"
                : "Request failed",
    });
  }) as express.ErrorRequestHandler);
  return app;
}
