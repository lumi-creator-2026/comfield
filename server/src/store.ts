import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Generation, Upload } from "../../shared/types";
import { DATA_DIR, writeJsonAtomic } from "./config";
import { publish } from "./events";

const GEN_FILE = join(DATA_DIR, "generations.json");
const UPLOAD_FILE = join(DATA_DIR, "uploads.json");

export interface StoredUpload extends Upload {
  path: string;
  createdAt: number;
}

function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(readFileSync(file, "utf8")) as T;
  } catch {
    return fallback;
  }
}

const generations = new Map<string, Generation>(
  readJson<Generation[]>(GEN_FILE, []).map((g) => [g.id, g]),
);
const uploads = new Map<string, StoredUpload>(
  readJson<StoredUpload[]>(UPLOAD_FILE, []).map((u) => [u.id, u]),
);

let genTimer: NodeJS.Timeout | null = null;
let uploadTimer: NodeJS.Timeout | null = null;

function scheduleGenSave(): void {
  if (genTimer) return;
  genTimer = setTimeout(() => {
    genTimer = null;
    writeJsonAtomic(GEN_FILE, [...generations.values()]).catch((err) =>
      console.error("[store] failed to save generations", err),
    );
  }, 250);
}

function scheduleUploadSave(): void {
  if (uploadTimer) return;
  uploadTimer = setTimeout(() => {
    uploadTimer = null;
    writeJsonAtomic(UPLOAD_FILE, [...uploads.values()]).catch((err) =>
      console.error("[store] failed to save uploads", err),
    );
  }, 250);
}

export const store = {
  list(filter?: { kind?: string; favorite?: boolean; q?: string; limit?: number; before?: number }): Generation[] {
    let items = [...generations.values()].sort((a, b) => b.createdAt - a.createdAt);
    if (filter?.kind) items = items.filter((g) => g.kind === filter.kind);
    if (filter?.favorite) items = items.filter((g) => g.favorite);
    if (filter?.q) {
      const q = filter.q.toLowerCase();
      items = items.filter((g) => g.request.prompt.toLowerCase().includes(q) || g.modelName.toLowerCase().includes(q));
    }
    if (filter?.before) items = items.filter((g) => g.createdAt < filter.before!);
    return filter?.limit ? items.slice(0, filter.limit) : items;
  },

  get(id: string): Generation | undefined {
    return generations.get(id);
  },

  insert(gen: Generation): Generation {
    generations.set(gen.id, gen);
    scheduleGenSave();
    publish({ type: "generation", generation: gen });
    return gen;
  },

  /** Merges a patch into a generation and broadcasts the new state. */
  update(id: string, patch: Partial<Generation>): Generation | undefined {
    const current = generations.get(id);
    if (!current) return undefined;
    const next: Generation = { ...current, ...patch, updatedAt: Date.now() };
    generations.set(id, next);
    scheduleGenSave();
    publish({ type: "generation", generation: next });
    return next;
  },

  remove(id: string): boolean {
    const ok = generations.delete(id);
    if (ok) {
      scheduleGenSave();
      publish({ type: "generation-deleted", id });
    }
    return ok;
  },

  active(): Generation[] {
    return [...generations.values()].filter((g) => g.status === "queued" || g.status === "running" || g.status === "saving");
  },

  getUpload(id: string): StoredUpload | undefined {
    return uploads.get(id);
  },

  putUpload(upload: StoredUpload): StoredUpload {
    uploads.set(upload.id, upload);
    scheduleUploadSave();
    return upload;
  },
};
