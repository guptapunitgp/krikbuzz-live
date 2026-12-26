import { defineConfig } from "vitest/config";
import { randomBytes } from "node:crypto";
export default defineConfig({
  test: {
    include: ["server/tests/**/*.test.ts"],
    env: {
      MONGO_URI: "mongodb://127.0.0.1:27191/krikbuzz?replicaSet=rs0",
      REDIS_URL:
        process.env.TEST_REDIS === "1" ? "redis://127.0.0.1:16381" : "",
      JWT_SECRET: randomBytes(48).toString("hex"),
      ORIGIN: "http://127.0.0.1:4110",
      KRIKBUZZ_LOCAL: "",
      GEMINI_API_KEY: "",
      OLLAMA_MODEL: "",
      CRICKET_KEY: "",
      VAPID_PRIVATE: "",
      FIREBASE_PROJECT_ID: "",
      ARCHIVE_ZIP: ".local/unused-test-archive.zip",
    },
  },
});
