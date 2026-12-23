import { generateVAPIDKeys } from "web-push";
import { appendFileSync } from "node:fs";
process.loadEnvFile();
if (process.env.VAPID_PUBLIC || process.env.VAPID_PRIVATE)
  throw Error("Existing keys preserved");
const { publicKey, privateKey } = generateVAPIDKeys();
appendFileSync(
  ".env",
  "\nVAPID_PUBLIC=" + publicKey + "\nVAPID_PRIVATE=" + privateKey + "\n",
);
console.log("VAPID pair saved privately. Set VAPID_CONTACT before use.");
