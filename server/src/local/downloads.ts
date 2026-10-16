// Downloads model files straight into ComfyUI's model folders, with progress,
// resume (a .part file is kept on failure), cancel, and a free-space check.

import { createWriteStream, existsSync, mkdirSync, renameSync, rmSync, statSync } from "node:fs";
import { statfs } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { once } from "node:events";
import type { DownloadJob } from "../../../shared/types";
import { getHfToken } from "../config";
import { publish } from "../events";
import { downloadDirFor, invalidateModelCache } from "./comfyui";

const MAX_PARALLEL = 2;
const jobs = new Map<string, DownloadJob>();
const controllers = new Map<string, AbortController>();
const queue: string[] = [];
let running = 0;

export function listDownloads(): DownloadJob[] {
  return [...jobs.values()].sort((a, b) => (b.startedAt ?? 0) - (a.startedAt ?? 0));
}

export function activeDownloadIds(): Set<string> {
  return new Set([...jobs.values()].filter((j) => j.status === "queued" || j.status === "downloading").map((j) => j.id));
}

export async function diskInfo(path: string): Promise<{ path: string; free: number; total: number } | undefined> {
  try {
    const s = await statfs(existsSync(path) ? path : dirname(path));
    return { path, free: s.bavail * s.bsize, total: s.blocks * s.bsize };
  } catch {
    return undefined;
  }
}

function emit(job: DownloadJob): void {
  publish({ type: "download", job: { ...job } });
}

/** File names come from the catalog; still refuse anything that could escape the folder. */
export function safeTarget(dir: string, name: string): string | null {
  if (!/\.(safetensors|sft|gguf|pt|pth|bin|ckpt|onnx|json|yaml|txt|model)$/i.test(name)) return null;
  const full = resolve(dir, name);
  return full.startsWith(resolve(dir) + sep) ? full : null;
}

export async function startDownload(file: { folder: string; name: string; url: string }): Promise<DownloadJob> {
  const id = `${file.folder}/${file.name}`;
  const existing = jobs.get(id);
  if (existing && (existing.status === "queued" || existing.status === "downloading")) return existing;
  const job: DownloadJob = { id, folder: file.folder, name: file.name, url: file.url, status: "queued", bytes: 0, total: null, speed: 0 };
  jobs.set(id, job);
  queue.push(id);
  emit(job);
  pump();
  return job;
}

export function cancelDownload(id: string): DownloadJob | undefined {
  const job = jobs.get(id);
  if (!job) return undefined;
  if (job.status === "queued") {
    queue.splice(queue.indexOf(id), 1);
    job.status = "canceled";
    emit(job);
  } else if (job.status === "downloading") {
    job.status = "canceled";
    controllers.get(id)?.abort();
  }
  return job;
}

export function clearFinished(): void {
  for (const [id, job] of jobs) if (job.status === "done" || job.status === "canceled" || job.status === "failed") jobs.delete(id);
}

function pump(): void {
  while (running < MAX_PARALLEL && queue.length) {
    const id = queue.shift()!;
    const job = jobs.get(id);
    if (!job || job.status !== "queued") continue;
    running++;
    run(job).finally(() => {
      running--;
      pump();
    });
  }
}

async function run(job: DownloadJob): Promise<void> {
  const controller = new AbortController();
  controllers.set(job.id, controller);
  let part = "";
  try {
    const dir = await downloadDirFor(job.folder);
    if (!dir) throw Object.assign(new Error(`ComfyUI has no "${job.folder}" folder on this computer.`), { hint: "Update ComfyUI, or download the file manually." });
    mkdirSync(dir, { recursive: true });
    const dest = safeTarget(dir, job.name);
    if (!dest) throw new Error("Refusing an unexpected file name.");
    if (existsSync(dest)) {
      job.status = "done";
      job.finishedAt = Date.now();
      emit(job);
      return;
    }
    mkdirSync(dirname(dest), { recursive: true });
    part = `${dest}.comfield-part`;
    let start = existsSync(part) ? statSync(part).size : 0;

    const headers: Record<string, string> = { "User-Agent": "Comfield" };
    if (start > 0) headers.Range = `bytes=${start}-`;
    const token = getHfToken();
    if (token && new URL(job.url).hostname.endsWith("huggingface.co")) headers.Authorization = `Bearer ${token}`;

    job.status = "downloading";
    job.startedAt = Date.now();
    emit(job);
    const res = await fetch(job.url, { headers, signal: controller.signal, redirect: "follow" });
    if (res.status === 401 || res.status === 403) {
      throw Object.assign(new Error("This model is gated on Hugging Face."), {
        hint: token ? "Accept the model's license on its Hugging Face page, then retry." : "Accept its license on Hugging Face and add a Hugging Face token in Settings.",
      });
    }
    if (res.status === 416 && start > 0) {
      // The part file is already complete.
      renameSync(part, dest);
      job.status = "done";
      job.finishedAt = Date.now();
      emit(job);
      return;
    }
    if (!res.ok || !res.body) throw new Error(`Download failed: HTTP ${res.status}`);
    if (start > 0 && res.status !== 206) start = 0; // server ignored the range: start over
    const length = Number(res.headers.get("content-length") || 0);
    job.total = length ? start + length : null;
    job.bytes = start;

    const disk = await diskInfo(dir);
    if (disk && length && disk.free < length + 512 * 1024 * 1024) {
      throw Object.assign(new Error(`Not enough disk space: ${gb(length)} needed, ${gb(disk.free)} free.`), { hint: "Free up space on that drive, then retry." });
    }

    const out = createWriteStream(part, { flags: start > 0 ? "a" : "w" });
    let lastEmit = 0;
    let windowBytes = 0;
    let windowStart = Date.now();
    try {
      for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
        if (!out.write(chunk)) await once(out, "drain");
        job.bytes += chunk.byteLength;
        windowBytes += chunk.byteLength;
        const now = Date.now();
        if (now - windowStart >= 1000) {
          const instant = (windowBytes * 1000) / (now - windowStart);
          job.speed = job.speed ? job.speed * 0.6 + instant * 0.4 : instant;
          windowBytes = 0;
          windowStart = now;
        }
        if (now - lastEmit > 500) {
          lastEmit = now;
          emit(job);
        }
      }
    } finally {
      out.end();
      await once(out, "close").catch(() => undefined);
    }
    if (job.total && job.bytes < job.total) throw new Error("The download stopped early. Retry to resume.");
    renameSync(part, dest);
    job.status = "done";
    job.speed = 0;
    job.finishedAt = Date.now();
    emit(job);
    invalidateModelCache();
    publish({ type: "models-changed" });
    publish({ type: "catalog-changed" });
  } catch (err) {
    const canceled = job.status === "canceled" || controller.signal.aborted;
    if (canceled) {
      job.status = "canceled";
      if (part) rmSync(part, { force: true });
    } else {
      job.status = "failed";
      job.error = err instanceof Error ? err.message : String(err);
      job.hint = (err as { hint?: string }).hint ?? "Retry to resume where it stopped.";
    }
    job.speed = 0;
    job.finishedAt = Date.now();
    emit(job);
  } finally {
    controllers.delete(job.id);
  }
}

function gb(bytes: number): string {
  return `${(bytes / 1e9).toFixed(1)} GB`;
}

/** Destination path for a file (for showing users where it went). */
export async function destinationFor(folder: string, name: string): Promise<string | null> {
  const dir = await downloadDirFor(folder);
  return dir ? join(dir, name) : null;
}
