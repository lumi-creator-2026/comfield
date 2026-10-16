import clsx from "clsx";
import {
  AlertTriangle,
  AudioLines,
  Box,
  Check,
  Download,
  ExternalLink,
  Film,
  HardDrive,
  Image as ImageIcon,
  Loader2,
  MessageSquareText,
  RefreshCw,
  RotateCcw,
  Search,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import type { CatalogFile, CatalogModel, CatalogPack, DownloadJob } from "@shared/types";
import { Segmented } from "../components/ui";
import { api } from "../lib/api";
import { bytes, eta } from "../lib/format";
import { isActiveDownload, useApp } from "../lib/store";

type Group = "image" | "video" | "audio" | "3d" | "llm" | "tools";
type Show = "all" | "ready" | "downloaded" | "missing";

const GROUPS: { id: Group; label: string; icon: LucideIcon; note: string }[] = [
  { id: "image", label: "Image", icon: ImageIcon, note: "Text to image, editing and restyling" },
  { id: "video", label: "Video", icon: Film, note: "Text to video, image to video and character animation" },
  { id: "audio", label: "Audio", icon: AudioLines, note: "Music, sound effects and voice" },
  { id: "3d", label: "3D", icon: Box, note: "3D models and scenes from images" },
  { id: "llm", label: "Text", icon: MessageSquareText, note: "Language models for prompts, captions and chat" },
  { id: "tools", label: "Tools", icon: Wrench, note: "Upscaling, depth, segmentation, background removal and frame interpolation" },
];

const groupOf = (m: CatalogModel): Group => (m.tool ? "tools" : m.kind);
const fileId = (f: { folder: string; name: string }) => `${f.folder}/${f.name}`;
const RANK = { ready: 0, downloaded: 1, partial: 2, missing: 2 } as const;

/** The pack a card offers first: Comfield's own when there is one, else the most used workflow. */
const recommended = (m: CatalogModel): CatalogPack | undefined => m.packs[0];

function useComfyUrl() {
  return useApp((s) => s.settings?.comfyuiUrl ?? "http://127.0.0.1:8188");
}

/** Download progress across a set of files. */
function progressOf(files: { folder: string; name: string }[], downloads: Record<string, DownloadJob>) {
  const jobs = files.map((f) => downloads[fileId(f)]).filter((j): j is DownloadJob => Boolean(j && isActiveDownload(j)));
  if (!jobs.length) return null;
  const total = jobs.reduce((n, j) => n + (j.total ?? 0), 0);
  const done = jobs.reduce((n, j) => n + j.bytes, 0);
  const speed = jobs.reduce((n, j) => n + j.speed, 0);
  return { jobs, fraction: total ? done / total : 0, done, total, speed };
}

function useStudio() {
  const selectModel = useApp((s) => s.selectModel);
  const navigate = useNavigate();
  return (c: CatalogModel["comfield"][number]) => {
    selectModel(c.kind, c.modelId);
    navigate(`/${c.kind}`);
  };
}

// ------------------------------------------------------------------ page

export function Models() {
  const catalog = useApp((s) => s.catalog);
  const version = useApp((s) => s.catalogVersion);
  const loadCatalog = useApp((s) => s.loadCatalog);
  const downloads = useApp((s) => s.downloads);
  const [params, setParams] = useSearchParams();
  const [show, setShow] = useState<Show>("all");
  const [q, setQ] = useState("");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const group = (GROUPS.some((g) => g.id === params.get("kind")) ? params.get("kind") : "all") as Group | "all";
  const openId = params.get("model");

  useEffect(() => {
    loadCatalog().then(
      () => setLoadError(null),
      (err: Error) => setLoadError(err.message),
    );
  }, [version, loadCatalog]);

  // While ComfyUI's template library is being read, check back until it's done.
  useEffect(() => {
    if (!catalog?.building) return;
    const t = setTimeout(() => void loadCatalog().catch(() => undefined), 2500);
    return () => clearTimeout(t);
  }, [catalog, loadCatalog]);

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: key !== "model" });
  };

  const models = catalog?.models ?? [];
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: models.length };
    for (const m of models) c[groupOf(m)] = (c[groupOf(m)] ?? 0) + 1;
    return c;
  }, [models]);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return models
      .filter((m) => group === "all" || groupOf(m) === group)
      .filter((m) =>
        show === "ready" ? m.status === "ready" : show === "downloaded" ? m.status === "ready" || m.status === "downloaded" : show === "missing" ? m.status === "partial" || m.status === "missing" : true,
      )
      .filter((m) => !needle || `${m.name} ${m.tags.join(" ")} ${m.description}`.toLowerCase().includes(needle))
      .sort((a, b) => RANK[a.status] - RANK[b.status] || b.usage - a.usage);
  }, [models, group, show, q]);

  const statusCounts = useMemo(() => {
    const inGroup = models.filter((m) => group === "all" || groupOf(m) === group);
    return {
      ready: inGroup.filter((m) => m.status === "ready").length,
      downloaded: inGroup.filter((m) => m.status === "ready" || m.status === "downloaded").length,
    };
  }, [models, group]);

  const open = openId ? models.find((m) => m.id === openId || m.comfield.some((c) => c.modelId === openId)) : undefined;

  const checkAgain = async () => {
    setChecking(true);
    try {
      useApp.setState({ catalog: await api.refreshCatalog() });
      setLoadError(null);
    } catch (err) {
      setLoadError((err as Error).message);
    } finally {
      setChecking(false);
    }
  };

  const sections = group === "all" ? GROUPS : GROUPS.filter((g) => g.id === group);

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-[1400px] px-4 pt-6 pb-24 sm:px-8">
        <header className="mb-5 flex flex-wrap items-end gap-x-6 gap-y-3">
          <div className="min-w-[min(100%,440px)] flex-1">
            <h1 className="font-display text-5xl font-bold">Models</h1>
            <p className="mt-1 max-w-[70ch] text-muted">
              Open models from ComfyUI's template library. Downloads go straight into ComfyUI's models folder, so they work in Comfield and in ComfyUI.
            </p>
          </div>
          <div className="flex items-center gap-2 text-[13px]">
            {catalog?.disk && (
              <span className="flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-muted" title={catalog.disk.path}>
                <HardDrive className="size-3.5" />
                {bytes(catalog.disk.free)} free{driveOf(catalog.disk.path) ? ` on ${driveOf(catalog.disk.path)}` : ""}
              </span>
            )}
            <button
              onClick={checkAgain}
              disabled={checking}
              className="flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-muted hover:border-dim hover:text-fg"
              title="Re-read ComfyUI's model folders and template library"
            >
              {checking ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />} Check again
            </button>
          </div>
        </header>

        <DownloadsPanel />

        {catalog?.source === "comfyui" && catalog.downloadNote && <Notice>{catalog.downloadNote}</Notice>}

        {catalog?.source === "comfyui" && models.length > 0 && (
          <>
          <nav className="-mx-4 mb-4 flex gap-7 overflow-x-auto border-b border-line/70 px-4 sm:mx-0 sm:px-0" aria-label="Model types">
            {[{ id: "all" as const, label: "All" }, ...GROUPS].map((g) => {
              const active = group === g.id;
              return (
                <button
                  key={g.id}
                  onClick={() => setParam("kind", g.id === "all" ? null : g.id)}
                  aria-current={active ? "page" : undefined}
                  className={clsx("relative shrink-0 pb-2.5 font-display text-[28px] leading-none font-bold transition-colors", active ? "text-fg" : "text-dim hover:text-muted")}
                >
                  {g.label}
                  <sup className="ml-1 align-super font-sans text-[12px] font-semibold text-muted">{counts[g.id] ?? 0}</sup>
                  {active && <span className="absolute inset-x-0 -bottom-px h-[3px] rounded-full bg-accent" />}
                </button>
              );
            })}
          </nav>

          <div className="mb-6 flex flex-wrap items-center gap-3">
            <div className="w-full sm:w-auto sm:min-w-[460px]">
              <Segmented
                value={show}
                onChange={setShow}
                options={[
                  { value: "all", label: "All" },
                  { value: "ready", label: `Ready in Comfield (${statusCounts.ready})`, disabled: !statusCounts.ready && show !== "ready" },
                  { value: "downloaded", label: `Downloaded (${statusCounts.downloaded})` },
                  { value: "missing", label: "Not downloaded" },
                ]}
              />
            </div>
            <label className="flex w-full items-center gap-2 rounded-xl border border-line bg-panel px-3 py-2 focus-within:border-dim sm:ml-auto sm:w-64">
              <Search className="size-4 text-dim" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search models" className="w-full bg-transparent text-[13px] placeholder:text-dim focus:outline-none" />
            </label>
          </div>
          </>
        )}

        {!catalog && !loadError ? (
          <Empty title="Reading the model library" body="Comfield is asking ComfyUI which models it can download." busy />
        ) : catalog && catalog.source !== "comfyui" ? (
          <Empty
            title="ComfyUI isn't running"
            body="This page reads ComfyUI's template library and model folders. Open Comfy Desktop (or start ComfyUI), then check again."
            action={{ label: "Check again", run: checkAgain }}
          />
        ) : !models.length ? (
          catalog?.building ? (
            <Empty title="Reading the model library" body="The first look through ComfyUI's templates takes a few seconds." busy />
          ) : (
            <Empty
              title="No model library yet"
              body={loadError ?? catalog?.error ?? "Start Comfy Desktop or ComfyUI, then check again."}
              action={{ label: "Check again", run: checkAgain }}
            />
          )
        ) : !visible.length ? (
          <Empty title="No models match" body={show === "ready" ? "Download a model marked “Works in Comfield” to use it in the studio." : "Try another type, filter or search."} />
        ) : (
          sections.map((g) => {
            const items = visible.filter((m) => groupOf(m) === g.id);
            if (!items.length) return null;
            return (
              <section key={g.id} className="mb-10">
                {group === "all" && (
                  <div className="mb-3 flex items-baseline gap-3">
                    <g.icon className="size-5 shrink-0 translate-y-0.5 self-center text-lav" />
                    <h2 className="font-display text-3xl font-bold">{g.label}</h2>
                    <p className="truncate text-[13px] text-dim">{g.note}</p>
                  </div>
                )}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                  {items.map((m) => (
                    <ModelCard key={m.id} m={m} downloads={downloads} onOpen={() => setParam("model", m.id)} />
                  ))}
                </div>
              </section>
            );
          })
        )}
      </div>

      {open && catalog && <ModelDrawer m={open} canDownload={catalog.canDownload} diskPath={catalog.disk?.path} onClose={() => setParam("model", null)} />}
    </div>
  );
}

function driveOf(path: string): string | null {
  return /^[A-Za-z]:/.exec(path)?.[0].toUpperCase() ?? null;
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-line/70 bg-panel px-4 py-3 text-[13px] text-muted">
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-lav" />
      <span>{children}</span>
    </div>
  );
}

function Empty({ title, body, busy, action }: { title: string; body: string; busy?: boolean; action?: { label: string; run: () => void } }) {
  return (
    <div className="grid place-items-center py-20 text-center text-muted">
      {busy && <Loader2 className="mb-4 size-6 animate-spin text-lav" />}
      <p className="font-display text-3xl font-bold text-fg">{title}</p>
      <p className="mt-2 max-w-md">{body}</p>
      {action && (
        <button onClick={action.run} className="mt-4 rounded-full bg-accent px-5 py-2 font-semibold text-accent-ink">
          {action.label}
        </button>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ cards

function StatusChip({ m }: { m: CatalogModel }) {
  if (m.status === "ready") return <span className="rounded-md bg-accent px-2 py-0.5 text-[11.5px] font-bold text-accent-ink">Ready in Comfield</span>;
  if (m.status === "downloaded") return <span className="rounded-md bg-ok/90 px-2 py-0.5 text-[11.5px] font-bold text-ink">Downloaded</span>;
  return null;
}

function Thumb({ m, className }: { m: CatalogModel; className?: string }) {
  const [failed, setFailed] = useState(false);
  const Icon = GROUPS.find((g) => g.id === groupOf(m))?.icon ?? ImageIcon;
  return (
    <div className={clsx("relative overflow-hidden bg-raised", className)}>
      {m.thumbnail && !failed ? (
        <img src={m.thumbnail} alt="" loading="lazy" onError={() => setFailed(true)} className="size-full object-cover" />
      ) : (
        <div className="grid size-full place-items-center bg-gradient-to-br from-raised to-ink">
          <Icon className="size-10 text-dim" />
        </div>
      )}
    </div>
  );
}

function ProgressBar({ fraction, className }: { fraction: number; className?: string }) {
  return (
    <div className={clsx("h-1.5 overflow-hidden rounded-full bg-ink", className)}>
      <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${Math.max(2, Math.round(fraction * 100))}%` }} />
    </div>
  );
}

function ModelCard({ m, downloads, onOpen }: { m: CatalogModel; downloads: Record<string, DownloadJob>; onOpen: () => void }) {
  const comfyUrl = useComfyUrl();
  const toStudio = useStudio();
  const pack = recommended(m);
  const progress = progressOf(
    m.packs.flatMap((p) => p.files),
    downloads,
  );
  const readyIn = m.comfield.find((c) => c.ready);
  const complete = m.packs.find((p) => !p.comfield && p.files.length && p.files.every((f) => f.present));
  const have = pack ? pack.files.filter((f) => f.present).length : 0;

  return (
    <article className={clsx("flex flex-col overflow-hidden rounded-[var(--radius-panel)] border bg-panel transition-colors", m.status === "ready" ? "border-accent/40" : "border-line/70 hover:border-dim")}>
      <button onClick={onOpen} className="group flex flex-1 flex-col text-left" aria-label={`${m.name} details`}>
        <div className="relative">
          <Thumb m={m} className={clsx("aspect-[16/10]", m.status === "ready" && "viewfinder")} />
          <span className="absolute top-2.5 left-2.5">
            <StatusChip m={m} />
          </span>
        </div>
        <div className="flex flex-1 flex-col gap-1 px-4 pt-3 pb-2">
          <div className="flex items-baseline gap-2">
            <h3 className="min-w-0 flex-1 truncate font-display text-[24px] leading-tight font-bold group-hover:text-accent">{m.name}</h3>
            {pack?.size ? <span className="shrink-0 text-[12px] text-muted">{bytes(pack.size)}</span> : null}
          </div>
          <p className="line-clamp-1 text-[12.5px] text-muted">{m.tags.join(", ") || m.description}</p>
          {m.comfield.length > 0 && m.status !== "ready" && <p className="text-[12px] font-medium text-lav">Works in Comfield</p>}
          {!progress && m.status !== "ready" && m.status !== "downloaded" && have > 0 && pack && (
            <p className="text-[12px] text-dim">
              {have} of {pack.files.length} files already on disk
            </p>
          )}
        </div>
      </button>

      <div className="px-4 pb-4">
        {progress ? (
          <div className="space-y-1.5 pt-1">
            <ProgressBar fraction={progress.fraction} />
            <p className="flex justify-between text-[12px] text-muted">
              <span>Downloading {Math.round(progress.fraction * 100)}%</span>
              <span>{eta(progress.speed ? (progress.total - progress.done) / progress.speed : 0)}</span>
            </p>
          </div>
        ) : readyIn ? (
          <button onClick={() => toStudio(readyIn)} className="w-full rounded-full bg-accent py-2 text-[13px] font-semibold text-accent-ink">
            Use in {readyIn.kind} studio
          </button>
        ) : complete ? (
          <a
            href={`${comfyUrl}/?template=${encodeURIComponent(complete.id)}`}
            target="_blank"
            rel="noreferrer"
            className="flex w-full items-center justify-center gap-1.5 rounded-full border border-line py-2 text-[13px] font-semibold hover:border-dim"
          >
            Open in ComfyUI <ExternalLink className="size-3.5" />
          </a>
        ) : (
          <button onClick={onOpen} className="flex w-full items-center justify-center gap-1.5 rounded-full bg-raised py-2 text-[13px] font-semibold hover:bg-hover">
            <Download className="size-3.5" /> Download…
          </button>
        )}
      </div>
    </article>
  );
}

// ------------------------------------------------------------------ detail drawer

function ModelDrawer({ m, canDownload, diskPath, onClose }: { m: CatalogModel; canDownload: boolean; diskPath?: string; onClose: () => void }) {
  const toStudio = useStudio();
  const [sizes, setSizes] = useState<Record<string, number | null>>({});
  const [more, setMore] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Look up sizes the catalog doesn't know yet (first few workflows only).
  useEffect(() => {
    const urls = m.packs
      .slice(0, 6)
      .flatMap((p) => p.files)
      .filter((f) => !f.size)
      .map((f) => f.url);
    if (!urls.length) return;
    let alive = true;
    api.sizes(urls).then((r) => alive && setSizes(r.sizes), () => undefined);
    return () => {
      alive = false;
    };
  }, [m.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const packs = more ? m.packs : m.packs.slice(0, 4);
  const Icon = GROUPS.find((g) => g.id === groupOf(m))?.icon ?? ImageIcon;
  const modelsRoot = diskPath?.replace(/[\\/][^\\/]+$/, "");

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60" onMouseDown={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={m.name}
        onMouseDown={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-[580px] flex-col border-l border-line bg-panel shadow-2xl shadow-black/60"
      >
        <div className="flex items-center gap-2 border-b border-line/70 px-5 py-3">
          <Icon className="size-4 text-lav" />
          <span className="text-[13px] text-muted">{GROUPS.find((g) => g.id === groupOf(m))?.label}</span>
          <button onClick={onClose} className="ml-auto grid size-8 place-items-center rounded-full text-muted hover:bg-raised hover:text-fg" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-5 pt-5 pb-8">
          <Thumb m={m} className="viewfinder aspect-[2/1] rounded-[var(--radius-tile)]" />
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="font-display text-4xl font-bold">{m.name}</h2>
            <StatusChip m={m} />
          </div>
          {m.tags.length > 0 && <p className="mt-1 text-[13px] text-muted">{m.tags.join(", ")}</p>}
          {m.description && <p className="mt-3 max-w-[68ch] text-[14px] leading-relaxed text-fg/85">{m.description.trim()}</p>}

          {m.comfield.length > 0 && (
            <div className="mt-5 rounded-xl border border-accent/30 bg-accent/[0.06] p-4">
              <p className="text-[14px] font-semibold">In Comfield's studio</p>
              <ul className="mt-2 space-y-2">
                {m.comfield.map((c) => (
                  <li key={c.modelId} className="flex items-center gap-3 text-[13px]">
                    <span className="min-w-0 flex-1">
                      <span className="font-medium">{c.name}</span> <span className="text-muted">({c.kind})</span>
                    </span>
                    {c.ready ? (
                      <button onClick={() => toStudio(c)} className="shrink-0 rounded-full bg-accent px-3.5 py-1 text-[12.5px] font-semibold text-accent-ink">
                        Use in {c.kind} studio
                      </button>
                    ) : (
                      <span className="shrink-0 text-[12.5px] text-muted">Needs the files below</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <h3 className="mt-7 text-[15px] font-semibold">Workflows and their files</h3>
          <p className="mt-0.5 mb-3 text-[13px] text-dim">
            Each workflow needs a set of files. Download one set to use it. Files shared between workflows are only downloaded once.
          </p>
          <div className="space-y-3">
            {packs.map((p) => (
              <PackCard key={p.id} m={m} pack={p} sizes={sizes} canDownload={canDownload} />
            ))}
          </div>
          {m.packs.length > 4 && !more && (
            <button onClick={() => setMore(true)} className="mt-3 text-[13px] text-lav hover:underline">
              Show {m.packs.length - 4} more workflows
            </button>
          )}
          {modelsRoot && <p className="mt-6 text-[12px] text-dim">Files are saved under {modelsRoot}, in the folder each file belongs to.</p>}
        </div>
      </aside>
    </div>
  );
}

function PackCard({ m, pack, sizes, canDownload }: { m: CatalogModel; pack: CatalogPack; sizes: Record<string, number | null>; canDownload: boolean }) {
  const downloads = useApp((s) => s.downloads);
  const startDownloads = useApp((s) => s.startDownloads);
  const setSettingsOpen = useApp((s) => s.setSettingsOpen);
  const comfyUrl = useComfyUrl();
  const [busy, setBusy] = useState(false);

  const sizeOf = (f: CatalogFile) => f.size ?? sizes[f.url] ?? undefined;
  const missing = pack.files.filter((f) => !f.present);
  const waiting = missing.filter((f) => !downloads[fileId(f)] || !isActiveDownload(downloads[fileId(f)]));
  const progress = progressOf(missing, downloads);
  const missingSize = missing.every((f) => sizeOf(f)) ? missing.reduce((n, f) => n + sizeOf(f)!, 0) : undefined;
  const total = pack.size ?? (pack.files.every((f) => sizeOf(f)) ? pack.files.reduce((n, f) => n + sizeOf(f)!, 0) : undefined);
  const failed = missing.map((f) => downloads[fileId(f)]).find((j) => j?.status === "failed");

  const start = async () => {
    setBusy(true);
    await startDownloads(waiting.map(({ folder, name }) => ({ folder, name })));
    setBusy(false);
  };

  return (
    <div className={clsx("rounded-xl border p-4", pack.comfield ? "border-accent/30 bg-ink/50" : "border-line/70 bg-ink/40")}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{pack.title}</p>
          <p className="text-[12.5px] text-dim">
            {pack.files.length === 1 ? "1 file" : `${pack.files.length} files`}
            {total ? `, ${bytes(total)} in total` : ""}
          </p>
        </div>
        {pack.comfield && <span className="shrink-0 rounded-md bg-accent/15 px-2 py-0.5 text-[11.5px] font-semibold text-accent">Recommended</span>}
      </div>

      <ul className="mt-3 space-y-1.5">
        {pack.files.map((f) => {
          const job = downloads[fileId(f)];
          const active = job && isActiveDownload(job);
          return (
            <li key={fileId(f)} className="flex items-center gap-2.5 text-[12.5px]">
              {f.present ? (
                <Check className="size-3.5 shrink-0 text-ok" aria-label="On disk" />
              ) : active ? (
                <Loader2 className="size-3.5 shrink-0 animate-spin text-accent" aria-label="Downloading" />
              ) : job?.status === "failed" ? (
                <AlertTriangle className="size-3.5 shrink-0 text-danger" aria-label="Failed" />
              ) : (
                <Download className="size-3.5 shrink-0 text-dim" aria-label="Not downloaded" />
              )}
              <span className="min-w-0 flex-1 truncate" title={`models/${f.folder}/${f.name}`}>
                <span className="text-dim">{f.folder}/</span>
                <span className={f.present ? "text-fg" : "text-muted"}>{f.name}</span>
              </span>
              <span className="shrink-0 text-dim">
                {active && job.total ? `${Math.round((job.bytes / job.total) * 100)}%` : bytes(sizeOf(f))}
              </span>
              {!canDownload && !f.present && (
                <a href={f.url} target="_blank" rel="noreferrer" className="shrink-0 text-lav hover:underline">
                  Link
                </a>
              )}
            </li>
          );
        })}
      </ul>

      {progress && (
        <div className="mt-3 space-y-1">
          <ProgressBar fraction={progress.fraction} />
          <p className="flex justify-between text-[12px] text-muted">
            <span>
              {bytes(progress.done)} of {bytes(progress.total)}
              {progress.speed ? `, ${bytes(progress.speed)}/s` : ""}
            </span>
            <span>{eta(progress.speed ? (progress.total - progress.done) / progress.speed : 0)}</span>
          </p>
        </div>
      )}

      {failed && !progress && (
        <p className="mt-3 text-[12.5px] text-danger">
          {failed.error} <span className="text-muted">{failed.hint}</span>
          {failed.hint?.includes("token") && (
            <button onClick={() => setSettingsOpen(true)} className="ml-1.5 text-lav hover:underline">
              Open settings
            </button>
          )}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        {!missing.length ? (
          <span className="flex items-center gap-1.5 text-[13px] text-ok">
            <Check className="size-4" /> All files on disk
          </span>
        ) : progress && !waiting.length ? (
          <button
            onClick={() => progress.jobs.forEach((j) => void api.cancelDownload(j.id).catch(() => undefined))}
            className="rounded-full border border-line px-4 py-1.5 text-[13px] font-semibold hover:border-dim"
          >
            Cancel download
          </button>
        ) : canDownload && waiting.length ? (
          <button
            onClick={start}
            disabled={busy}
            className={clsx(
              "flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[13px] font-semibold",
              pack.comfield || m.packs[0]?.id === pack.id ? "bg-accent text-accent-ink" : "bg-raised hover:bg-hover",
            )}
          >
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : failed ? <RotateCcw className="size-3.5" /> : <Download className="size-3.5" />}
            {failed ? "Retry" : "Download"} {waiting.length === 1 ? "1 missing file" : `${waiting.length} missing files`}
            {missingSize ? ` (${bytes(missingSize)})` : ""}
          </button>
        ) : null}
        {!pack.comfield && (
          <a href={`${comfyUrl}/?template=${encodeURIComponent(pack.id)}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-[13px] text-lav hover:underline">
            Open in ComfyUI <ExternalLink className="size-3" />
          </a>
        )}
        {pack.tutorialUrl && (
          <a href={pack.tutorialUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-[13px] text-muted hover:text-fg hover:underline">
            Tutorial <ExternalLink className="size-3" />
          </a>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ downloads

function DownloadsPanel() {
  const downloads = useApp((s) => s.downloads);
  const setDownloads = useApp((s) => s.setDownloads);
  const startDownloads = useApp((s) => s.startDownloads);
  const jobs = useMemo(
    () => Object.values(downloads).sort((a, b) => Number(isActiveDownload(b)) - Number(isActiveDownload(a)) || (b.startedAt ?? 0) - (a.startedAt ?? 0)),
    [downloads],
  );
  if (!jobs.length) return null;
  const active = jobs.filter(isActiveDownload).length;
  const finished = jobs.length - active;

  return (
    <section className="mb-6 rounded-[var(--radius-panel)] border border-line/70 bg-panel p-4" aria-label="Downloads">
      <div className="mb-3 flex items-center gap-3">
        <h2 className="text-[15px] font-semibold">Downloads</h2>
        <span className="text-[13px] text-muted">{active ? `${active} in progress` : "All done"}</span>
        {finished > 0 && (
          <button
            onClick={() => api.clearDownloads().then((r) => setDownloads(r.jobs, true), () => undefined)}
            className="ml-auto text-[12.5px] text-muted hover:text-fg hover:underline"
          >
            Clear finished
          </button>
        )}
      </div>
      <ul className="space-y-3">
        {jobs.slice(0, 8).map((j) => (
          <li key={j.id} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1">
            <span className="min-w-0 truncate text-[13px]" title={`models/${j.id}`}>
              <span className="text-dim">{j.folder}/</span>
              {j.name}
            </span>
            <span className="flex items-center gap-2 text-[12.5px]">
              {isActiveDownload(j) ? (
                <button onClick={() => api.cancelDownload(j.id).catch(() => undefined)} className="text-muted hover:text-fg hover:underline">
                  Cancel
                </button>
              ) : j.status === "failed" ? (
                <button onClick={() => startDownloads([{ folder: j.folder, name: j.name }])} className="text-lav hover:underline">
                  Retry
                </button>
              ) : null}
            </span>
            {isActiveDownload(j) ? (
              <div className="col-span-2 space-y-1">
                <ProgressBar fraction={j.total ? j.bytes / j.total : 0} />
                <p className="flex justify-between text-[12px] text-muted">
                  <span>
                    {j.status === "queued"
                      ? "Waiting for another download to finish"
                      : `${bytes(j.bytes) || "0 MB"}${j.total ? ` of ${bytes(j.total)}` : ""}${j.speed ? `, ${bytes(j.speed)}/s` : ""}`}
                  </span>
                  <span>{j.total && j.speed ? eta((j.total - j.bytes) / j.speed) : ""}</span>
                </p>
              </div>
            ) : (
              <p className={clsx("col-span-2 text-[12px]", j.status === "done" ? "text-ok" : j.status === "failed" ? "text-danger" : "text-dim")}>
                {j.status === "done" ? `Downloaded${j.total ? `, ${bytes(j.total)}` : ""}` : j.status === "failed" ? `${j.error} ${j.hint ?? ""}` : "Canceled"}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
