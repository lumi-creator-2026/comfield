// Talks to the local ComfyUI (health, installed model files) and manages the
// comfy-api-proxy process that exposes Comfy API v2 in front of it, so the
// official Comfy SDK can run workflows against your own GPU.

import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { basename, delimiter, dirname, join } from "node:path";
import { DATA_DIR, ROOT_DIR, getSettings, updateSettings } from "../config";

const isWin = process.platform === "win32";

async function fetchJson<T>(url: string, timeoutMs = 2500): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

export interface ComfyUIStatus {
  ok: boolean;
  version?: string;
  device?: string;
  vram?: number;
  message?: string;
}

interface SystemStats {
  system?: { comfyui_version?: string };
  devices?: { name?: string; vram_total?: number }[];
}

// Comfy Desktop and ComfyUI use 8188 by default; some Desktop builds use 8000.
const DEFAULT_PORTS = ["8188", "8000"];
let lastProbe = 0;

export async function comfyuiStatus(): Promise<ComfyUIStatus> {
  const { comfyuiUrl } = getSettings();
  try {
    return describe(await fetchJson<SystemStats>(`${comfyuiUrl}/system_stats`));
  } catch (err) {
    const found = await discoverComfyUI(comfyuiUrl);
    if (found) {
      await updateSettings({ comfyuiUrl: found.url });
      console.log(`[comfyui] found ComfyUI at ${found.url}`);
      return describe(found.stats);
    }
    return { ok: false, message: `ComfyUI is not reachable at ${comfyuiUrl} (${(err as Error).message}). Start Comfy Desktop or ComfyUI.` };
  }
}

function describe(stats: SystemStats): ComfyUIStatus {
  if (!stats || typeof stats !== "object" || !("system" in stats || "devices" in stats)) throw new Error("not a ComfyUI server");
  const dev = stats.devices?.[0];
  return {
    ok: true,
    version: stats.system?.comfyui_version,
    device: dev?.name?.replace(/^cuda:\d+\s*/, "").replace(/\s*:\s*cudaMallocAsync$/, ""),
    vram: dev?.vram_total,
  };
}

/** Looks for ComfyUI on the usual local ports when the configured address doesn't answer. */
async function discoverComfyUI(current: string): Promise<{ url: string; stats: SystemStats } | null> {
  const u = new URL(current);
  if (!["127.0.0.1", "localhost"].includes(u.hostname) || Date.now() - lastProbe < 10_000) return null;
  lastProbe = Date.now();
  for (const port of DEFAULT_PORTS) {
    if (port === u.port) continue;
    const url = `http://127.0.0.1:${port}`;
    try {
      const stats = await fetchJson<SystemStats>(`${url}/system_stats`, 1500);
      describe(stats);
      return { url, stats };
    } catch {
      /* not ComfyUI */
    }
  }
  return null;
}

// ------------------------------------------------------------ model inventory

const folderCache = new Map<string, { at: number; files: Set<string> }>();

/** Basenames of the model files ComfyUI can see in a model folder (cached briefly). */
export async function modelFiles(folder: string): Promise<Set<string> | null> {
  const cached = folderCache.get(folder);
  if (cached && Date.now() - cached.at < 30_000) return cached.files;
  try {
    const { comfyuiUrl } = getSettings();
    const list = await fetchJson<string[]>(`${comfyuiUrl}/models/${encodeURIComponent(folder)}`);
    const files = new Set(list.map((f) => f.split(/[\\/]/).pop()!.toLowerCase()));
    folderCache.set(folder, { at: Date.now(), files });
    return files;
  } catch {
    return null;
  }
}

export async function missingModelFiles(required: { folder: string; file: string; url?: string }[]) {
  const missing: { folder: string; file: string; url?: string }[] = [];
  for (const m of required) {
    const files = await modelFiles(m.folder);
    if (!files) return null; // ComfyUI unreachable: unknown
    if (!files.has(m.file.split(/[\\/]/).pop()!.toLowerCase())) missing.push(m);
  }
  return missing;
}

export function invalidateModelCache(): void {
  folderCache.clear();
}

// ------------------------------------------------------------ model folders on disk

let pathsCache: { at: number; paths: Record<string, string[]> } | null = null;

/** ComfyUI's model folders and their directories (`/internal/folder_paths`). */
export async function folderPaths(): Promise<Record<string, string[]> | null> {
  if (pathsCache && Date.now() - pathsCache.at < 60_000) return pathsCache.paths;
  try {
    const { comfyuiUrl } = getSettings();
    const raw = await fetchJson<Record<string, unknown>>(`${comfyuiUrl}/internal/folder_paths`, 4000);
    const paths: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(raw)) {
      // Entries are either [paths...] or [[paths...], extensions].
      const list = Array.isArray(v) && Array.isArray(v[0]) ? (v[0] as string[]) : Array.isArray(v) ? (v as string[]) : [];
      paths[k] = list.filter((p) => typeof p === "string");
    }
    pathsCache = { at: Date.now(), paths };
    return paths;
  } catch {
    return null;
  }
}

/**
 * Where to save a new file for a model folder: the first directory named like the
 * folder (Comfy Desktop lists its shared models folder first), and only when that
 * directory is on this machine.
 */
export async function downloadDirFor(folder: string): Promise<string | null> {
  const paths = await folderPaths();
  const list = paths?.[folder];
  if (!list?.length) return null;
  const local = list.filter((p) => existsSync(p) || existsSync(dirname(p)));
  const named = local.find((p) => basename(p).toLowerCase() === folder.toLowerCase());
  return named ?? local[0] ?? null;
}

// ------------------------------------------------------------ proxy process

let child: ChildProcess | null = null;
let childTarget = "";
let starting: Promise<boolean> | null = null;
let lastError: string | undefined;

export function proxyExecutable(): string | null {
  const venvBin = isWin ? join(ROOT_DIR, ".venv", "Scripts", "comfy-api-proxy.exe") : join(ROOT_DIR, ".venv", "bin", "comfy-api-proxy");
  if (existsSync(venvBin)) return venvBin;
  const name = isWin ? "comfy-api-proxy.exe" : "comfy-api-proxy";
  for (const dir of (process.env.PATH ?? "").split(delimiter)) {
    if (dir && existsSync(join(dir, name))) return join(dir, name);
  }
  return null;
}

export async function proxyHealthy(): Promise<boolean> {
  const { proxyUrl } = getSettings();
  try {
    const res = await fetch(`${proxyUrl}/api/v2/health`, { signal: AbortSignal.timeout(2000) });
    return res.ok;
  } catch {
    return false;
  }
}

export function proxyState() {
  return { managed: child !== null && child.exitCode === null, installed: proxyExecutable() !== null, lastError };
}

/** Makes sure comfy-api-proxy is serving; starts it when allowed and possible. */
export async function ensureProxy(): Promise<boolean> {
  const settings = getSettings();
  // A proxy we started for a different ComfyUI address must be restarted.
  if (child && child.exitCode === null && childTarget !== settings.comfyuiUrl) stopProxy();
  if (await proxyHealthy()) return true;
  if (!settings.autoStartProxy) {
    lastError = "comfy-api-proxy is not running (auto-start is off).";
    return false;
  }
  if (starting) return starting;
  starting = startProxy().finally(() => {
    starting = null;
  });
  return starting;
}

async function startProxy(): Promise<boolean> {
  const exe = proxyExecutable();
  if (!exe) {
    lastError = "comfy-api-proxy is not installed. Run `npm run setup:local` (or `pip install comfy-api-proxy`).";
    return false;
  }
  const { comfyuiUrl, proxyUrl } = getSettings();
  const port = new URL(proxyUrl).port || "8189";
  const stateDir = join(DATA_DIR, "proxy-state");
  mkdirSync(stateDir, { recursive: true });
  if (child && child.exitCode === null) child.kill();

  console.log(`[proxy] starting comfy-api-proxy on :${port} → ${comfyuiUrl}`);
  const proc = spawn(exe, ["--comfyui", comfyuiUrl, "--port", port, "--state-dir", stateDir], {
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  child = proc;
  childTarget = comfyuiUrl;
  let tail = "";
  const onData = (buf: Buffer) => {
    tail = (tail + buf.toString()).slice(-2000);
  };
  proc.stdout?.on("data", onData);
  proc.stderr?.on("data", onData);
  proc.on("exit", (code) => {
    if (child === proc) child = null;
    if (code !== 0 && code !== null) {
      lastError = `comfy-api-proxy exited with code ${code}: ${tail.trim().split("\n").slice(-3).join(" ")}`;
      console.warn(`[proxy] ${lastError}`);
    }
  });

  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 400));
    if (proc.exitCode !== null) return false;
    if (await proxyHealthy()) {
      lastError = undefined;
      console.log("[proxy] ready");
      return true;
    }
  }
  lastError = "comfy-api-proxy did not become healthy within 20s.";
  return false;
}

export function stopProxy(): void {
  if (child && child.exitCode === null) child.kill();
  child = null;
}

for (const sig of ["SIGINT", "SIGTERM", "exit"] as const) {
  process.once(sig, () => {
    stopProxy();
    if (sig !== "exit") process.exit(0);
  });
}
