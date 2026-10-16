import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import type { GenerateRequest, ServerEvent, SettingsUpdate } from "../../shared/types";
import { enhancePrompt, estimateCost } from "./assist";
import { HOST, MEDIA_DIR, PORT, UPLOAD_DIR, WEB_DIST, getSettings, onSettingsChange, publicSettings, updateSettings } from "./config";
import { fileSizes, findCatalogFile, getCatalog, refreshCatalog } from "./local/catalog";
import { cancelDownload, clearFinished, listDownloads, startDownload } from "./local/downloads";
import { configureRouter } from "./engines/router";
import { toFriendlyError } from "./errors";
import { subscribe } from "./events";
import { cancelGeneration, RequestError, resumeActive, retryGeneration, startGeneration } from "./generate";
import { invalidateModelCache } from "./local/comfyui";
import { mp4Size } from "./media";
import { listModels, reloadWorkflowModels } from "./models/registry";
import { safeJoin, serveFile } from "./static";
import { getStatus } from "./status";
import { store } from "./store";
import { saveUpload, uploadFromMedia } from "./uploads";

const app = new Hono();

app.onError((err, c) => {
  const status = err instanceof RequestError ? 400 : 500;
  if (status === 500) console.error("[api]", err);
  return c.json({ error: err.message || "Unexpected error" }, status);
});

// Only accept browser requests from our own origin (blocks drive-by CSRF against localhost).
app.use("/api/*", async (c, next) => {
  const origin = c.req.header("origin");
  if (origin && c.req.method !== "GET") {
    const host = c.req.header("host");
    let ok = false;
    try {
      ok = new URL(origin).host === host || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
    } catch {
      ok = false;
    }
    if (!ok) return c.json({ error: "Cross-origin request blocked" }, 403);
  }
  await next();
});

// ------------------------------------------------------------------ status & settings

app.get("/api/status", async (c) => c.json(await getStatus({ startProxy: c.req.query("start") === "1" })));

app.get("/api/settings", (c) => c.json(publicSettings()));

app.put("/api/settings", async (c) => {
  const body = (await c.req.json()) as SettingsUpdate;
  try {
    await updateSettings(body);
  } catch (err) {
    throw new RequestError((err as Error).message);
  }
  return c.json(publicSettings());
});

app.get("/api/models", async (c) => c.json(await listModels()));

app.post("/api/models/refresh", async (c) => {
  invalidateModelCache();
  reloadWorkflowModels();
  return c.json(await listModels());
});

// ------------------------------------------------------------------ uploads

app.post("/api/uploads", async (c) => {
  const form = await c.req.parseBody();
  const file = form.file;
  if (!(file instanceof File)) throw new RequestError("Send the image as multipart field `file`.");
  try {
    return c.json(await saveUpload(new Uint8Array(await file.arrayBuffer()), file.name));
  } catch (err) {
    throw new RequestError((err as Error).message);
  }
});

/** Turns a generated image into an upload so it can be reused as a frame or reference. */
app.post("/api/uploads/from-generation", async (c) => {
  const { generationId, index = 0 } = (await c.req.json()) as { generationId: string; index?: number };
  const gen = store.get(generationId);
  const out = gen?.outputs[index];
  if (!gen || !out || out.type !== "image") throw new RequestError("That image is not available.");
  const path = safeJoin(MEDIA_DIR, out.url.replace(/^\/media\//, ""));
  if (!path || !existsSync(path)) throw new RequestError("That image file is missing.");
  return c.json(await uploadFromMedia(path));
});

// ------------------------------------------------------------------ generations

app.post("/api/generate", async (c) => {
  const req = (await c.req.json()) as GenerateRequest;
  if (!req?.modelId) throw new RequestError("Pick a model.");
  const generations = await startGeneration(req);
  return c.json({ generations });
});

app.post("/api/estimate", async (c) => {
  const req = (await c.req.json()) as GenerateRequest;
  return c.json({ estimate: await estimateCost(req) });
});

app.post("/api/enhance", async (c) => {
  const { prompt, kind } = (await c.req.json()) as { prompt: string; kind: "image" | "video" };
  if (!prompt?.trim()) throw new RequestError("Write a prompt first.");
  try {
    return c.json({ prompt: await enhancePrompt(prompt.trim(), kind === "video" ? "video" : "image") });
  } catch (err) {
    const friendly = toFriendlyError(err);
    throw new RequestError(friendly.hint ? `${friendly.message} ${friendly.hint}` : friendly.message);
  }
});

app.get("/api/generations", (c) => {
  const kind = c.req.query("kind");
  const items = store.list({
    kind: kind === "image" || kind === "video" ? kind : undefined,
    favorite: c.req.query("favorite") === "1",
    q: c.req.query("q") || undefined,
    before: c.req.query("before") ? Number(c.req.query("before")) : undefined,
    limit: Math.min(200, Number(c.req.query("limit") || 60)),
  });
  return c.json({ items });
});

app.get("/api/generations/:id", (c) => {
  const gen = store.get(c.req.param("id"));
  return gen ? c.json(gen) : c.json({ error: "Not found" }, 404);
});

app.post("/api/generations/:id/cancel", async (c) => {
  const gen = await cancelGeneration(c.req.param("id"));
  return gen ? c.json(gen) : c.json({ error: "Not found" }, 404);
});

app.post("/api/generations/:id/retry", async (c) => c.json({ generations: await retryGeneration(c.req.param("id")) }));

app.post("/api/generations/:id/favorite", async (c) => {
  const id = c.req.param("id");
  const gen = store.get(id);
  if (!gen) return c.json({ error: "Not found" }, 404);
  return c.json(store.update(id, { favorite: !gen.favorite }));
});

app.delete("/api/generations/:id", async (c) => {
  const id = c.req.param("id");
  const gen = store.get(id);
  if (gen && (gen.status === "queued" || gen.status === "running")) await cancelGeneration(id);
  return c.json({ ok: store.remove(id) });
});

// ------------------------------------------------------------------ model library

app.get("/api/catalog", async (c) => c.json(await getCatalog()));

app.post("/api/catalog/refresh", async (c) => {
  invalidateModelCache();
  await refreshCatalog(true);
  return c.json(await getCatalog());
});

app.post("/api/catalog/sizes", async (c) => {
  const { urls } = (await c.req.json()) as { urls?: string[] };
  return c.json({ sizes: await fileSizes(Array.isArray(urls) ? urls : []) });
});

/** Template thumbnails, proxied from ComfyUI so they work from any device. */
app.get("/api/catalog/thumb/:file", async (c) => {
  const file = c.req.param("file");
  if (!/^[\w.-]+\.(webp|png|jpg|jpeg|gif|mp4|mp3)$/i.test(file)) return c.notFound();
  const name = file.replace(/\.[^.]+$/, "");
  const ext = file.split(".").pop();
  try {
    const res = await fetch(`${getSettings().comfyuiUrl}/templates/${name}-1.${ext}`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok || !res.body) return c.notFound();
    return new Response(res.body, {
      headers: { "Content-Type": res.headers.get("content-type") ?? "image/webp", "Cache-Control": "public, max-age=86400" },
    });
  } catch {
    return c.notFound();
  }
});

app.get("/api/downloads", (c) => c.json({ jobs: listDownloads() }));

app.post("/api/downloads", async (c) => {
  const { files } = (await c.req.json()) as { files?: { folder: string; name: string }[] };
  if (!Array.isArray(files) || !files.length) throw new RequestError("Choose files to download.");
  const jobs = [];
  for (const f of files.slice(0, 50)) {
    const entry = findCatalogFile(f.folder, f.name);
    if (!entry) throw new RequestError(`${f.name} isn't in the model library.`);
    jobs.push(await startDownload(entry));
  }
  return c.json({ jobs });
});

app.post("/api/downloads/cancel", async (c) => {
  const { id } = (await c.req.json()) as { id: string };
  const job = cancelDownload(id);
  return job ? c.json(job) : c.json({ error: "Not found" }, 404);
});

app.post("/api/downloads/clear", (c) => {
  clearFinished();
  return c.json({ jobs: listDownloads() });
});

// ------------------------------------------------------------------ live updates (SSE)

app.get("/api/events", (c) =>
  streamSSE(c, async (stream) => {
    const queue: ServerEvent[] = [];
    let wake: (() => void) | null = null;
    const unsubscribe = subscribe((event) => {
      queue.push(event);
      wake?.();
    });
    stream.onAbort(() => {
      unsubscribe();
      wake?.();
    });
    await stream.writeSSE({ event: "ready", data: "{}" });
    while (!stream.aborted) {
      if (!queue.length) {
        await new Promise<void>((resolve) => {
          wake = resolve;
          setTimeout(resolve, 15_000); // heartbeat
        });
        wake = null;
      }
      if (stream.aborted) break;
      if (!queue.length) {
        await stream.writeSSE({ event: "ping", data: String(Date.now()) });
        continue;
      }
      const batch = queue.splice(0, queue.length);
      for (const event of batch) await stream.writeSSE({ event: event.type, data: JSON.stringify(event) });
    }
    unsubscribe();
  }),
);

// ------------------------------------------------------------------ files

app.get("/media/*", (c) => {
  const path = safeJoin(MEDIA_DIR, c.req.path.slice("/media/".length));
  return path ? serveFile(c, path, c.req.path.includes("preview-") ? "no-store" : undefined) : c.notFound();
});

app.get("/uploads/*", (c) => {
  const path = safeJoin(UPLOAD_DIR, c.req.path.slice("/uploads/".length));
  return path ? serveFile(c, path) : c.notFound();
});

// Built web app (npm start). In dev, Vite serves the UI and proxies /api here.
app.get("*", (c) => {
  if (!existsSync(WEB_DIST)) {
    return c.text("Comfield API is running. Start the UI with `npm run dev`, or build it with `npm run build`.", 200);
  }
  const rel = c.req.path === "/" ? "index.html" : c.req.path;
  const file = safeJoin(WEB_DIST, rel);
  if (file && existsSync(file) && !file.endsWith(join(WEB_DIST))) {
    return serveFile(c, file, rel.startsWith("/assets/") ? undefined : "no-cache");
  }
  return serveFile(c, join(WEB_DIST, "index.html"), "no-cache"); // SPA fallback
});

// ------------------------------------------------------------------ boot

configureRouter();
onSettingsChange(() => {
  configureRouter();
  invalidateModelCache();
});

/** Fills in dimensions for videos saved before sizes were recorded. */
function backfillVideoSizes(): void {
  for (const gen of store.list()) {
    if (!gen.outputs.some((o) => o.type === "video" && !o.width)) continue;
    const outputs = gen.outputs.map((o) => {
      if (o.type !== "video" || o.width) return o;
      const path = safeJoin(MEDIA_DIR, o.url.replace(/^\/media\//, ""));
      const size = path && existsSync(path) ? mp4Size(new Uint8Array(readFileSync(path))) : undefined;
      return size ? { ...o, ...size } : o;
    });
    store.update(gen.id, { outputs });
  }
}

serve({ fetch: app.fetch, port: PORT, hostname: HOST }, (info) => {
  console.log(`\n  Comfield is running → http://${HOST === "0.0.0.0" ? "localhost" : HOST}:${info.port}\n`);
  backfillVideoSizes();
  resumeActive();
  // Warm up: start comfy-api-proxy in the background if ComfyUI is already running.
  getStatus({ startProxy: true }).catch(() => undefined);
});
