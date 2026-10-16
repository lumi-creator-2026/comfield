// Captures documentation screenshots of a running Comfield (npm start) with headless Chrome.
// Usage: node scripts/screenshots.mjs [baseUrl]   (writes docs/screenshots/*.png)
// Set CHROME_PATH if Chrome isn't in a standard location. SHOTS=models,models-detail
// takes only some shots; SHOTS_OUT=dir writes them somewhere else.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = process.env.SHOTS_OUT || join(root, "docs", "screenshots");
const base = process.argv[2] || "http://localhost:5177";
const W = 1440;
const H = 900;

const SHOTS = [
  { file: "image-studio.png", path: "/image" },
  { file: "video-studio.png", path: "/video", js: `document.querySelector('.motion-tile:nth-child(3)')?.click()` },
  { file: "model-picker.png", path: "/video", js: `document.querySelector('aside button[aria-expanded]')?.click()` },
  { file: "library.png", path: "/library" },
  { file: "gear-menu.png", path: "/image", js: `document.querySelector('button[aria-label="Menu"]')?.click()` },
  { file: "guide.png", path: "/image?guide=start" },
  { file: "guide-models.png", path: "/image?guide=models" },
  { file: "viewer.png", path: "/image", js: `document.querySelector('figure button[aria-label^="Open take"]')?.click()` },
  { file: "settings.png", path: "/image", js: `document.querySelector('button[title="Engine status"]')?.click()` },
  { file: "models.png", path: "/models" },
  { file: "models-detail.png", path: "/models?model=z-image-turbo" },
].filter((s) => !process.env.SHOTS || process.env.SHOTS.split(",").includes(s.file.replace(/\.png$/, "")));

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  return candidates.find((p) => existsSync(p));
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => process.env.DEBUG && console.log("[shots]", ...a);

async function cdp(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
  };
  const send = (method, params = {}, timeoutMs = 15000) =>
    new Promise((resolve, reject) => {
      const n = ++id;
      const timer = setTimeout(() => {
        pending.delete(n);
        reject(new Error(`${method} timed out`));
      }, timeoutMs);
      pending.set(n, (m) => {
        clearTimeout(timer);
        m.error ? reject(new Error(m.error.message)) : resolve(m.result);
      });
      ws.send(JSON.stringify({ id: n, method, params }));
    });
  return { send, close: () => ws.close() };
}

async function evaluate(send, expression) {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  return r.result?.value;
}

async function main() {
  const chrome = findChrome();
  if (!chrome) throw new Error("Chrome not found. Set CHROME_PATH.");
  mkdirSync(out, { recursive: true });
  const profile = mkdtempSync(join(tmpdir(), "comfield-shots-"));
  const port = 9300 + Math.floor(Math.random() * 500);
  const proc = spawn(chrome, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, `--window-size=${W},${H}`, "--hide-scrollbars", "about:blank"], {
    stdio: ["ignore", "pipe", "pipe"],
  });
  proc.stdout.resume();
  proc.stderr.resume();
  try {
    let target;
    for (let i = 0; i < 50 && !target; i++) {
      await sleep(200);
      try {
        const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
        target = list.find((t) => t.type === "page");
      } catch {
        /* Chrome still starting */
      }
    }
    if (!target) throw new Error("Chrome did not start.");
    log("connected to", target.url);
    const { send, close } = await cdp(target.webSocketDebuggerUrl);
    await send("Page.enable");
    await send("Runtime.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });

    const take = async (shot) => {
      const w = shot.width ?? W;
      const h = shot.height ?? H;
      await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: shot.width ? 2 : 1, mobile: Boolean(shot.width) });
      log("navigate", shot.path);
      await send("Page.navigate", { url: base + shot.path }, 30000);
      log("navigated");
      // Wait for the studio to finish loading, fonts included.
      for (let i = 0; i < 60; i++) {
        await sleep(250);
        const ready = await evaluate(
          send,
          `!/Loading the studio|Reading the model library/.test(document.body.innerText) && document.fonts.status === 'loaded'`,
        ).catch((e) => (log("eval", e.message), false));
        if (ready) break;
      }
      await sleep(1200);
      if (shot.js) {
        await evaluate(send, shot.js);
        await sleep(900);
      }
      // Let images decode and video posters paint.
      await evaluate(send, `Promise.all([...document.images].map(i => i.decode().catch(() => {})))`).catch(() => undefined);
      await sleep(800);
      const { data } = await send("Page.captureScreenshot", { format: "png" });
      writeFileSync(join(out, shot.file), Buffer.from(data, "base64"));
      console.log("saved", shot.file);
    };
    for (const shot of SHOTS) {
      try {
        await take(shot);
      } catch (err) {
        log("retry", shot.file, err.message);
        await send("Page.navigate", { url: "about:blank" }).catch(() => undefined);
        await sleep(1000);
        await take(shot).catch((e) => console.warn("skipped", shot.file, e.message));
      }
    }
    close();
  } finally {
    proc.kill();
    await sleep(500);
    rmSync(profile, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
