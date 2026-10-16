import type {
  CatalogResponse,
  DownloadJob,
  GenerateRequest,
  Generation,
  ModelInfo,
  PublicSettings,
  SettingsUpdate,
  StatusReport,
  Upload,
} from "@shared/types";

export class ApiError extends Error {}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, init);
  } catch {
    throw new ApiError("Comfield's server isn't responding. Is it still running?");
  }
  const text = await res.text();
  let body: unknown = undefined;
  try {
    body = text ? JSON.parse(text) : undefined;
  } catch {
    body = undefined;
  }
  if (!res.ok) {
    const msg = (body as { error?: string } | undefined)?.error ?? `Request failed (HTTP ${res.status})`;
    throw new ApiError(msg);
  }
  return body as T;
}

const json = (method: string, data: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(data),
});

export interface Estimate {
  source: "exact" | "estimated" | "unknown";
  amount?: string;
  min?: string;
  max?: string;
  credits?: number;
}

export const api = {
  status: (start = false) => call<StatusReport>(`/api/status${start ? "?start=1" : ""}`),
  settings: () => call<PublicSettings>("/api/settings"),
  saveSettings: (update: SettingsUpdate) => call<PublicSettings>("/api/settings", json("PUT", update)),
  models: () => call<ModelInfo[]>("/api/models"),
  refreshModels: () => call<ModelInfo[]>("/api/models/refresh", { method: "POST" }),
  generations: (params: { kind?: string; favorite?: boolean; q?: string; limit?: number; before?: number } = {}) => {
    const qs = new URLSearchParams();
    if (params.kind) qs.set("kind", params.kind);
    if (params.favorite) qs.set("favorite", "1");
    if (params.q) qs.set("q", params.q);
    if (params.limit) qs.set("limit", String(params.limit));
    if (params.before) qs.set("before", String(params.before));
    return call<{ items: Generation[] }>(`/api/generations?${qs}`);
  },
  generate: (req: GenerateRequest) => call<{ generations: Generation[] }>("/api/generate", json("POST", req)),
  estimate: (req: GenerateRequest) => call<{ estimate: Estimate | null }>("/api/estimate", json("POST", req)),
  enhance: (prompt: string, kind: "image" | "video") => call<{ prompt: string }>("/api/enhance", json("POST", { prompt, kind })),
  cancel: (id: string) => call<Generation>(`/api/generations/${id}/cancel`, { method: "POST" }),
  retry: (id: string) => call<{ generations: Generation[] }>(`/api/generations/${id}/retry`, { method: "POST" }),
  favorite: (id: string) => call<Generation>(`/api/generations/${id}/favorite`, { method: "POST" }),
  remove: (id: string) => call<{ ok: boolean }>(`/api/generations/${id}`, { method: "DELETE" }),
  upload: (file: Blob, name: string) => {
    const form = new FormData();
    form.append("file", file, name);
    return call<Upload>("/api/uploads", { method: "POST", body: form });
  },
  uploadFromGeneration: (generationId: string, index = 0) =>
    call<Upload>("/api/uploads/from-generation", json("POST", { generationId, index })),
  catalog: () => call<CatalogResponse>("/api/catalog"),
  refreshCatalog: () => call<CatalogResponse>("/api/catalog/refresh", { method: "POST" }),
  sizes: (urls: string[]) => call<{ sizes: Record<string, number | null> }>("/api/catalog/sizes", json("POST", { urls })),
  downloads: () => call<{ jobs: DownloadJob[] }>("/api/downloads"),
  download: (files: { folder: string; name: string }[]) => call<{ jobs: DownloadJob[] }>("/api/downloads", json("POST", { files })),
  cancelDownload: (id: string) => call<DownloadJob>("/api/downloads/cancel", json("POST", { id })),
  clearDownloads: () => call<{ jobs: DownloadJob[] }>("/api/downloads/clear", { method: "POST" }),
};
