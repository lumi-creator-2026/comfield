import clsx from "clsx";
import { ChevronLeft, ChevronRight, Copy, Download, Heart, ImagePlus, RotateCcw, Trash2, Wand2, X } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import type { Generation } from "@shared/types";
import { api } from "../lib/api";
import { elapsed } from "../lib/format";
import { useApp } from "../lib/store";
import { animateFromTake } from "./Feed";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 py-1.5 text-[13px]">
      <span className="w-24 shrink-0 text-muted">{label}</span>
      <span className="min-w-0 flex-1 break-words">{children}</span>
    </div>
  );
}

export function Lightbox() {
  const lightbox = useApp((s) => s.lightbox);
  const generations = useApp((s) => s.generations);
  const close = useApp((s) => s.closeLightbox);
  const open = useApp((s) => s.openLightbox);
  const upsert = useApp((s) => s.upsert);
  const reuse = useApp((s) => s.reuse);
  const toast = useApp((s) => s.toast);
  const navigate = useNavigate();
  const [showSent, setShowSent] = useState(false);

  const gen = lightbox ? generations[lightbox.id] : undefined;
  const list = useMemo(
    () =>
      Object.values(generations)
        .filter((g) => g.status === "succeeded" && g.outputs.length && (!gen || g.kind === gen.kind))
        .sort((a, b) => b.createdAt - a.createdAt),
    [generations, gen?.kind], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const pos = gen ? list.findIndex((g) => g.id === gen.id) : -1;

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === "INPUT") return;
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight" && pos >= 0 && pos < list.length - 1) open(list[pos + 1].id);
      if (e.key === "ArrowLeft" && pos > 0) open(list[pos - 1].id);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [lightbox, pos, list, open, close]);

  if (!lightbox || !gen) return null;
  const out = gen.outputs[lightbox.index] ?? gen.outputs[0];
  if (!out) return null;
  const r = gen.request;
  const isImage = out.type === "image";
  const took = gen.completedAt && gen.startedAt ? elapsed(gen.completedAt - gen.startedAt) : null;

  const act = async (fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (err) {
      toast((err as Error).message, "error");
    }
  };

  const useAsReference = (g: Generation) =>
    act(async () => {
      const upload = await api.uploadFromGeneration(g.id, lightbox.index);
      const { composer, setComposer, models } = useApp.getState();
      const model = models.find((m) => m.id === composer.image.modelId);
      const max = Math.max(1, model?.features.references ?? 1);
      setComposer("image", { references: [...composer.image.references.filter((x) => x.id !== upload.id), upload].slice(-max) });
      close();
      navigate("/image");
      toast(model?.features.references ? "Added as a reference image." : "Added as a reference. Pick a model that edits images to use it.", "ok");
    });

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0d0a10]/95 backdrop-blur-sm lg:flex-row" role="dialog" aria-modal="true" aria-label="Take viewer">
      <div className="relative flex min-h-0 flex-1 items-center justify-center p-4 lg:p-10" onClick={close}>
        {isImage ? (
          <img src={out.url} alt={r.prompt} className="max-h-full max-w-full rounded-lg object-contain shadow-2xl" onClick={(e) => e.stopPropagation()} />
        ) : (
          <video key={out.url} src={out.url} controls autoPlay loop playsInline className="max-h-full max-w-full rounded-lg shadow-2xl" onClick={(e) => e.stopPropagation()} />
        )}
        {pos > 0 && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              open(list[pos - 1].id);
            }}
            className="absolute left-3 grid size-10 place-items-center rounded-full bg-raised/80 text-fg hover:bg-raised"
            aria-label="Newer take"
          >
            <ChevronLeft className="size-5" />
          </button>
        )}
        {pos >= 0 && pos < list.length - 1 && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              open(list[pos + 1].id);
            }}
            className="absolute right-3 grid size-10 place-items-center rounded-full bg-raised/80 text-fg hover:bg-raised"
            aria-label="Older take"
          >
            <ChevronRight className="size-5" />
          </button>
        )}
      </div>

      <aside className="flex max-h-[45vh] w-full shrink-0 flex-col border-t border-line bg-panel lg:max-h-none lg:w-[380px] lg:border-t-0 lg:border-l">
        <div className="flex items-center gap-2 border-b border-line/70 px-5 py-3">
          <span className="font-display text-2xl font-bold">{gen.modelName}</span>
          <button onClick={close} className="ml-auto grid size-8 place-items-center rounded-full text-muted hover:bg-raised hover:text-fg" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <p className="text-[14.5px] leading-relaxed whitespace-pre-wrap">{r.prompt || "Image edit"}</p>
          <div className="mt-2 flex gap-1">
            <button
              onClick={() => act(async () => navigator.clipboard.writeText(r.prompt).then(() => toast("Prompt copied.", "ok")))}
              className="flex items-center gap-1 rounded-md px-1.5 py-1 text-[12px] text-muted hover:bg-raised hover:text-fg"
            >
              <Copy className="size-3.5" /> Copy prompt
            </button>
            {gen.finalPrompt.replace(/[.\s]+$/, "") !== r.prompt.trim().replace(/[.\s]+$/, "") && (
              <button onClick={() => setShowSent(!showSent)} className="rounded-md px-1.5 py-1 text-[12px] text-muted hover:bg-raised hover:text-fg">
                {showSent ? "Hide sent prompt" : "Show sent prompt"}
              </button>
            )}
          </div>
          {showSent && <p className="mt-2 rounded-lg bg-ink/60 p-3 text-[12.5px] leading-relaxed text-muted">{gen.finalPrompt}</p>}

          <div className="mt-4 divide-y divide-line/50 border-t border-line/50">
            <Row label="Engine">{gen.engine === "router" ? "Comfy Router (cloud)" : "ComfyUI workflow (open weights)"}</Row>
            <Row label="Aspect">{r.aspectRatio}</Row>
            {r.resolution && <Row label="Resolution">{r.resolution}</Row>}
            {out.width && out.height && <Row label="Pixels">{`${out.width} × ${out.height}`}</Row>}
            {r.duration && <Row label="Duration">{r.duration}s</Row>}
            {gen.seed !== undefined && <Row label="Seed">{gen.seed}</Row>}
            {took && <Row label="Render time">{took}</Row>}
            {gen.creditsUsed && <Row label="Credits">{gen.creditsUsed}</Row>}
            <Row label="Created">{new Date(gen.createdAt).toLocaleString()}</Row>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 border-t border-line/70 p-4">
          {isImage && (
            <LbButton
              primary
              onClick={() => {
                close();
                void animateFromTake(gen, lightbox.index, navigate);
              }}
            >
              <Wand2 className="size-4" /> Animate
            </LbButton>
          )}
          {isImage && (
            <LbButton onClick={() => useAsReference(gen)}>
              <ImagePlus className="size-4" /> Use as reference
            </LbButton>
          )}
          <a href={out.url} download className="flex h-10 items-center justify-center gap-2 rounded-full bg-raised text-[13px] font-medium hover:bg-hover">
            <Download className="size-4" /> Download
          </a>
          <LbButton
            onClick={() => {
              reuse(gen);
              close();
              navigate(`/${gen.kind}`);
            }}
          >
            <RotateCcw className="size-4" /> Reuse settings
          </LbButton>
          <LbButton onClick={() => act(async () => upsert([await api.favorite(gen.id)]))}>
            <Heart className={clsx("size-4", gen.favorite && "fill-accent text-accent")} /> {gen.favorite ? "Favorited" : "Favorite"}
          </LbButton>
          <LbButton
            onClick={() =>
              act(async () => {
                const next = list[pos + 1] ?? list[pos - 1];
                await api.remove(gen.id);
                if (next) open(next.id);
                else close();
                toast("Take deleted.");
              })
            }
          >
            <Trash2 className="size-4" /> Delete
          </LbButton>
        </div>
      </aside>
    </div>
  );
}

function LbButton({ children, onClick, primary }: { children: ReactNode; onClick: () => void; primary?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={clsx(
        "flex h-10 items-center justify-center gap-2 rounded-full text-[13px] font-medium",
        primary ? "bg-accent text-accent-ink hover:brightness-105" : "bg-raised hover:bg-hover",
      )}
    >
      {children}
    </button>
  );
}
