import clsx from "clsx";
import { ChevronDown, Clapperboard } from "lucide-react";
import { useState } from "react";
import { MOTIONS, SHOT_OPTIONS, STYLES, type MotionPreset } from "@shared/presets";
import type { MediaKind, ShotSettings } from "@shared/types";
import { useApp } from "../lib/store";
import { Label } from "./ui";

function MotionTile({ m, active, onClick }: { m: MotionPreset | null; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      data-active={active}
      aria-pressed={active}
      className={clsx("motion-tile group text-left", m?.anim)}
      title={m?.prompt ?? "Let the model decide how the camera moves"}
    >
      <span
        className={clsx(
          "viewfinder block aspect-video rounded-[var(--radius-tile)] ring-offset-2 ring-offset-panel transition-shadow",
          active ? "ring-2 ring-accent" : "ring-1 ring-line group-hover:ring-dim",
        )}
        style={{ ["--vf-mark" as string]: active ? "rgba(240,255,65,.85)" : "rgba(243,240,247,.5)" }}
      >
        {m ? (
          <span className="vf-cam">
            <span className="vf-bg" />
            <span className="vf-subject" />
            <span className="vf-fg" />
          </span>
        ) : (
          <span className="absolute inset-0 grid place-items-center bg-raised text-muted">
            <Clapperboard className="size-5" />
          </span>
        )}
      </span>
      <span className={clsx("mt-1.5 block truncate text-[12px] font-medium", active ? "text-accent" : "text-muted group-hover:text-fg")}>
        {m?.name ?? "Auto"}
      </span>
    </button>
  );
}

export function MotionPicker({ kind }: { kind: MediaKind }) {
  const motion = useApp((s) => s.composer[kind].motion);
  const setComposer = useApp((s) => s.setComposer);
  const [expanded, setExpanded] = useState(false);
  const featured = ["dolly-in", "orbit-right", "crash-zoom-in", "fpv-drone", "bullet-time", "crane-up", "dolly-zoom"];
  const list = expanded ? MOTIONS : MOTIONS.filter((m) => featured.includes(m.id) || m.id === motion);
  const current = MOTIONS.find((m) => m.id === motion);

  return (
    <section>
      <Label
        hint={current ? current.name : "Hover to preview"}
        right={
          <button onClick={() => setExpanded(!expanded)} className="flex items-center gap-1 text-[12px] text-muted hover:text-fg">
            {expanded ? "Fewer" : `All ${MOTIONS.length}`}
            <ChevronDown className={clsx("size-3.5 transition-transform", expanded && "rotate-180")} />
          </button>
        }
      >
        Camera motion
      </Label>
      <div className="grid grid-cols-4 gap-x-2 gap-y-2.5">
        <MotionTile m={null} active={!motion} onClick={() => setComposer(kind, { motion: undefined })} />
        {list.map((m) => (
          <MotionTile key={m.id} m={m} active={motion === m.id} onClick={() => setComposer(kind, { motion: motion === m.id ? undefined : m.id })} />
        ))}
      </div>
    </section>
  );
}

export function StylePicker({ kind }: { kind: MediaKind }) {
  const style = useApp((s) => s.composer[kind].style);
  const setComposer = useApp((s) => s.setComposer);
  return (
    <section>
      <Label hint={style ? undefined : "Optional"}>Style</Label>
      <div className="flex flex-wrap gap-1.5">
        {STYLES.map((s) => (
          <button
            key={s.id}
            onClick={() => setComposer(kind, { style: style === s.id ? undefined : s.id })}
            aria-pressed={style === s.id}
            title={s.prompt}
            className={clsx(
              "flex items-center gap-1.5 rounded-full py-1 pr-3 pl-1 text-[12.5px] transition-colors",
              style === s.id ? "bg-lav text-ink" : "bg-raised/70 text-muted hover:text-fg",
            )}
          >
            <span className="size-5 rounded-full" style={{ background: `linear-gradient(135deg, ${s.swatch[0]}, ${s.swatch[1]})` }} />
            {s.name}
          </button>
        ))}
      </div>
    </section>
  );
}

export function DirectorPanel({ kind }: { kind: MediaKind }) {
  const shot = useApp((s) => s.composer[kind].shot);
  const setComposer = useApp((s) => s.setComposer);
  const [open, setOpen] = useState(Object.values(shot).some(Boolean));
  const chosen = Object.values(shot).filter(Boolean).length;

  const set = (key: keyof ShotSettings, id: string) =>
    setComposer(kind, { shot: { ...shot, [key]: shot[key] === id ? undefined : id } });

  return (
    <section className="rounded-[var(--radius-panel)] border border-line/70">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 px-4 py-3 text-left" aria-expanded={open}>
        <span className="text-[13px] font-semibold">Direct the shot</span>
        <span className="text-[12px] text-dim">{chosen ? `${chosen} set` : "Framing, lens and light"}</span>
        <ChevronDown className={clsx("ml-auto size-4 text-muted transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="space-y-3 px-4 pb-4">
          {(Object.keys(SHOT_OPTIONS) as (keyof ShotSettings)[]).map((key) => (
            <div key={key}>
              <div className="mb-1.5 text-[12px] text-muted">{SHOT_OPTIONS[key].label}</div>
              <div className="flex flex-wrap gap-1">
                {SHOT_OPTIONS[key].options.map((o) => (
                  <button
                    key={o.id}
                    onClick={() => set(key, o.id)}
                    aria-pressed={shot[key] === o.id}
                    className={clsx(
                      "rounded-md px-2 py-1 text-[12px] transition-colors",
                      shot[key] === o.id ? "bg-lav text-ink" : "bg-raised/70 text-muted hover:text-fg",
                    )}
                  >
                    {o.name}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
