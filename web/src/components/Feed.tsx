import clsx from "clsx";
import { AlertTriangle, Clapperboard, Download, Heart, Play, RotateCcw, Trash2, Wand2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { Generation, MediaKind } from "@shared/types";
import { api } from "../lib/api";
import { aspectLabel, cssAspect, elapsed, relativeTime, takeLetter } from "../lib/format";
import { TAKE_MIME } from "../lib/image";
import { useApp } from "../lib/store";

/** Places a take letter just inside the viewfinder's corner marks. */
const LETTER_IN_FRAME = { top: "calc(8% + 4px)", left: "calc(8% + 8px)" } as const;

function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

export function isActive(g: Generation) {
  return g.status === "queued" || g.status === "running" || g.status === "saving";
}

/** Real progress when the engine reports it, otherwise an eased estimate from the model's typical time. */
function progressOf(g: Generation, now: number): number {
  if (g.status === "saving") return 0.97;
  if (g.status === "queued" || !g.startedAt) return 0.03;
  const t = (now - g.startedAt) / 1000 / Math.max(5, g.typicalSeconds);
  const eased = Math.min(0.92, 0.92 * (1 - Math.exp(-1.6 * t)));
  return Math.max(eased, Math.min(0.95, g.progress ?? 0));
}

export async function animateFromTake(gen: Generation, index: number, navigate: (to: string) => void) {
  const { toast, setComposer, selectModel, models, composer } = useApp.getState();
  try {
    const upload = await api.uploadFromGeneration(gen.id, index);
    const current = models.find((m) => m.id === composer.video.modelId);
    if (!current?.features.startFrame) {
      const alt = models.find((m) => m.kind === "video" && m.available && m.features.startFrame);
      if (alt) selectModel("video", alt.id);
    }
    setComposer("video", { startFrame: upload, prompt: composer.video.prompt || gen.request.prompt });
    navigate("/video");
    toast("Image added as the start frame. Describe the motion and generate.", "ok");
  } catch (err) {
    toast((err as Error).message, "error");
  }
}

export function TakeTile({ gen, index, aspect }: { gen: Generation; index: number; aspect: string }) {
  const active = isActive(gen);
  const now = useNow(active);
  const openLightbox = useApp((s) => s.openLightbox);
  const toast = useApp((s) => s.toast);
  const upsert = useApp((s) => s.upsert);
  const navigate = useNavigate();
  const out = gen.outputs[0];
  const letter = takeLetter(index);

  const act = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
    } catch (err) {
      toast((err as Error).message, "error");
    }
  };

  if (gen.status === "succeeded" && out) {
    const isVideo = out.type === "video";
    return (
      <figure
        className="group relative overflow-hidden rounded-[var(--radius-tile)] bg-raised"
        style={{ aspectRatio: out.width && out.height ? `${out.width} / ${out.height}` : cssAspect(aspect) }}
        draggable={!isVideo}
        onDragStart={(e) => {
          e.dataTransfer.setData(TAKE_MIME, JSON.stringify({ id: gen.id, index: 0 }));
          e.dataTransfer.effectAllowed = "copy";
        }}
      >
        <button className="absolute inset-0 size-full" onClick={() => openLightbox(gen.id, 0)} aria-label={`Open take ${letter}`}>
          {isVideo ? (
            <video
              src={`${out.url}#t=0.1`}
              muted
              loop
              playsInline
              preload="metadata"
              className="size-full object-cover"
              onMouseEnter={(e) => void e.currentTarget.play().catch(() => undefined)}
              onMouseLeave={(e) => {
                e.currentTarget.pause();
                e.currentTarget.currentTime = 0;
              }}
            />
          ) : (
            <img src={out.url} alt={gen.request.prompt} loading="lazy" className="size-full object-cover" />
          )}
        </button>
        <span className="pointer-events-none absolute top-2 left-2.5 font-display text-xl font-bold text-white/90 drop-shadow-[0_1px_4px_rgba(0,0,0,.7)]">
          {letter}
        </span>
        {isVideo && (
          <span className="pointer-events-none absolute top-2.5 right-2.5 grid size-6 place-items-center rounded-full bg-ink/70 text-fg group-hover:opacity-0">
            <Play className="size-3 fill-current" />
          </span>
        )}
        {gen.favorite && <Heart className="pointer-events-none absolute right-2.5 bottom-2.5 size-4 fill-accent text-accent group-hover:opacity-0" />}
        <figcaption className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-gradient-to-t from-black/75 to-transparent px-2 pt-6 pb-2 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
          {!isVideo && (
            <TileButton label="Animate" onClick={() => animateFromTake(gen, 0, navigate)}>
              <Wand2 className="size-3.5" /> <span>Animate</span>
            </TileButton>
          )}
          <span className="ml-auto flex gap-1">
            <TileButton label={gen.favorite ? "Remove from favorites" : "Add to favorites"} onClick={() => act(async () => upsert([await api.favorite(gen.id)]))}>
              <Heart className={clsx("size-3.5", gen.favorite && "fill-accent text-accent")} />
            </TileButton>
            <a
              href={out.url}
              download
              className="grid size-7 place-items-center rounded-full bg-ink/70 text-fg hover:bg-ink"
              aria-label="Download"
              title="Download"
              onClick={(e) => e.stopPropagation()}
            >
              <Download className="size-3.5" />
            </a>
          </span>
        </figcaption>
      </figure>
    );
  }

  if (gen.status === "failed" || gen.status === "canceled" || (gen.status === "succeeded" && !out)) {
    const failed = gen.status !== "canceled";
    return (
      <div
        className={clsx("relative flex flex-col justify-between rounded-[var(--radius-tile)] p-3", failed ? "bg-[#2a1c26]" : "bg-raised/60")}
        style={{ aspectRatio: cssAspect(aspect) }}
      >
        <span className="font-display text-xl font-bold text-dim">{letter}</span>
        <div className="space-y-1 overflow-hidden text-[12.5px]">
          <p className={clsx("flex items-start gap-1.5 font-medium", failed ? "text-danger" : "text-muted")}>
            {failed && <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />}
            <span className="line-clamp-3">{failed ? gen.error?.message ?? "This take failed." : "Canceled"}</span>
          </p>
          {gen.error?.hint && <p className="line-clamp-2 text-muted">{gen.error.hint}</p>}
        </div>
        <button
          onClick={() => act(async () => upsert((await api.retry(gen.id)).generations))}
          className="flex items-center gap-1.5 self-start rounded-full bg-ink/60 px-3 py-1 text-[12px] font-medium hover:bg-ink"
        >
          <RotateCcw className="size-3.5" /> Try again
        </button>
      </div>
    );
  }

  // queued / running / saving
  const p = progressOf(gen, now);
  const since = gen.startedAt ?? gen.createdAt;
  return (
    <div className="viewfinder relative overflow-hidden rounded-[var(--radius-tile)] bg-raised/70" style={{ aspectRatio: cssAspect(aspect) }}>
      {gen.previewUrl && <img src={gen.previewUrl} alt="" className="absolute inset-0 size-full object-cover opacity-70 blur-[1px]" />}
      <div className="developing absolute inset-0" />
      <span className="absolute font-display text-xl font-bold text-fg/80" style={LETTER_IN_FRAME}>{letter}</span>
      <button
        onClick={() => act(async () => upsert([await api.cancel(gen.id)]))}
        className="absolute top-2 right-2 z-10 grid size-7 place-items-center rounded-full bg-ink/60 text-muted hover:text-fg"
        aria-label="Cancel take"
        title="Cancel"
      >
        <X className="size-3.5" />
      </button>
      <div className="absolute inset-x-0 bottom-0 z-10 space-y-1.5 p-3">
        <div className="flex items-baseline justify-between gap-2 text-[12px]">
          <span className="truncate text-fg/90">{gen.progressText ?? (gen.status === "queued" ? "In queue" : "Generating…")}</span>
          <span className="shrink-0 text-muted tabular-nums">{elapsed(now - since)}</span>
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-ink/70">
          <div className="h-full rounded-full bg-accent transition-[width] duration-700 ease-out" style={{ width: `${Math.round(p * 100)}%` }} />
        </div>
      </div>
    </div>
  );
}

function TileButton({ children, onClick, label }: { children: React.ReactNode; onClick: () => void; label: string }) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      aria-label={label}
      title={label}
      className="flex h-7 min-w-7 items-center justify-center gap-1 rounded-full bg-ink/70 px-2 text-[12px] font-medium text-fg hover:bg-ink"
    >
      {children}
    </button>
  );
}

interface Shot {
  batchId: string;
  number: number;
  takes: Generation[];
  first: Generation;
}

export function useShots(kind: MediaKind): Shot[] {
  const generations = useApp((s) => s.generations);
  return useMemo(() => {
    const byBatch = new Map<string, Generation[]>();
    for (const g of Object.values(generations)) {
      if (g.kind !== kind) continue;
      const list = byBatch.get(g.batchId) ?? [];
      list.push(g);
      byBatch.set(g.batchId, list);
    }
    const shots = [...byBatch.entries()].map(([batchId, takes]) => {
      takes.sort((a, b) => a.createdAt - b.createdAt);
      return { batchId, takes, first: takes[0], number: 0 };
    });
    shots.sort((a, b) => a.first.createdAt - b.first.createdAt);
    shots.forEach((s, i) => (s.number = i + 1));
    return shots.reverse();
  }, [generations, kind]);
}

function ShotRow({ shot }: { shot: Shot }) {
  const reuse = useApp((s) => s.reuse);
  const toast = useApp((s) => s.toast);
  const [confirm, setConfirm] = useState(false);
  const g = shot.first;
  const r = g.request;
  // When the output follows an input image (start frame, local edit), show its real shape.
  const followsInput = Boolean(r.startFrame) || (g.kind === "image" && g.engine === "workflow" && Boolean(r.references?.length));
  const sized = followsInput ? shot.takes.map((t) => t.outputs[0]).find((o) => o?.width && o?.height) : undefined;
  const aspect = sized ? aspectLabel(sized.width!, sized.height!) : (r.aspectRatio ?? "1:1");
  const facts = [g.modelName, aspect, r.duration ? `${r.duration}s` : null, r.resolution].filter(Boolean) as string[];
  const cols = shot.takes.length === 1 ? 1 : 2;
  const portrait = (() => {
    const [w, h] = aspect.split(":").map(Number);
    return h > w;
  })();

  return (
    <article className="border-b border-line/50 py-6 first:pt-2">
      <header className="mb-3 flex flex-wrap items-start gap-x-4 gap-y-2">
        <h2 className="font-display text-[30px] leading-none font-bold">Shot {shot.number}</h2>
        <div className="min-w-0 flex-1 basis-64">
          <p className="line-clamp-2 text-[14px] text-fg/90" title={g.finalPrompt}>
            {r.prompt || <span className="text-muted">Image edit</span>}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {facts.map((f) => (
              <span key={f} className="rounded-md bg-raised/80 px-1.5 py-0.5 text-[11.5px] text-muted">
                {f}
              </span>
            ))}
            <span className="px-1 text-[11.5px] text-dim">{relativeTime(g.createdAt)}</span>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => reuse(g)} className="rounded-full px-3 py-1.5 text-[12.5px] font-medium text-muted hover:bg-raised hover:text-fg">
            Reuse settings
          </button>
          {confirm ? (
            <button
              onClick={async () => {
                for (const t of shot.takes) await api.remove(t.id).catch(() => undefined);
                toast(`Deleted shot ${shot.number}.`);
              }}
              onBlur={() => setConfirm(false)}
              autoFocus
              className="rounded-full bg-danger/15 px-3 py-1.5 text-[12.5px] font-semibold text-danger"
            >
              Delete {shot.takes.length > 1 ? `${shot.takes.length} takes` : "take"}
            </button>
          ) : (
            <button onClick={() => setConfirm(true)} className="grid size-8 place-items-center rounded-full text-dim hover:bg-raised hover:text-fg" aria-label="Delete shot">
              <Trash2 className="size-4" />
            </button>
          )}
        </div>
      </header>
      <div
        className={clsx("grid gap-2", cols === 2 ? "grid-cols-2" : "grid-cols-1", portrait && cols === 2 ? "max-w-[720px]" : "", portrait && cols === 1 && "max-w-[420px]")}
        style={!portrait && cols === 1 ? { maxWidth: 820 } : undefined}
      >
        {shot.takes.map((t, i) => (
          <TakeTile key={t.id} gen={t} index={i} aspect={aspect} />
        ))}
      </div>
    </article>
  );
}

export function Feed({ kind }: { kind: MediaKind }) {
  const shots = useShots(kind);
  const [limit, setLimit] = useState(12);

  if (!shots.length) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-6 py-16 text-center">
        <div className="mb-6 grid w-full max-w-md grid-cols-2 gap-2 opacity-60">
          {["A", "B"].map((l) => (
            <div key={l} className="viewfinder relative rounded-[var(--radius-tile)] bg-raised/50" style={{ aspectRatio: kind === "video" ? "16 / 9" : "3 / 4" }}>
              <span className="absolute font-display text-xl font-bold text-dim" style={LETTER_IN_FRAME}>{l}</span>
            </div>
          ))}
        </div>
        <h2 className="font-display text-5xl font-bold">Shot 1</h2>
        <p className="mt-2 max-w-sm text-muted">
          {kind === "video"
            ? "Describe a scene, pick a camera move and press Generate. Each take lands here, newest first."
            : "Describe an image and press Generate. Each take lands here, newest first."}
        </p>
        <p className="mt-4 flex items-center gap-1.5 text-[12.5px] text-dim">
          <Clapperboard className="size-4" /> Tip: drag any finished image onto a frame slot to reuse it.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1100px] px-4 pb-24 sm:px-8">
      {shots.slice(0, limit).map((s) => (
        <ShotRow key={s.batchId} shot={s} />
      ))}
      {shots.length > limit && (
        <div className="py-6 text-center">
          <button onClick={() => setLimit(limit + 12)} className="rounded-full border border-line px-5 py-2 text-[13px] text-muted hover:text-fg">
            Show older shots
          </button>
        </div>
      )}
    </div>
  );
}
