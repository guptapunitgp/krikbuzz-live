import { archiveRows, unpack } from "../server/cricket/archive";
import mongoose from "mongoose";
import { db, env } from "../server/infra/db";
import { createHash } from "node:crypto";
import { writeSync, openSync, closeSync, readFileSync } from "node:fs";
const bson = mongoose.mongo.BSON;
const target = ".local/compact.bson";
const hash = (data: any) => createHash("sha256").update(data).digest("hex");
if (process.argv[2] === "prepare") {
  const fd = openSync(target, "w");
  let count = 0,
    size = 0,
    innings = 0,
    balls = 0;
  try {
    for (const row of archiveRows(process.argv[3] || ".local/all.zip", true)) {
      const data = bson.serialize(row);
      const full = unpack(bson.deserialize(data));
      innings += full.innings.length;
      for (const i of full.innings)
        for (const o of i.overs || []) balls += o.deliveries.length;
      size += data.length;
      writeSync(fd, data);
      if (++count % 2000 === 0) console.log(count, size);
    }
    console.log({ count, size, innings, balls });
  } finally {
    closeSync(fd);
  }
} else if (["upload", "verify"].includes(process.argv[2])) {
  const bytes = readFileSync(target);
  if (
    bytes.length > 300 * 1024 * 1024 ||
    !env.MONGO_URI?.startsWith("mongodb+srv://")
  )
    throw Error("Check target and capacity");
  await mongoose.connect(env.MONGO_URI);
  try {
    const stats = await mongoose.connection.db!.stats();
    if (
      stats.dataSize + stats.indexSize + bytes.length > 420 * 1024 * 1024 &&
      process.argv[2] === "upload"
    )
      throw Error("Insufficient headroom");
    const collection = db("archive");
    const checks = new Map<string, string>();
    let batch: any[] = [];
    async function commit() {
      if (!batch.length) return;
      await collection.bulkWrite(batch, { ordered: false });
      batch = [];
    }
    for (let offset = 0; offset < bytes.length;) {
      const length = bytes.readInt32LE(offset);
      if (length <= 4 || offset + length > bytes.length)
        throw Error("Invalid record");
      const row = bson.deserialize(bytes.subarray(offset, offset + length));
      offset += length;
      checks.set(row.file, hash(row.packed.buffer));
      if (process.argv[2] === "upload") {
        batch.push({
          updateOne: {
            filter: { file: row.file },
            update: { $setOnInsert: row },
            upsert: true,
          },
        });
        if (batch.length === 150) await commit();
      }
      if (checks.size % 2000 === 0) console.log(checks.size);
    }
    await commit();
    const count = checks.size;
    for await (const r of collection
      .find(
        { packed: { $exists: true } },
        { projection: { file: 1, packed: 1 } },
      )
      .batchSize(400)) {
      if (checks.get(r.file) === hash(r.packed.buffer)) checks.delete(r.file);
    }
    console.log({ count, missingOrChanged: checks.size });
    if (checks.size) process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
} else throw Error("Choose prepare, upload or verify");
