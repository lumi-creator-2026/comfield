import clsx from "clsx";
import { ChevronDown, Loader2, Minus, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { MediaKind } from "@shared/types";
import { api, type Estimate } from "../lib/api";
import { money } from "../lib/format";
import { useApp, useModel } from "../lib/store";
import { FramePair, ReferenceStrip } from "./ImageSlots";
import { ModelPicker } from "./ModelPicker";
import { DirectorPanel, MotionPicker, StylePicker } from "./Presets";
import { PromptBox } from "./PromptBox";
import { Label, Segmented, Toggle } from "./ui";

function AspectPicker({ value, options, onChange }: { value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Aspect ratio">
      {options.map((ar) => {
        const [w, h] = ar.split(":").map(Number);
        const scale = 18 / Math.max(w, h);
        return (
          <button
            key={ar}
            role="radio"
            aria-checked={value === ar}
            onClick={() => onChange(ar)}
            className={clsx(
              "flex h-[52px] w-[46px] flex-col items-center justify-center gap-1.5 rounded-lg text-[11px] font-medium transition-colors",
              value === ar ? "bg-raised text-fg shadow-[inset_0_0_0_1px_var(--color-dim)]" : "text-muted hover:bg-raised/50 hover:text-fg",
            )}
          >
            <span
              className={clsx("rounded-[3px] border-[1.5px]", value === ar ? "border-accent" : "border-current")}
              style={{ width: Math.max(6, w * scale), height: Math.max(6, h * scale) }}
            />
            {ar}
          </button>
        );
      })}
    </div>
  );
}

export function Composer({ kind }: { kind: MediaKind }) {
  const c = useApp((s) => s.composer[kind]);
  const setComposer = useApp((s) => s.setComposer);
  const generate = useApp((s) => s.generate);
  const hasKey = useApp((s) => Boolean(s.settings?.hasApiKey));
  const model = useModel(kind);
  const [submitting, setSubmitting] = useState(false);
  const [advanced, setAdvanced] = useState(Boolean(c.seed || c.negativePrompt));
  const [estimate, setEstimate] = useState<Estimate | null>(null);

  const set = (patch: Partial<typeof c>) => setComposer(kind, patch);
  const f = model?.features;
  const needsImage = f && !f.text;
  const canSubmit =
    Boolean(model?.available) &&
    !submitting &&
    (needsImage ? c.references.length > 0 || Boolean(c.startFrame) : c.prompt.trim().length > 0 || c.references.length > 0);

  // Live price from Comfy Router's pre-flight estimate (cloud models only).
  useEffect(() => {
    setEstimate(null);
    if (!model || model.engine !== "router" || !model.available || !hasKey) return;
    const t = setTimeout(() => {
      api
        .estimate({
          modelId: model.id,
          prompt: c.prompt || "estimate",
          aspectRatio: c.aspectRatio,
          resolution: c.resolution || undefined,
          duration: kind === "video" ? c.duration : undefined,
          audio: c.audio,
          count: 1,
        })
        .then((r) => setEstimate(r.estimate), () => setEstimate(null));
    }, 500);
    return () => clearTimeout(t);
  }, [model, hasKey, kind, c.aspectRatio, c.resolution, c.duration, c.audio, c.prompt.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    const ok = await generate(kind);
    setSubmitting(false);
    const feed = document.getElementById("feed");
    if (ok && feed) {
      // Desktop: the feed scrolls on its own. Phones: bring the feed into view.
      if (feed.scrollHeight > feed.clientHeight) feed.scrollTo({ top: 0, behavior: "smooth" });
      else feed.scrollIntoView({ behavior: "smooth" });
    }
  };

  // Ctrl/⌘ + Enter generates from anywhere in the studio (the prompt box handles its own).
  const submitRef = useRef(submit);
  submitRef.current = submit;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key !== "Enter") return;
      if ((e.target as HTMLElement).closest('textarea[aria-label="Prompt"]')) return;
      const { lightbox, settingsOpen, guide } = useApp.getState();
      if (lightbox || settingsOpen || guide) return;
      e.preventDefault();
      void submitRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const price = (() => {
    if (!estimate) return null;
    const one = estimate.amount ?? estimate.max;
    const total = one ? money(String(Number(one) * c.count)) : null;
    if (!total) return null;
    return estimate.source === "estimated" ? `up to ${total}` : total;
  })();

  return (
    <div className="flex flex-col lg:h-full">
      <div className="space-y-5 px-4 pt-4 pb-6 sm:px-5 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        <ModelPicker kind={kind} />

        {f && kind === "video" && f.startFrame && (
          <section>
            <Label hint={f.endFrame ? "Optional. Add an end frame to control where the shot lands." : "Optional. Animate an image."}>Frames</Label>
            <FramePair
              start={c.startFrame}
              end={c.endFrame}
              endEnabled={f.endFrame}
              onStart={(u) => set({ startFrame: u, ...(u ? {} : { endFrame: c.endFrame }) })}
              onEnd={(u) => set({ endFrame: u })}
            />
          </section>
        )}

        {f && f.references > 0 && !(kind === "video" && c.startFrame) && (
          <section>
            <Label hint={kind === "image" ? (needsImage ? `Required. Up to ${f.references}.` : `Edit or combine up to ${f.references}.`) : `Keep characters and products consistent.`}>
              {kind === "image" ? "Reference images" : "References"}
            </Label>
            <ReferenceStrip items={c.references} max={f.references} onChange={(references) => set({ references })} />
          </section>
        )}

        <PromptBox kind={kind} onSubmit={submit} />

        {kind === "video" && <MotionPicker kind={kind} />}
        <StylePicker kind={kind} />
        <DirectorPanel kind={kind} />

        {model && (
          <section className="space-y-4">
            <div>
              <Label hint={kind === "video" && c.startFrame && model.engine === "router" ? "Follows the start frame" : undefined}>Aspect ratio</Label>
              <AspectPicker value={c.aspectRatio} options={model.aspectRatios} onChange={(aspectRatio) => set({ aspectRatio })} />
            </div>
            {model.resolutions.length > 1 && (
              <div>
                <Label>{model.resolutions.some((r) => /draft|standard|high/i.test(r.label)) ? "Quality" : "Resolution"}</Label>
                <Segmented value={c.resolution} options={model.resolutions} onChange={(resolution) => set({ resolution })} />
              </div>
            )}
            {kind === "video" && model.durations.length > 0 && (
              <div>
                <Label>Duration</Label>
                <Segmented
                  value={c.duration}
                  options={model.durations.map((d) => ({ value: d, label: `${d}s` }))}
                  onChange={(duration) => set({ duration })}
                />
              </div>
            )}
            <div className="flex items-center gap-6">
              <div>
                <Label>Takes</Label>
                <div className="flex items-center gap-1 rounded-xl bg-ink/60 p-1">
                  <button
                    onClick={() => set({ count: Math.max(1, c.count - 1) })}
                    disabled={c.count <= 1}
                    className="grid size-7 place-items-center rounded-lg text-muted hover:bg-raised hover:text-fg disabled:opacity-30"
                    aria-label="Fewer takes"
                  >
                    <Minus className="size-3.5" />
                  </button>
                  <span className="w-6 text-center font-display text-lg font-bold tabular-nums">{c.count}</span>
                  <button
                    onClick={() => set({ count: Math.min(model.maxCount, c.count + 1) })}
                    disabled={c.count >= model.maxCount}
                    className="grid size-7 place-items-center rounded-lg text-muted hover:bg-raised hover:text-fg disabled:opacity-30"
                    aria-label="More takes"
                  >
                    <Plus className="size-3.5" />
                  </button>
                </div>
              </div>
              {f?.audio && (
                <div>
                  <Label>Sound</Label>
                  <div className="flex h-9 items-center gap-2">
                    <Toggle checked={c.audio} onChange={(audio) => set({ audio })} label="Generate sound" />
                    <span className="text-[12.5px] text-muted">{c.audio ? "On" : "Off"}</span>
                  </div>
                </div>
              )}
            </div>

            <div>
              <button onClick={() => setAdvanced(!advanced)} className="flex items-center gap-1 text-[12.5px] text-muted hover:text-fg" aria-expanded={advanced}>
                Advanced
                <ChevronDown className={clsx("size-3.5 transition-transform", advanced && "rotate-180")} />
              </button>
              {advanced && (
                <div className="mt-3 space-y-3">
                  {f?.seed && (
                    <label className="block">
                      <span className="mb-1 block text-[12px] text-muted">Seed (blank = random)</span>
                      <input
                        value={c.seed}
                        onChange={(e) => set({ seed: e.target.value.replace(/[^\d]/g, "") })}
                        inputMode="numeric"
                        placeholder="Random"
                        className="w-full rounded-lg border border-line bg-ink/60 px-3 py-2 text-[13px] placeholder:text-dim focus:border-dim focus:outline-none"
                      />
                    </label>
                  )}
                  {f?.negativePrompt && (
                    <label className="block">
                      <span className="mb-1 block text-[12px] text-muted">Avoid (negative prompt)</span>
                      <textarea
                        value={c.negativePrompt}
                        onChange={(e) => set({ negativePrompt: e.target.value })}
                        rows={2}
                        placeholder="blurry, watermark, extra fingers"
                        className="w-full resize-y rounded-lg border border-line bg-ink/60 px-3 py-2 text-[13px] placeholder:text-dim focus:border-dim focus:outline-none"
                      />
                    </label>
                  )}
                  {!f?.seed && !f?.negativePrompt && <p className="text-[12px] text-dim">This model has no advanced options.</p>}
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      <div className="sticky bottom-0 z-10 border-t border-line/70 bg-panel px-4 py-3 sm:px-5">
        <button
          onClick={submit}
          disabled={!canSubmit}
          className="group flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent font-display text-[22px] font-bold tracking-wide text-accent-ink transition-[filter,transform] hover:brightness-105 active:scale-[0.99] disabled:bg-raised disabled:text-dim"
        >
          {submitting ? <Loader2 className="size-5 animate-spin" /> : null}
          {submitting ? "Starting" : `Generate${c.count > 1 ? ` ${c.count} takes` : ""}`}
        </button>
        <p className="mt-1.5 h-4 text-center text-[11.5px] text-dim">
          {!model?.available
            ? model?.unavailableReason ?? "Choose a model"
            : model.engine === "workflow"
              ? "Runs on your GPU. No credits used."
              : price
                ? `About ${price} in Comfy credits`
                : "Billed to your Comfy credits"}
        </p>
      </div>
    </div>
  );
}
