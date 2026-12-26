import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
const browser = await chromium.launch({ channel: "chrome" });
const dir = "client/public/recaps";
await mkdir(dir, { recursive: true });
try {
  const library = await Promise.all(
    ["1415755", "1473511", "1455615"].map(async (id) => {
      const m = await (
        await fetch(
          (process.env.TEST_ORIGIN || "http://127.0.0.1:4110") +
            "/api/archive/" +
            id +
            ".json",
        )
      ).json();
      const frames = m.innings.flatMap((i, n) => {
        let runs = 0,
          w = 0;
        const points = i.overs.map((o) => {
          for (const d of o.deliveries) {
            runs += d.runs.total;
            w += (d.wickets || []).filter(
              (k) => k.kind !== "retired hurt",
            ).length;
          }
          return { runs, w };
        });
        return [0.33, 0.66, 1].map((p) => ({
          team: i.team,
          n: n + 1,
          points: points.slice(0, Math.ceil(points.length * p)),
          max: runs,
          overs: points.length,
        }));
      });
      const meta = {
        id,
        series: m.series,
        date: m.date,
        title: m.teams.join(" vs "),
        result: m.result,
      };
      const page = await browser.newPage();
      const data = await page.evaluate(
        async ({ frames, meta }) => {
          const canvas = document.createElement("canvas");
          canvas.width = 960;
          canvas.height = 540;
          const c = canvas.getContext("2d");
          const label = (t, x, y, size, color = "#fff", max = 850) => {
            c.fillStyle = color;
            c.font = "bold " + size + "px Arial";
            c.fillText(t, x, y, max);
          };
          const stream = canvas.captureStream(24);
          const rec = new MediaRecorder(stream, {
            mimeType: "video/webm;codecs=vp8",
            videoBitsPerSecond: 1050000,
          });
          const chunks = [];
          rec.ondataavailable = (e) => chunks.push(e.data);
          const done = new Promise((r) => (rec.onstop = r));
          rec.start();
          const start = performance.now();
          while (true) {
            const elapsed = (performance.now() - start) / 2000,
              idx = Math.min(frames.length - 1, Math.floor(elapsed));
            const f = frames[idx],
              points = f.points,
              last = points.at(-1);
            const g = c.createLinearGradient(0, 0, 960, 540);
            g.addColorStop(0, "#073b33");
            g.addColorStop(1, "#011016");
            c.fillStyle = g;
            c.fillRect(0, 0, 960, 540);
            const mint = "#51ffa8";
            label("Krikbuzz Live    /    INNINGS " + f.n, 48, 55, 24, mint);
            label(meta.date, 760, 55, 23);
            label(f.team, 48, 126, 45, "white", 630);
            label(last.runs + "/" + last.w, 725, 126, 50, mint);
            label(meta.series, 48, 165, 23, "#aed6d0");
            for (let y = 212; y <= 392; y += 60) {
              c.fillStyle = "#ffffff20";
              c.fillRect(48, y, 860, 1);
            }
            c.strokeStyle = mint;
            c.lineWidth = 5;
            c.beginPath();
            c.moveTo(48, 392);
            const prev = frames[idx - 1],
              base = prev?.n === f.n ? prev.points.length : 0;
            const count = Math.min(
              points.length,
              base + Math.ceil((points.length - base) * (elapsed - idx) * 1.6),
            );
            points
              .slice(0, count)
              .forEach((p, i) =>
                c.lineTo(
                  48 + (860 * (i + 1)) / f.overs,
                  392 - (180 * p.runs) / f.max,
                ),
              );
            c.stroke();
            label(
              points.length === f.overs
                ? "End of innings"
                : "After " + points.length + " overs",
              48,
              435,
              23,
            );
            label("Runs by over", 750, 435, 22, mint);
            label(
              idx === frames.length - 1 ? meta.result : meta.title,
              48,
              502,
              29,
            );
            c.fillStyle = mint;
            c.fillRect(0, 534, (960 * elapsed) / frames.length, 6);
            if (elapsed >= frames.length) break;
            await new Promise((r) => setTimeout(r, 40));
          }
          rec.stop();
          await done;
          return await new Promise((r) => {
            const reader = new FileReader();
            reader.onload = () => r(reader.result.split(",")[1]);
            reader.readAsDataURL(new Blob(chunks));
          });
        },
        { frames, meta },
      );
      await page.close();
      await writeFile(dir + "/" + id + ".webm", Buffer.from(data, "base64"));
      return meta;
    }),
  );
  await writeFile(dir + "/index.json", JSON.stringify(library, null, 2));
  console.log(library);
} finally {
  await browser.close();
}
