import { randomBytes, randomUUID } from "node:crypto";

const root = "http://127.0.0.1:4110/api/";
const options = { redirect: "error", signal: AbortSignal.timeout(15000) };
const health = await (await fetch(root + "health", options)).json();
if (!health.local || health.app !== "krikbuzz")
  throw Error("Start the local app with npm run dev first.");

const email = randomUUID() + "@example.com";
const password = randomBytes(24).toString("base64url");
const headers = { "Content-Type": "application/json" };
async function post(path, data) {
  const res = await fetch(root + "auth/" + path, {
    ...options,
    method: "POST",
    headers,
    body: JSON.stringify(data),
  });
  if (!res.ok) throw Error("Local " + path + " failed with HTTP " + res.status);
  return res.json();
}
const account = await post("signup", {
  name: "Local reviewer",
  email,
  password,
});
if (process.argv.includes("--check")) {
  try {
    const login = await post("login", { email, password });
    if (login.user.id !== account.user.id || login.user.role !== "fan")
      throw Error("Unexpected account");
  } finally {
    const removed = await fetch(root + "profile", {
      ...options,
      method: "DELETE",
      body: JSON.stringify({ password }),
      headers: { ...headers, Authorization: "Bearer " + account.token },
    });
    if (removed.status !== 204) throw Error("Test cleanup failed");
  }
  console.log("Local signup, login and cleanup passed.");
} else {
  console.log("Local fan login for http://localhost:4110 only");
  console.log("Email", email);
  console.log("Password", password);
  console.log("Remove this account in Profile after testing.");
}
