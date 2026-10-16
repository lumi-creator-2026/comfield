import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { writeFile, rename } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { PublicSettings, SettingsUpdate } from "../../shared/types";

export const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

// Load .env (optional) before reading any variable. Node >= 21.7 ships this natively.
const envFile = join(ROOT_DIR, ".env");
if (existsSync(envFile)) {
  try {
    process.loadEnvFile(envFile);
  } catch (err) {
    console.warn(`[comfield] could not read .env: ${(err as Error).message}`);
  }
}

// The Comfy SDK sends COMFY_API_KEY to whatever COMFY_BASE_URL names, including a
// local proxy. Comfield keeps the key in its own settings instead and passes it
// explicitly, so take it out of the process environment.
const ENV_API_KEY = process.env.COMFY_API_KEY?.trim() || undefined;
delete process.env.COMFY_API_KEY;
delete process.env.COMFY_BASE_URL;

export const PORT = Number(process.env.COMFIELD_PORT || 5177);
export const HOST = process.env.COMFIELD_HOST || "127.0.0.1";
export const DATA_DIR = resolve(process.env.COMFIELD_DATA_DIR || join(ROOT_DIR, "data"));
export const MEDIA_DIR = join(DATA_DIR, "media");
export const UPLOAD_DIR = join(DATA_DIR, "uploads");
export const WORKFLOW_DIR = join(ROOT_DIR, "workflows");
export const WEB_DIST = join(ROOT_DIR, "web", "dist");

for (const dir of [DATA_DIR, MEDIA_DIR, UPLOAD_DIR]) mkdirSync(dir, { recursive: true });

interface StoredSettings {
  apiKey?: string;
  comfyuiUrl: string;
  proxyUrl: string;
  workflowTarget: "local" | "cloud";
  autoStartProxy: boolean;
  hfToken?: string;
}

const SETTINGS_FILE = join(DATA_DIR, "settings.json");

const defaults: StoredSettings = {
  comfyuiUrl: process.env.COMFYUI_URL || "http://127.0.0.1:8188",
  proxyUrl: process.env.COMFY_PROXY_URL || "http://127.0.0.1:8189",
  workflowTarget: process.env.COMFIELD_WORKFLOW_TARGET === "cloud" ? "cloud" : "local",
  autoStartProxy: process.env.COMFIELD_AUTOSTART_PROXY !== "0",
};

function load(): StoredSettings {
  try {
    const raw = JSON.parse(readFileSync(SETTINGS_FILE, "utf8")) as Partial<StoredSettings>;
    return { ...defaults, ...raw };
  } catch {
    return { ...defaults };
  }
}

let settings = load();
const listeners = new Set<() => void>();

export function getSettings(): Readonly<StoredSettings> {
  return settings;
}

/** The Comfy API key: settings file first, then the environment / .env. */
export function getApiKey(): string | undefined {
  return settings.apiKey || ENV_API_KEY;
}

export function publicSettings(): PublicSettings {
  const key = getApiKey();
  return {
    hasApiKey: Boolean(key),
    apiKeyHint: key ? `${key.slice(0, 8)}…${key.slice(-4)}` : undefined,
    apiKeyFromEnv: !settings.apiKey && Boolean(ENV_API_KEY),
    comfyuiUrl: settings.comfyuiUrl,
    proxyUrl: settings.proxyUrl,
    workflowTarget: settings.workflowTarget,
    autoStartProxy: settings.autoStartProxy,
    hasHfToken: Boolean(getHfToken()),
  };
}

/** Optional Hugging Face token for gated model downloads. */
export function getHfToken(): string | undefined {
  return settings.hfToken || process.env.HF_TOKEN?.trim() || undefined;
}

export async function updateSettings(update: SettingsUpdate): Promise<void> {
  const next: StoredSettings = { ...settings };
  if (update.apiKey !== undefined) {
    const key = update.apiKey?.trim();
    if (key) next.apiKey = key;
    else delete next.apiKey;
  }
  if (update.comfyuiUrl) next.comfyuiUrl = normalizeUrl(update.comfyuiUrl);
  if (update.proxyUrl) next.proxyUrl = normalizeUrl(update.proxyUrl);
  if (update.workflowTarget) next.workflowTarget = update.workflowTarget;
  if (update.autoStartProxy !== undefined) next.autoStartProxy = update.autoStartProxy;
  if (update.hfToken !== undefined) {
    const token = update.hfToken?.trim();
    if (token) next.hfToken = token;
    else delete next.hfToken;
  }
  settings = next;
  await writeJsonAtomic(SETTINGS_FILE, settings);
  for (const fn of listeners) fn();
}

export function onSettingsChange(fn: () => void): void {
  listeners.add(fn);
}

function normalizeUrl(url: string): string {
  const u = new URL(url.trim());
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("URL must be http(s)");
  return u.toString().replace(/\/+$/, "");
}

export async function writeJsonAtomic(file: string, data: unknown): Promise<void> {
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify(data, null, 2));
  await rename(tmp, file);
}
