// The model library: every downloadable open-weights model from ComfyUI's official
// workflow templates (served by the user's own ComfyUI at /templates), grouped by
// model family and media type, plus Comfield's own workflows. Status is computed
// live from the files ComfyUI can see.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { CatalogFile, CatalogKind, CatalogModel, CatalogPack, CatalogResponse, CatalogStatus } from "../../../shared/types";
import { DATA_DIR, getSettings, writeJsonAtomic } from "../config";
import { publish } from "../events";
import { allModels, listModels } from "../models/registry";
import type { WorkflowModelDef } from "../models/types";
import { comfyuiStatus, downloadDirFor, modelFiles } from "./comfyui";
import { activeDownloadIds, diskInfo } from "./downloads";

interface RawFile {
  folder: string;
  name: string;
  url: string;
}
interface RawPack {
  id: string;
  title: string;
  size?: number;
  tutorialUrl?: string;
  usage: number;
  files: RawFile[];
  comfield?: boolean;
}
interface RawModel {
  id: string;
  name: string;
  kind: CatalogKind;
  tool: boolean;
  description: string;
  tags: string[];
  thumbnail?: string;
  usage: number;
  date?: string;
  packs: RawPack[];
  comfield: { modelId: string; name: string; kind: "image" | "video" }[];
}
interface Cache {
  version: string;
  builtAt: number;
  models: RawModel[];
}

interface TemplateMeta {
  name: string;
  title?: string;
  description?: string;
  mediaType?: string;
  mediaSubtype?: string;
  models?: string[];
  tags?: string[];
  size?: number;
  usage?: number;
  date?: string;
  tutorialUrl?: string;
  openSource?: boolean;
}
interface Category {
  moduleName?: string;
  title?: string;
  type?: string;
  templates?: TemplateMeta[];
}

const CACHE_FILE = join(DATA_DIR, "catalog-cache.json");
let cache: Cache | null = (() => {
  try {
    return JSON.parse(readFileSync(CACHE_FILE, "utf8")) as Cache;
  } catch {
    return null;
  }
})();
let building: Promise<void> | null = null;
let lastError: string | undefined;
let lastCheck = 0;
let sizing: Promise<void> | null = null;

export function kindOf(cat: Category): { kind: CatalogKind; tool: boolean } {
  const title = (cat.title ?? "").toLowerCase();
  const type = (cat.type ?? "").toLowerCase();
  const tool = title.includes("tool");
  if (title.startsWith("video") || type === "video") return { kind: "video", tool };
  if (title.startsWith("audio") || type === "audio") return { kind: "audio", tool };
  if (title.startsWith("3d") || type === "3d") return { kind: "3d", tool };
  if (title === "llm" || type === "llm") return { kind: "llm", tool };
  return { kind: "image", tool };
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "model";

async function getJson<T>(url: string, timeoutMs = 15_000): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return (await res.json()) as T;
}

/** Model files a template asks for, from its nodes' `properties.models` (subgraphs included). */
export function templateFiles(doc: Record<string, any>): RawFile[] {
  const out = new Map<string, RawFile>();
  const walk = (nodes: any[] | undefined) => {
    for (const n of nodes ?? []) {
      for (const m of n?.properties?.models ?? []) {
        if (typeof m?.name !== "string" || typeof m?.url !== "string" || typeof m?.directory !== "string") continue;
        if (!/^https:\/\//.test(m.url)) continue;
        out.set(`${m.directory}/${m.name}`, { folder: m.directory, name: m.name, url: m.url });
      }
    }
  };
  walk(doc.nodes);
  for (const sg of doc.definitions?.subgraphs ?? []) walk(sg.nodes);
  return [...out.values()].sort((a, b) => a.folder.localeCompare(b.folder) || a.name.localeCompare(b.name));
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k]);
      }
    }),
  );
  return out;
}

async function build(): Promise<void> {
  const { comfyuiUrl } = getSettings();
  const status = await comfyuiStatus();
  if (!status.ok) throw new Error("Start Comfy Desktop or ComfyUI to browse and download models.");
  const index = await getJson<Category[]>(`${comfyuiUrl}/templates/index.json`).catch(() => {
    throw new Error("This ComfyUI doesn't serve the workflow template library. Update Comfy Desktop or ComfyUI, then check again.");
  });
  const version = `${status.version ?? "?"}:${JSON.stringify(index).length}`;
  if (cache?.version === version) return;

  // One entry per open-source template, keeping the first (most specific) category.
  const seen = new Map<string, { t: TemplateMeta; kind: CatalogKind; tool: boolean }>();
  for (const cat of index) {
    if (cat.moduleName && cat.moduleName !== "default") continue;
    const k = kindOf(cat);
    for (const t of cat.templates ?? []) {
      if (!t?.name || t.openSource === false || seen.has(t.name)) continue;
      seen.set(t.name, { t, ...k });
    }
  }
  const entries = [...seen.values()];
  const files = await mapLimit(entries, 8, async ({ t }) => {
    try {
      return templateFiles(await getJson<Record<string, unknown>>(`${comfyuiUrl}/templates/${encodeURIComponent(t.name)}.json`));
    } catch {
      return [];
    }
  });

  // Group templates into model families.
  const families = new Map<string, RawModel>();
  entries.forEach(({ t, kind, tool }, i) => {
    if (!files[i].length) return;
    const name = (t.models?.[0] || t.title || t.name).trim();
    const key = slug(name);
    let fam = families.get(key);
    if (!fam) {
      fam = { id: key, name, kind, tool, description: "", tags: [], usage: 0, packs: [], comfield: [] };
      families.set(key, fam);
    }
    if (!tool) fam.tool = false;
    const usage = t.usage ?? 0;
    if (usage >= fam.usage || !fam.thumbnail) {
      fam.usage = Math.max(fam.usage, usage);
      fam.kind = kind;
      fam.description = t.description ?? fam.description;
      fam.thumbnail = `/api/catalog/thumb/${encodeURIComponent(t.name)}.${t.mediaSubtype || "webp"}`;
    }
    if (t.date && (!fam.date || t.date > fam.date)) fam.date = t.date;
    for (const tag of t.tags ?? []) if (!fam.tags.includes(tag)) fam.tags.push(tag);
    const sig = files[i].map((f) => `${f.folder}/${f.name}`).join("|");
    if (fam.packs.some((p) => p.files.map((f) => `${f.folder}/${f.name}`).join("|") === sig)) return;
    fam.packs.push({ id: t.name, title: t.title ?? t.name, size: t.size, tutorialUrl: t.tutorialUrl, usage, files: files[i] });
  });
  for (const fam of families.values()) {
    fam.packs.sort((a, b) => b.usage - a.usage);
    fam.tags = fam.tags.filter((tag) => !["Image", "Video", "Audio", "3D", "API"].includes(tag)).slice(0, 4);
  }

  cache = { version, builtAt: Date.now(), models: [...families.values()].sort((a, b) => b.usage - a.usage) };
  await writeJsonAtomic(CACHE_FILE, cache);
}

/** Starts (or joins) a catalog build. */
export function refreshCatalog(force = false): Promise<void> {
  if (force && cache) cache = { ...cache, version: "" };
  if (!building) {
    building = build()
      .then(() => {
        lastError = undefined;
        publish({ type: "catalog-changed" });
      })
      .catch((err: Error) => {
        lastError = err.message;
      })
      .finally(() => {
        building = null;
      });
  }
  return building;
}

/** Adds Comfield's own workflows: an exact "what Comfield needs" pack per studio model. */
function withComfield(models: RawModel[]): RawModel[] {
  const out = models.map((m) => ({ ...m, packs: [...m.packs], comfield: [] as RawModel["comfield"] }));
  const wf = allModels().filter((m): m is WorkflowModelDef => m.engine === "workflow");
  for (const def of wf) {
    const sources = new Set(Object.values(def.files).map((f) => f.source_template).filter(Boolean) as string[]);
    let fam = out.find((m) => m.packs.some((p) => sources.has(p.id)));
    if (!fam) {
      fam = { id: slug(def.name), name: def.name, kind: def.kind, tool: false, description: def.tagline, tags: [], usage: 0, packs: [], comfield: [] };
      out.unshift(fam);
    }
    fam.comfield.push({ modelId: def.id, name: def.name, kind: def.kind });
    fam.packs.unshift({
      id: `comfield:${def.id}`,
      title: `Everything Comfield needs for ${def.name}`,
      usage: Number.MAX_SAFE_INTEGER,
      comfield: true,
      files: def.requiredModels.filter((r) => r.url).map((r) => ({ folder: r.folder, name: r.file, url: r.url! })),
    });
  }
  return out;
}

export async function getCatalog(): Promise<CatalogResponse> {
  const status = await comfyuiStatus();
  // Re-check ComfyUI's template index now and then (it changes when ComfyUI updates).
  if (status.ok && !building && (!cache || Date.now() - lastCheck > 60_000)) {
    lastCheck = Date.now();
    void refreshCatalog();
  }
  const base = withComfield(cache?.models ?? []);

  const ready = new Map((await listModels()).map((m) => [m.id, m.available]));
  const downloading = activeDownloadIds();
  const presence = async (f: RawFile) => {
    const listing = status.ok ? await modelFiles(f.folder) : null;
    return Boolean(listing?.has(f.name.split(/[\\/]/).pop()!.toLowerCase()));
  };

  const models: CatalogModel[] = [];
  for (const m of base) {
    const packs: CatalogPack[] = [];
    for (const p of m.packs) {
      const files: CatalogFile[] = [];
      for (const f of p.files) files.push({ ...f, present: await presence(f), size: sizes[f.url] });
      const summed = files.every((f) => f.size) ? files.reduce((n, f) => n + f.size!, 0) : undefined;
      packs.push({ id: p.id, title: p.title, size: p.size ?? summed, files, tutorialUrl: p.tutorialUrl, comfield: p.comfield });
    }
    const comfield = m.comfield.map((c) => ({ ...c, ready: Boolean(ready.get(c.modelId)) }));
    const anyFile = packs.some((p) => p.files.some((f) => f.present || downloading.has(`${f.folder}/${f.name}`)));
    const fullPack = packs.some((p) => p.files.length > 0 && p.files.every((f) => f.present));
    const status: CatalogStatus = comfield.some((c) => c.ready) ? "ready" : fullPack ? "downloaded" : anyFile ? "partial" : "missing";
    models.push({
      id: m.id,
      name: m.name,
      kind: m.kind,
      tool: m.tool,
      description: m.description,
      tags: m.tags,
      thumbnail: m.thumbnail,
      usage: m.usage,
      date: m.date,
      packs,
      status,
      comfield,
    });
  }

  // Comfield's own packs have no size in the template index: look them up once.
  const unsized = models.flatMap((m) => m.packs.filter((p) => p.comfield).flatMap((p) => p.files.filter((f) => !f.size).map((f) => f.url)));
  if (unsized.length && !sizing) {
    sizing = fileSizes(unsized)
      .then((found) => {
        if (Object.values(found).some(Boolean)) publish({ type: "catalog-changed" });
      })
      .catch(() => undefined);
  }

  const sampleDir = status.ok ? await downloadDirFor("diffusion_models") : null;
  return {
    models,
    source: status.ok && cache ? "comfyui" : cache ? "cache" : "none",
    building: Boolean(building),
    comfyuiVersion: status.version,
    canDownload: Boolean(sampleDir),
    downloadNote: !status.ok
      ? "Start Comfy Desktop or ComfyUI to download models."
      : !sampleDir
        ? "Downloads need ComfyUI's model folders on this computer. Download from the links instead."
        : undefined,
    disk: sampleDir ? await diskInfo(sampleDir) : undefined,
    error: !status.ok ? "Start Comfy Desktop or ComfyUI to see the models it can download." : cache ? undefined : lastError,
  };
}

// ------------------------------------------------------------ file sizes

const SIZES_FILE = join(DATA_DIR, "model-sizes.json");
let sizes: Record<string, number> = (() => {
  try {
    return JSON.parse(readFileSync(SIZES_FILE, "utf8")) as Record<string, number>;
  } catch {
    return {};
  }
})();
let sizesDirty: NodeJS.Timeout | null = null;

async function sizeOf(url: string): Promise<number | null> {
  if (sizes[url]) return sizes[url];
  try {
    // Hugging Face answers a HEAD on /resolve/ with the real size before redirecting.
    const res = await fetch(url, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(10_000) });
    let size = Number(res.headers.get("x-linked-size") || 0);
    if (!size) {
      const follow = await fetch(url, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(10_000) });
      size = Number(follow.headers.get("content-length") || 0);
    }
    if (size > 0) {
      sizes[url] = size;
      if (!sizesDirty) {
        sizesDirty = setTimeout(() => {
          sizesDirty = null;
          writeJsonAtomic(SIZES_FILE, sizes).catch(() => undefined);
        }, 1000);
      }
      return size;
    }
  } catch {
    /* unknown size */
  }
  return null;
}

/** Sizes in bytes for model URLs (null when the host doesn't say). */
export async function fileSizes(urls: string[]): Promise<Record<string, number | null>> {
  const unique = [...new Set(urls)].filter((u) => /^https:\/\//.test(u)).slice(0, 60);
  const values = await mapLimit(unique, 6, sizeOf);
  return Object.fromEntries(unique.map((u, i) => [u, values[i]]));
}

/** Looks up a file in the catalog (downloads only accept files the catalog lists). */
export function findCatalogFile(folder: string, name: string): RawFile | undefined {
  for (const m of withComfield(cache?.models ?? [])) {
    for (const p of m.packs) {
      const f = p.files.find((x) => x.folder === folder && x.name === name);
      if (f) return f;
    }
  }
  return undefined;
}
