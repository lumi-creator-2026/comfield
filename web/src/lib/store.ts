import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  CatalogResponse,
  DownloadJob,
  GenerateRequest,
  Generation,
  MediaKind,
  ModelInfo,
  PublicSettings,
  ServerEvent,
  ShotSettings,
  StatusReport,
  Upload,
} from "@shared/types";
import { api } from "./api";

export interface ComposerState {
  modelId: string;
  prompt: string;
  negativePrompt: string;
  aspectRatio: string;
  resolution: string;
  duration: number;
  count: number;
  audio: boolean;
  seed: string;
  references: Upload[];
  startFrame?: Upload;
  endFrame?: Upload;
  motion?: string;
  style?: string;
  shot: ShotSettings;
}

const blankComposer = (kind: MediaKind): ComposerState => ({
  modelId: "",
  prompt: "",
  negativePrompt: "",
  aspectRatio: kind === "video" ? "16:9" : "3:4",
  resolution: "",
  duration: 5,
  count: kind === "video" ? 1 : 2,
  audio: true,
  seed: "",
  references: [],
  shot: {},
});

export interface Toast {
  id: number;
  text: string;
  tone?: "info" | "error" | "ok";
  action?: { label: string; run: () => void };
}

interface AppState {
  models: ModelInfo[];
  status: StatusReport | null;
  settings: PublicSettings | null;
  generations: Record<string, Generation>;
  loaded: boolean;
  composer: Record<MediaKind, ComposerState>;
  lightbox: { id: string; index: number } | null;
  settingsOpen: boolean;
  /** Open "How to use" section id, or null when closed. */
  guide: string | null;
  onboardingDismissed: boolean;
  toasts: Toast[];
  /** The model library (Models page), loaded on demand. */
  catalog: CatalogResponse | null;
  /** Bumped whenever the server says the library changed. */
  catalogVersion: number;
  downloads: Record<string, DownloadJob>;

  boot(): Promise<void>;
  refreshStatus(start?: boolean): Promise<void>;
  refreshModels(force?: boolean): Promise<void>;
  setSettings(s: PublicSettings): void;
  applyEvent(e: ServerEvent): void;
  upsert(gens: Generation[]): void;
  setComposer(kind: MediaKind, patch: Partial<ComposerState>): void;
  selectModel(kind: MediaKind, modelId: string): void;
  generate(kind: MediaKind): Promise<boolean>;
  reuse(gen: Generation): void;
  openLightbox(id: string, index?: number): void;
  closeLightbox(): void;
  setSettingsOpen(open: boolean): void;
  openGuide(section?: string | null): void;
  dismissOnboarding(): void;
  toast(text: string, tone?: Toast["tone"], action?: Toast["action"]): void;
  dropToast(id: number): void;
  loadCatalog(): Promise<void>;
  setDownloads(jobs: DownloadJob[], replace?: boolean): void;
  startDownloads(files: { folder: string; name: string }[]): Promise<boolean>;
}

let toastId = 0;

/** Keeps composer values valid for the chosen model (aspect, resolution, duration, slots). */
export function fitToModel(c: ComposerState, model: ModelInfo | undefined): ComposerState {
  if (!model) return c;
  const next = { ...c, modelId: model.id };
  if (!model.aspectRatios.includes(next.aspectRatio)) next.aspectRatio = model.defaults.aspectRatio ?? model.aspectRatios[0];
  const resValues = model.resolutions.map((r) => r.value);
  if (resValues.length && !resValues.includes(next.resolution)) next.resolution = model.defaults.resolution ?? resValues[0];
  if (!resValues.length) next.resolution = "";
  if (model.durations.length && !model.durations.includes(next.duration)) next.duration = model.defaults.duration ?? model.durations[0];
  if (next.count > model.maxCount) next.count = model.maxCount;
  if (!model.features.audio) next.audio = false;
  else if (c.modelId !== model.id) next.audio = model.defaults.audio ?? true;
  return next;
}

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      models: [],
      status: null,
      settings: null,
      generations: {},
      loaded: false,
      composer: { image: blankComposer("image"), video: blankComposer("video") },
      lightbox: null,
      settingsOpen: false,
      guide: null,
      onboardingDismissed: false,
      toasts: [],
      catalog: null,
      catalogVersion: 0,
      downloads: {},

      async boot() {
        const [settings, models, gens] = await Promise.all([api.settings(), api.models(), api.generations({ limit: 200 })]);
        set({ settings, models, loaded: true });
        get().upsert(gens.items);
        api.downloads().then((r) => get().setDownloads(r.jobs, true), () => undefined);
        for (const kind of ["image", "video"] as const) {
          const c = get().composer[kind];
          const usable = models.filter((m) => m.kind === kind);
          const current = usable.find((m) => m.id === c.modelId);
          const pick = current ?? usable.find((m) => m.available) ?? usable[0];
          if (pick) get().setComposer(kind, fitToModel(c, pick));
        }
        await get().refreshStatus(true);
      },

      async refreshStatus(start = false) {
        try {
          set({ status: await api.status(start) });
        } catch {
          /* the banner shows the server as unreachable */
        }
      },

      async refreshModels(force = false) {
        const models = force ? await api.refreshModels() : await api.models();
        set({ models });
        for (const kind of ["image", "video"] as const) {
          const c = get().composer[kind];
          const current = models.find((m) => m.id === c.modelId);
          if (!current || !current.available) {
            const pick = models.find((m) => m.kind === kind && m.available);
            if (pick && (!current || !current.available)) get().setComposer(kind, fitToModel(c, pick));
          }
        }
      },

      setSettings(settings) {
        set({ settings });
      },

      applyEvent(e) {
        if (e.type === "generation") get().upsert([e.generation]);
        else if (e.type === "generation-deleted") {
          const { [e.id]: _gone, ...rest } = get().generations;
          void _gone;
          set({ generations: rest });
        } else if (e.type === "status") set({ status: e.status });
        else if (e.type === "models-changed") void get().refreshModels().catch(() => undefined);
        else if (e.type === "catalog-changed") set((s) => ({ catalogVersion: s.catalogVersion + 1 }));
        else if (e.type === "download") {
          const prev = get().downloads[e.job.id];
          get().setDownloads([e.job]);
          if (prev?.status !== e.job.status) {
            if (e.job.status === "failed") get().toast(`${e.job.name}: ${e.job.error}`, "error");
            const active = Object.values(get().downloads).some((j) => j.status === "queued" || j.status === "downloading");
            if (e.job.status === "done" && prev && !active) get().toast("Downloads finished.", "ok");
          }
        }
      },

      upsert(gens) {
        if (!gens.length) return;
        const next = { ...get().generations };
        for (const g of gens) {
          const prev = next[g.id];
          if (!prev || prev.updatedAt <= g.updatedAt) next[g.id] = g;
        }
        set({ generations: next });
      },

      setComposer(kind, patch) {
        set((s) => ({ composer: { ...s.composer, [kind]: { ...s.composer[kind], ...patch } } }));
      },

      selectModel(kind, modelId) {
        const model = get().models.find((m) => m.id === modelId);
        const c = get().composer[kind];
        let next = fitToModel(c, model);
        if (model) {
          next = {
            ...next,
            references: next.references.slice(0, model.features.references),
            startFrame: model.features.startFrame ? next.startFrame : undefined,
            endFrame: model.features.endFrame ? next.endFrame : undefined,
          };
          const dropped =
            c.references.length - next.references.length + (c.startFrame && !next.startFrame ? 1 : 0) + (c.endFrame && !next.endFrame ? 1 : 0);
          if (dropped > 0) get().toast(`${model.name} can't use ${dropped === 1 ? "one of your images" : `${dropped} of your images`}, so ${dropped === 1 ? "it was" : "they were"} removed.`);
        }
        get().setComposer(kind, next);
      },

      async generate(kind) {
        const c = get().composer[kind];
        const req: GenerateRequest = {
          modelId: c.modelId,
          prompt: c.prompt,
          negativePrompt: c.negativePrompt || undefined,
          aspectRatio: c.aspectRatio,
          resolution: c.resolution || undefined,
          duration: kind === "video" ? c.duration : undefined,
          count: c.count,
          seed: c.seed.trim() ? Number(c.seed) : null,
          audio: c.audio,
          // With a start frame, video models use keyframes instead of references.
          references: kind === "video" && c.startFrame ? [] : c.references.map((r) => r.id),
          startFrame: c.startFrame?.id,
          endFrame: c.endFrame?.id,
          motion: kind === "video" ? c.motion : undefined,
          style: c.style,
          shot: c.shot,
        };
        try {
          const { generations } = await api.generate(req);
          get().upsert(generations);
          return true;
        } catch (err) {
          get().toast((err as Error).message, "error");
          return false;
        }
      },

      reuse(gen) {
        const kind = gen.kind;
        const r = gen.request;
        const model = get().models.find((m) => m.id === gen.modelId);
        const base = get().composer[kind];
        const next: ComposerState = fitToModel(
          {
            ...base,
            modelId: gen.modelId,
            prompt: r.prompt,
            negativePrompt: r.negativePrompt ?? "",
            aspectRatio: r.aspectRatio ?? base.aspectRatio,
            resolution: r.resolution ?? base.resolution,
            duration: r.duration ?? base.duration,
            audio: r.audio ?? base.audio,
            motion: r.motion,
            style: r.style,
            shot: r.shot ?? {},
            seed: "",
          },
          model,
        );
        get().setComposer(kind, next);
        get().toast("Settings loaded into the composer.", "ok");
      },

      openLightbox(id, index = 0) {
        set({ lightbox: { id, index } });
      },
      closeLightbox() {
        set({ lightbox: null });
      },
      setSettingsOpen(open) {
        set({ settingsOpen: open });
      },
      openGuide(section = "start") {
        set({ guide: section });
      },
      dismissOnboarding() {
        set({ onboardingDismissed: true });
      },
      toast(text, tone = "info", action) {
        const id = ++toastId;
        set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, tone, action }] }));
        setTimeout(() => get().dropToast(id), tone === "error" ? 7000 : 4000);
      },
      dropToast(id) {
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
      },
      async loadCatalog() {
        set({ catalog: await api.catalog() });
      },
      setDownloads(jobs, replace = false) {
        set((s) => {
          const next = replace ? {} : { ...s.downloads };
          for (const j of jobs) next[j.id] = j;
          return { downloads: next };
        });
      },
      async startDownloads(files) {
        try {
          const { jobs } = await api.download(files);
          get().setDownloads(jobs);
          return true;
        } catch (err) {
          get().toast((err as Error).message, "error");
          return false;
        }
      },
    }),
    {
      name: "comfield",
      version: 1,
      partialize: (s) => ({ composer: s.composer, onboardingDismissed: s.onboardingDismissed }),
    },
  ),
);

export const isActiveDownload = (j: DownloadJob) => j.status === "queued" || j.status === "downloading";

export function useModel(kind: MediaKind): ModelInfo | undefined {
  return useApp((s) => s.models.find((m) => m.id === s.composer[kind].modelId));
}

/** Connects to the server's live update stream (generation progress etc.). */
export function connectEvents(): () => void {
  let source: EventSource | null = null;
  let closed = false;
  let retry = 1000;
  const open = () => {
    source = new EventSource("/api/events");
    const handle = (ev: MessageEvent) => {
      try {
        useApp.getState().applyEvent(JSON.parse(ev.data) as ServerEvent);
      } catch {
        /* ignore malformed frames */
      }
    };
    for (const type of ["generation", "generation-deleted", "status", "models-changed", "catalog-changed", "download"]) source.addEventListener(type, handle);
    source.addEventListener("ready", () => {
      retry = 1000;
      // Catch up on anything that changed while disconnected.
      api.generations({ limit: 200 }).then((r) => useApp.getState().upsert(r.items), () => undefined);
      api.downloads().then((r) => useApp.getState().setDownloads(r.jobs, true), () => undefined);
    });
    source.onerror = () => {
      source?.close();
      if (closed) return;
      setTimeout(open, retry);
      retry = Math.min(retry * 2, 15_000);
    };
  };
  open();
  return () => {
    closed = true;
    source?.close();
  };
}
