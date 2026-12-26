import { googleIdentity, firebaseConfig } from "./google";
import mongoose from "mongoose";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { db, env, limit } from "../infra/db";
import type { Express, RequestHandler } from "express";
import { languages } from "../../packages/shared";
const credentials = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z
    .string()
    .min(8)
    .refine((x) => Buffer.byteLength(x) <= 72),
});
export const identity = (u: any) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  provider: u.googleSub ? "google" : "password",
});
export async function register(body: any, role = "fan") {
  const data = credentials
    .extend({ name: z.string().trim().min(1).max(40) })
    .parse(body);
  const u = {
    id: crypto.randomUUID(),
    name: data.name,
    email: data.email,
    hash: await bcrypt.hash(data.password, 12),
    role,
    version: 0,
  };
  await db("users").insertOne(u);
  return u;
}
export const auth: RequestHandler = async (req, res, next) => {
  let payload: any;
  try {
    payload = jwt.verify(
      req.headers.authorization?.match(/^Bearer (.+)$/)?.[1] || "",
      env.JWT_SECRET!,
      { algorithms: ["HS256"] },
    );
  } catch {}
  const u =
    payload &&
    (await db("users").findOne({ id: payload.sub, version: payload.v }));
  if (!u) return void res.status(401).json({ error: "Sign in required" });
  res.locals.user = u;
  next();
};
export const admin: RequestHandler = (_, res, next) => {
  if (res.locals.user.role === "admin") next();
  else res.status(403).json({ error: "Admin only" });
};
export function accounts(app: Express) {
  const sessionFor = (u: any) => ({
    token: jwt.sign({ sub: u.id, v: u.version }, env.JWT_SECRET!, {
      expiresIn: "7d",
    }),
    user: identity(u),
  });
  app.post("/api/auth/google", async (req, res) => {
    if (!firebaseConfig())
      return res.status(503).json({ error: "Google sign-in is unavailable" });
    if (!(await limit("auth:" + req.ip, 20, 60000))) return res.sendStatus(429);
    const profile = await googleIdentity(req.body?.credential);
    if (!profile)
      return res
        .status(401)
        .json({ error: "Google sign-in could not be verified. Try again." });
    const users = db("users");
    let u = await users.findOne({ googleSub: profile.googleSub });
    if (!u) {
      if (await users.findOne({ email: profile.email }))
        return res.status(409).json({
          error: "Account already exists. Use your original sign-in method.",
        });
      u = { ...profile, id: crypto.randomUUID(), role: "fan", version: 0 };
      await users.insertOne(u);
    }
    res.json(sessionFor(u));
  });
  for (const route of ["signup", "login"])
    app.post("/api/auth/" + route, async (req, res) => {
      if (!(await limit("auth:" + req.ip, 20, 60000)))
        return res.sendStatus(429);
      const data = credentials.parse(req.body);
      const u =
        route === "signup"
          ? await register(req.body)
          : await db("users").findOne({ email: data.email });
      if (
        !u ||
        (route === "login" &&
          (!u.hash || !(await bcrypt.compare(data.password, u.hash))))
      )
        return res.status(401).json({ error: "Invalid credentials" });
      res.json(sessionFor(u));
    });
  app.post("/api/auth/logout", auth, async (_, res) => {
    await db("users").updateOne(
      { id: res.locals.user.id },
      { $inc: { version: 1 } },
    );
    res.sendStatus(204);
  });
  app.delete("/api/profile", auth, async (req, res) => {
    const u = res.locals.user;
    if (!(await limit("delete:" + u.id, 5, 60000))) return res.sendStatus(429);
    if (u.googleSub) {
      const profile = await googleIdentity(req.body?.credential);
      if (profile?.googleSub !== u.googleSub)
        return res
          .status(401)
          .json({ error: "Confirm with the same Google account." });
    } else {
      const pass = credentials.shape.password.parse(req.body?.password);
      if (!(await bcrypt.compare(pass, u.hash)))
        return res.status(401).json({ error: "Incorrect password" });
    }
    await mongoose.connection.transaction(async (session) => {
      await db("users").deleteOne({ id: u.id }, { session });
      for (const table of [
        "push",
        "picks",
        "calls",
        "fixturePicks",
        "chat",
        "outbox",
      ])
        await db(table).deleteMany({ user: u.id }, { session });
    });
    res.sendStatus(204);
  });
  app.get("/api/profile", auth, (_, res) =>
    res.json({ ...identity(res.locals.user), ...res.locals.user.preferences }),
  );
  app.put("/api/profile", auth, async (req, res) => {
    const preferences = z
      .object({
        language: z.enum(languages),
        teams: z.string().max(200),
        low: z.boolean(),
      })
      .parse(req.body);
    await db("users").updateOne(
      { id: res.locals.user.id },
      { $set: { preferences } },
    );
    res.json(preferences);
  });
}
