// Local review page for the topic bank: every ayah (text + tafsir + recitation) with an approval checkbox.
// Saving writes only the `approved` flags back to data/topics.json.
// Binds to 127.0.0.1 only.
import { spawn } from "node:child_process";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { z } from "zod";
import config from "../../data/config.json";
import { CACHE_DIR, fetchAyah, type FetchedPassage } from "../pipeline/fetchAyah.js";
import { loadTopics, saveTopics, type Topic } from "../pipeline/topics.js";

const HOST = "127.0.0.1";
const FIRST_PORT = 4517;
const FONT_FILE = path.resolve("public/fonts/UthmanicHafs1Ver18.ttf");
const TAJAWAL_DIR = path.resolve("node_modules/@fontsource/tajawal");

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const arabicDigits = new Intl.NumberFormat("ar-u-nu-arab");

function renderTopic(t: Topic, p: FetchedPassage): string {
  const shared = new Set(p.ayat.map((a) => a.tafsir.trim())).size < p.ayat.length;
  const ayat = p.ayat
    .map((a) => {
      const audioSrc = `/audio/${encodeURIComponent(config.reciter.everyayahFolder)}/${a.surahNumber}-${a.numberInSurah}.mp3`;
      return `
        <div class="ayah">
          <div class="ayah-meta">${esc(a.surahName)} · الآية ${arabicDigits.format(a.numberInSurah)}</div>
          <div class="ayah-text">${esc(a.text)}</div>
          <audio controls preload="none" src="${audioSrc}"></audio>
          <div class="muted">${esc(p.reciterName)} · ${a.audioDurationSec.toFixed(1)} ث</div>
        </div>`;
    })
    .join("");
  return `
    <section class="card" id="${esc(t.id)}">
      <label class="approve">
        <input type="checkbox" name="${esc(t.id)}" ${t.approved ? "checked" : ""} />
        <span>موافق</span>
      </label>
      <h2>${esc(t.topic)}</h2>
      <div class="muted"><code>${esc(t.id)}</code> · <code dir="ltr">${esc(t.ref)}</code></div>
      <ul class="situations">${t.situations.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>
      ${ayat}
      <div class="tafsir">
        <div class="tafsir-label">المعنى — التفسير الميسر</div>
        ${shared ? `<div class="note">التفسير الميسر بيجمع هالآيات بنص واحد، فبينعرض مرة وحدة.</div>` : ""}
        <p>${esc(p.tafsir)}</p>
      </div>
    </section>`;
}

function renderPage(topics: Topic[], passages: Map<string, FetchedPassage>): string {
  const approved = topics.filter((t) => t.approved).length;
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>مراجعة بنك المواضيع</title>
<link rel="stylesheet" href="/tajawal/400.css" />
<link rel="stylesheet" href="/tajawal/700.css" />
<style>
  @font-face { font-family: "KFGQPC Hafs"; src: url("/fonts/UthmanicHafs1Ver18.ttf") format("truetype"); }
  :root { --bg: #F4F1EA; --card: #FFFFFF; --ink: #1C2824; --muted: #6E7D76; --accent: #2E7D5B; --paper: #FBF6EA; --gold: #C9A75A; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--ink); font-family: "Tajawal", sans-serif; font-size: 17px; line-height: 1.6; }
  header { position: sticky; top: 0; z-index: 2; background: #23443A; color: #F3F7F1; padding: 14px 16px; display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
  header h1 { margin: 0; font-size: 20px; flex: 1; min-width: 200px; }
  header button { font: inherit; font-weight: 700; background: #F3F7F1; color: #23443A; border: 0; border-radius: 10px; padding: 8px 18px; cursor: pointer; }
  header button:disabled { opacity: .6; cursor: default; }
  #status { font-size: 15px; opacity: .9; }
  main { max-width: 820px; margin: 0 auto; padding: 16px; display: grid; gap: 16px; }
  .card { background: var(--card); border-radius: 16px; padding: 18px; position: relative; box-shadow: 0 1px 4px rgba(0,0,0,.06); }
  .card:has(input:checked) { outline: 3px solid var(--accent); }
  h2 { margin: 0 0 2px; font-size: 21px; padding-left: 110px; }
  .approve { position: absolute; top: 16px; left: 16px; display: flex; gap: 8px; align-items: center; font-weight: 700; cursor: pointer; background: var(--bg); padding: 6px 12px; border-radius: 10px; }
  .approve input { width: 20px; height: 20px; accent-color: var(--accent); }
  .muted { color: var(--muted); font-size: 14px; }
  code { font-size: 13px; }
  .situations { margin: 8px 0 12px; padding-inline-start: 20px; color: var(--muted); }
  .ayah { background: var(--paper); border: 2px solid var(--gold); border-radius: 12px; padding: 14px; margin-bottom: 10px; }
  .ayah-meta { font-weight: 700; font-size: 15px; margin-bottom: 4px; }
  .ayah-text { font-family: "KFGQPC Hafs", serif; font-size: 30px; line-height: 2; text-align: center; margin: 6px 0 10px; }
  audio { width: 100%; }
  .tafsir { border-inline-start: 4px solid var(--accent); padding-inline-start: 12px; margin-top: 8px; }
  .tafsir-label { font-weight: 700; color: var(--accent); }
  .tafsir p { margin: 4px 0 0; }
  .note { font-size: 14px; color: #8A5A00; background: #FFF4DA; border-radius: 8px; padding: 4px 8px; margin: 4px 0; display: inline-block; }
</style>
</head>
<body>
<header>
  <h1>مراجعة بنك المواضيع</h1>
  <span id="status">موافق عليها: <b id="count">${approved}</b> من ${topics.length}</span>
  <button id="save" type="button">حفظ</button>
</header>
<main>
${topics.map((t) => renderTopic(t, passages.get(t.id)!)).join("\n")}
</main>
<script>
  const boxes = () => [...document.querySelectorAll('.approve input')];
  const count = document.getElementById('count');
  const status = document.getElementById('status');
  const save = document.getElementById('save');
  let dirty = false;
  const refresh = () => { count.textContent = boxes().filter(b => b.checked).length; };
  document.addEventListener('change', (e) => { if (e.target.matches('.approve input')) { dirty = true; refresh(); } });
  save.addEventListener('click', async () => {
    save.disabled = true;
    const approved = Object.fromEntries(boxes().map(b => [b.name, b.checked]));
    try {
      const res = await fetch('/api/approvals', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ approved }) });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || res.status);
      dirty = false;
      status.innerHTML = 'انحفظ ✓ — موافق عليها: <b id="count">' + body.approved + '</b> من ' + body.total;
    } catch (err) {
      status.textContent = 'ما انحفظ: ' + err.message;
    } finally {
      save.disabled = false;
    }
  });
  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
</script>
</body>
</html>`;
}

const approvalsSchema = z.object({ approved: z.record(z.string(), z.boolean()) });

async function readBody(req: http.IncomingMessage, limit = 64 * 1024): Promise<string> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > limit) throw new Error("Body too large");
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks).toString("utf8");
}

/** Serves a file with basic Range support (Safari needs it for <audio>). */
async function sendFile(req: http.IncomingMessage, res: http.ServerResponse, file: string, type: string) {
  let size: number;
  try {
    size = (await stat(file)).size;
  } catch {
    res.writeHead(404).end("Not found");
    return;
  }
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start > end || start >= size) {
      res.writeHead(416, { "Content-Range": `bytes */${size}` }).end();
      return;
    }
    res.writeHead(206, {
      "Content-Type": type,
      "Content-Length": end - start + 1,
      "Content-Range": `bytes ${start}-${end}/${size}`,
      "Accept-Ranges": "bytes",
    });
    createReadStream(file, { start, end }).pipe(res);
    return;
  }
  res.writeHead(200, { "Content-Type": type, "Content-Length": size, "Accept-Ranges": "bytes" });
  createReadStream(file).pipe(res);
}

function listen(server: http.Server, port: number, attempts = 10): Promise<number> {
  return new Promise((resolve, reject) => {
    server.once("error", (err: NodeJS.ErrnoException) => {
      if (err.code === "EADDRINUSE" && attempts > 1) resolve(listen(server, port + 1, attempts - 1));
      else reject(err);
    });
    server.listen(port, HOST, () => resolve(port));
  });
}

async function main() {
  const topics = await loadTopics();
  const passages = new Map<string, FetchedPassage>();
  console.log(`Fetching ${topics.length} topics (cached after the first run)…`);
  for (const t of topics) {
    passages.set(t.id, await fetchAyah(t.ref, { reciter: config.reciter }));
    process.stdout.write(".");
  }
  process.stdout.write("\n");

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", `http://${HOST}`);
      if (req.method === "GET" && url.pathname === "/") {
        const current = await loadTopics(); // reflect the file as it is now
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(renderPage(current, passages));
        return;
      }
      if (req.method === "POST" && url.pathname === "/api/approvals") {
        const { approved } = approvalsSchema.parse(JSON.parse(await readBody(req)));
        const current = await loadTopics();
        const known = new Set(current.map((t) => t.id));
        const unknown = Object.keys(approved).filter((id) => !known.has(id));
        if (unknown.length > 0) throw new Error(`Unknown topic ids: ${unknown.join(", ")}`);
        // Only the approved flag changes; every other field is kept as it is in the file.
        const updated = current.map((t) => (t.id in approved ? { ...t, approved: approved[t.id]! } : t));
        await saveTopics(updated);
        const count = updated.filter((t) => t.approved).length;
        console.log(`Saved approvals: ${count}/${updated.length}`);
        res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ approved: count, total: updated.length }));
        return;
      }
      if (url.pathname === "/favicon.ico") {
        res.writeHead(204).end();
        return;
      }
      if (req.method === "GET" && url.pathname === "/fonts/UthmanicHafs1Ver18.ttf") {
        await sendFile(req, res, FONT_FILE, "font/ttf");
        return;
      }
      const tajawal = /^\/tajawal\/((?:\d{3})\.css|files\/tajawal-(?:arabic|latin)-\d{3}-normal\.woff2?)$/.exec(url.pathname);
      if (req.method === "GET" && tajawal) {
        const rel = tajawal[1]!;
        const type = rel.endsWith(".css") ? "text/css" : rel.endsWith(".woff2") ? "font/woff2" : "font/woff";
        await sendFile(req, res, path.join(TAJAWAL_DIR, rel), type);
        return;
      }
      const audio = /^\/audio\/([A-Za-z0-9_-]+)\/(\d{1,3}-\d{1,3})\.mp3$/.exec(url.pathname);
      if (req.method === "GET" && audio) {
        await sendFile(req, res, path.join(CACHE_DIR, "audio", audio[1]!, `${audio[2]}.mp3`), "audio/mpeg");
        return;
      }
      res.writeHead(404).end("Not found");
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      res.writeHead(400, { "Content-Type": "application/json" }).end(JSON.stringify({ error: message }));
    }
  });

  const port = await listen(server, FIRST_PORT);
  const address = `http://${HOST}:${port}/`;
  console.log(`Review page: ${address}  (Ctrl+C to stop)`);
  if (!process.argv.includes("--no-open") && process.platform === "darwin") {
    spawn("open", [address], { stdio: "ignore", detached: true }).unref();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
