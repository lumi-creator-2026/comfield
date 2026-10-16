// Types shared by the Comfield server and web app.

export type MediaKind = "image" | "video";
/** Where a model runs: Comfy Router (hosted partner models) or a ComfyUI workflow (open weights). */
export type EngineKind = "router" | "workflow";

export interface ModelFeatures {
  /** Generates from text alone (t2i / t2v). */
  text: boolean;
  /** Max reference images (image edit / multi-reference, or reference-to-video). 0 = none. */
  references: number;
  /** Accepts a start frame (image-to-video). */
  startFrame: boolean;
  /** Accepts an end frame (first-last-frame video). */
  endFrame: boolean;
  /** Can generate synchronized audio. */
  audio: boolean;
  negativePrompt: boolean;
  seed: boolean;
}

export interface Option<T = string> {
  value: T;
  label: string;
}

export interface ModelInfo {
  id: string;
  engine: EngineKind;
  kind: MediaKind;
  name: string;
  vendor: string;
  tagline: string;
  badges: string[];
  features: ModelFeatures;
  aspectRatios: string[];
  resolutions: Option[];
  durations: number[];
  maxCount: number;
  defaults: {
    aspectRatio?: string;
    resolution?: string;
    duration?: number;
    audio?: boolean;
  };
  /** Rough wall-clock estimate used to animate progress when the backend reports none. */
  typicalSeconds: number;
  available: boolean;
  unavailableReason?: string;
  /** Open-weights model files that must be present for a workflow model. */
  missingModels?: { folder: string; file: string; url?: string }[];
}

export interface GenerateRequest {
  modelId: string;
  prompt: string;
  negativePrompt?: string;
  aspectRatio?: string;
  resolution?: string;
  /** Seconds (video). */
  duration?: number;
  /** Number of separate generations to start. */
  count?: number;
  seed?: number | null;
  audio?: boolean;
  /** Upload ids. */
  references?: string[];
  startFrame?: string;
  endFrame?: string;
  /** Preset ids (see shared/presets.ts). */
  motion?: string;
  style?: string;
  shot?: ShotSettings;
}

export interface ShotSettings {
  size?: string;
  angle?: string;
  lens?: string;
  aperture?: string;
  lighting?: string;
}

export type GenerationStatus =
  | "queued"
  | "running"
  | "saving"
  | "succeeded"
  | "failed"
  | "canceled";

export interface MediaOutput {
  url: string;
  type: MediaKind;
  mime: string;
  width?: number;
  height?: number;
}

export interface Generation {
  id: string;
  batchId: string;
  createdAt: number;
  updatedAt: number;
  startedAt?: number;
  completedAt?: number;
  kind: MediaKind;
  engine: EngineKind;
  modelId: string;
  modelName: string;
  request: GenerateRequest;
  /** The prompt actually sent, after presets were applied. */
  finalPrompt: string;
  seed?: number;
  status: GenerationStatus;
  /** 0..1 when the backend reports real progress. */
  progress?: number;
  progressText?: string;
  queuePosition?: number | null;
  /** Latest live preview frame (workflow engine). */
  previewUrl?: string;
  error?: { code?: string; message: string; hint?: string };
  outputs: MediaOutput[];
  /** Ids needed to resume tracking after a restart. */
  remote?: { requestId?: string; jobId?: string; target?: string };
  creditsUsed?: string | null;
  favorite?: boolean;
  /** Typical seconds, copied from the model for progress animation. */
  typicalSeconds: number;
}

export interface Upload {
  id: string;
  url: string;
  mime: string;
  width?: number;
  height?: number;
  bytes: number;
  name?: string;
}

export interface StatusReport {
  router: {
    configured: boolean;
    ok: boolean | null;
    message?: string;
  };
  workflow: {
    target: "local" | "cloud";
    comfyui: { url: string; ok: boolean; version?: string; device?: string; vram?: number; message?: string };
    proxy: { url: string; ok: boolean; installed: boolean; managed: boolean; message?: string };
    cloud?: { ok: boolean; message?: string };
  };
}

export interface PublicSettings {
  hasApiKey: boolean;
  apiKeyHint?: string;
  apiKeyFromEnv: boolean;
  comfyuiUrl: string;
  proxyUrl: string;
  workflowTarget: "local" | "cloud";
  autoStartProxy: boolean;
  hasHfToken: boolean;
}

export interface SettingsUpdate {
  apiKey?: string | null;
  comfyuiUrl?: string;
  proxyUrl?: string;
  workflowTarget?: "local" | "cloud";
  autoStartProxy?: boolean;
  hfToken?: string | null;
}

// ------------------------------------------------------------ model library

export type CatalogKind = "image" | "video" | "audio" | "3d" | "llm";

export type CatalogStatus = "ready" | "downloaded" | "partial" | "missing";

export interface CatalogFile {
  /** ComfyUI model folder, e.g. "diffusion_models". */
  folder: string;
  /** File name inside that folder (may contain a sub-folder). */
  name: string;
  url: string;
  present: boolean;
  /** Bytes, when known. */
  size?: number;
}

export interface CatalogPack {
  id: string;
  title: string;
  /** Total download size in bytes when known. */
  size?: number;
  files: CatalogFile[];
  tutorialUrl?: string;
  /** Exactly the files Comfield's own workflow needs. */
  comfield?: boolean;
}

export interface CatalogModel {
  id: string;
  name: string;
  kind: CatalogKind;
  tool: boolean;
  description: string;
  tags: string[];
  thumbnail?: string;
  usage: number;
  date?: string;
  packs: CatalogPack[];
  status: CatalogStatus;
  /** Comfield models (studio workflows) built on this model, and whether each is ready. */
  comfield: { modelId: string; name: string; kind: "image" | "video"; ready: boolean }[];
}

export interface CatalogResponse {
  models: CatalogModel[];
  source: "comfyui" | "cache" | "none";
  building: boolean;
  comfyuiVersion?: string;
  canDownload: boolean;
  downloadNote?: string;
  disk?: { path: string; free: number; total: number };
  error?: string;
}

export interface DownloadJob {
  id: string;
  folder: string;
  name: string;
  url: string;
  status: "queued" | "downloading" | "done" | "failed" | "canceled";
  bytes: number;
  total: number | null;
  /** Bytes per second, smoothed. */
  speed: number;
  error?: string;
  hint?: string;
  startedAt?: number;
  finishedAt?: number;
}

export type ServerEvent =
  | { type: "generation"; generation: Generation }
  | { type: "generation-deleted"; id: string }
  | { type: "status"; status: StatusReport }
  | { type: "models-changed" }
  | { type: "catalog-changed" }
  | { type: "download"; job: DownloadJob };
