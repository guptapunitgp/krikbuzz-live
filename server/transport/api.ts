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
import { answer, moderate } from "../integrations/ai";
import { subscription, notify } from "../integrations/push";
import { real } from "../cricket/archive";
import mongoose from "mongoose";
import { resolve } from "node:path";
export function api(count = () => 0, check = moderate) {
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
  app.get("/api/services", async (_, res) => {
    const usage = await db("usage").findOne({
      _id: new Date().toISOString().slice(0, 10),
    });
    const gemini =
      !!env.GEMINI_API_KEY &&
      (usage?.calls || 0) < Number(env.AI_DAILY_LIMIT || 15);
    res.json({
      firebase: firebaseConfig(),
      ai: gemini
        ? "Gemini configured"
        : env.OLLAMA_MODEL
          ? "Local model configured"
          : "AI unavailable",
      moderation:
        !!(gemini || env.OLLAMA_MODEL) && (!env.REDIS_URL || cache.isReady),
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
  app.get(base + "/chat", async (_, res) =>
    res.json(
      await db("chat")
        .find({ matchId: "demo" }, { projection: { user: 0 } })
        .sort({ time: -1 })
        .limit(80)
        .toArray(),
    ),
  );
  app.post(base + "/chat", auth, async (req, res) => {
    const text = z.string().trim().min(1).max(280).parse(req.body?.text),
      u = res.locals.user;
    if (!(await limit("chat:" + u.id, 5, 10000))) return res.sendStatus(429);
    const safe = await check(text);
    await db("moderation").insertOne({ safe, time: Date.now() });
    if (!safe) return res.status(422).json({ error: "Message rejected" });
    const msg = {
      type: "chat",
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
        { ...msg, user: u.id },
        { session },
      );
      await enqueue({ ...msg, _id: saved.insertedId }, session, u.id);
    });
    res.json(msg);
  });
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
      .json({ answer: await answer(question, b) });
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
          projection: { innings: 0, search: 0, people: 0, info: 0 },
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
    const m = await db("archive").findOne({ file });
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
    res.json(await db("archive").findOne({ file: req.params.file })),
  );
  app.get("/api/provider", async (_, res) => res.json(await real()));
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
