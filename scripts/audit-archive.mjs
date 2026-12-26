import AdmZip from "adm-zip";
import mongoose from "mongoose";
import { isDeepStrictEqual } from "node:util";
import assert from "node:assert/strict";
if (process.getBuiltinModule("fs").existsSync(".env")) process.loadEnvFile();
const zip = new AdmZip(process.argv[2]);
const today = new Date(),
  end = today.toISOString().slice(0, 10);
today.setUTCFullYear(today.getUTCFullYear() - 6);
const start = today.toISOString().slice(0, 10);
await mongoose.connect(process.env.MONGO_URI);
try {
  const archive = mongoose.connection.db.collection("archive");
  const counts = {},
    events = new Set(),
    formats = {},
    expected = new Set(),
    errors = [];
  let innings = 0,
    deliveries = 0,
    first = end,
    last = start,
    unnamed = 0;
  for (const entry of zip.getEntries()) {
    if (!/^\d+\.json$/.test(entry.entryName)) continue;
    const { info } = JSON.parse(entry.getData().toString());
    if (info.dates[0] >= start && info.dates[0] <= end)
      expected.add(entry.entryName);
  }
  const count = expected.size;
  for await (const row of archive
    .find(
      { date: { $gte: start, $lte: end } },
      { projection: { file: 1, info: 1, innings: 1, date: 1, scores: 1 } },
    )
    .batchSize(60)) {
    if (!expected.delete(row.file)) {
      errors.push(row.file);
      continue;
    }
    const source = JSON.parse(zip.readAsText(row.file));
    if (
      !isDeepStrictEqual(source.innings, row.innings) ||
      !isDeepStrictEqual(source.info, row.info) ||
      row.date !== source.info.dates[0]
    )
      errors.push(row.file);
    const year = row.date.slice(0, 4);
    counts[year] = (counts[year] || 0) + 1;
    const { event, season, gender, match_type } = row.info;
    if (event?.name)
      events.add(JSON.stringify([event.name, season, gender, match_type]));
    else unnamed++;
    formats[match_type] = (formats[match_type] || 0) + 1;
    if (row.date < first) first = row.date;
    if (row.date > last) last = row.date;
    innings += row.innings.length;
    for (const i of row.innings)
      for (const o of i.overs || []) deliveries += o.deliveries.length;
  }
  console.log(
    JSON.stringify(
      {
        start,
        end,
        first,
        last,
        count,
        innings,
        deliveries,
        counts,
        formats,
        eventGroups: events.size,
        unnamed,
        missing: expected.size,
        errors: errors.length,
        examples: [...expected, ...errors].slice(0, 5),
      },
      null,
      2,
    ),
  );
  assert.equal(expected.size + errors.length, 0);
} finally {
  await mongoose.disconnect();
}
