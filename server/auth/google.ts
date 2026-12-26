import { initializeApp, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { createHash } from "node:crypto";
import { z } from "zod";
import { db, env } from "../infra/db";

export function firebaseConfig() {
  const {
    FIREBASE_PROJECT_ID: projectId,
    FIREBASE_APP_ID: appId,
    FIREBASE_API_KEY: apiKey,
  } = env;
  if (
    !projectId ||
    !apiKey ||
    !appId ||
    !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId) ||
    env.FIREBASE_AUTH_EMULATOR_HOST
  )
    return null;
  return {
    projectId,
    appId,
    apiKey,
    authDomain: projectId + ".firebaseapp.com",
  };
}
export async function googleIdentity(input: unknown) {
  const config = firebaseConfig();
  if (!config) return null;
  const idToken = z.string().min(1).max(8192).parse(input);
  const app =
    getApps().find((a) => a.name === config.projectId) ??
    initializeApp({ projectId: config.projectId }, config.projectId);
  const claims = await getAuth(app)
    .verifyIdToken(idToken)
    .catch(() => null);
  if (
    !claims ||
    claims.firebase?.sign_in_provider !== "google.com" ||
    !claims.email_verified ||
    !claims.email ||
    !claims.uid ||
    !Number.isFinite(claims.auth_time) ||
    Math.abs(Date.now() / 1000 - claims.auth_time) > 300
  )
    return null;
  const email = z.email().parse(claims.email.toLowerCase());
  const key = createHash("sha256").update(idToken).digest("hex");
  try {
    await db("firebaseExchanges").insertOne({
      _id: key,
      expires: new Date(claims.exp * 1000),
    });
  } catch (e: any) {
    if (e.code === 11000) return null;
    throw e;
  }
  return {
    googleSub: config.projectId + "/" + claims.uid,
    email,
    name: (String(claims.name || "").trim() || email.split("@")[0]).slice(
      0,
      40,
    ),
  };
}
