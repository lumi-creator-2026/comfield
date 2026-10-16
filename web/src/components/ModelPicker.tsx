import clsx from "clsx";
import { AudioLines, Check, ChevronDown, Cpu, Cloud, Download, Film, Images, ImagePlus } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { MediaKind, ModelInfo } from "@shared/types";
import { useApp } from "../lib/store";
import { Badge, useClickOutside } from "./ui";

function Capabilities({ m }: { m: ModelInfo }) {
  const f = m.features;
  const items: { icon: typeof Film; label: string }[] = [];
  if (f.startFrame) items.push({ icon: Film, label: f.endFrame ? "Start & end frames" : "Start frame" });
  if (f.references) items.push({ icon: m.kind === "image" ? ImagePlus : Images, label: `${f.references} reference${f.references > 1 ? "s" : ""}` });
  if (f.audio) items.push({ icon: AudioLines, label: "Sound" });
  if (!items.length) return null;
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-dim">
      {items.map(({ icon: Icon, label }) => (
        <span key={label} className="flex items-center gap-1">
          <Icon className="size-3.5" /> {label}
        </span>
      ))}
    </span>
  );
}

export function ModelPicker({ kind }: { kind: MediaKind }) {
  const [open, setOpen] = useState(false);
  const allModels = useApp((s) => s.models);
  const models = useMemo(() => allModels.filter((m) => m.kind === kind), [allModels, kind]);
  const selectedId = useApp((s) => s.composer[kind].modelId);
  const selectModel = useApp((s) => s.selectModel);
  const setSettingsOpen = useApp((s) => s.setSettingsOpen);
  const navigate = useNavigate();
  const ref = useClickOutside(open, () => setOpen(false));
  const selected = models.find((m) => m.id === selectedId);

  const target = useApp((s) => s.settings?.workflowTarget ?? "local");
  const groups: { title: string; icon: typeof Cloud; note: string; items: ModelInfo[] }[] = [
    {
      title: "Open weights",
      icon: Cpu,
      note: target === "cloud" ? "ComfyUI workflows, running on Comfy Cloud" : "ComfyUI workflows on your own GPU. Free to run.",
      items: models.filter((m) => m.engine === "workflow"),
    },
    { title: "Cloud models", icon: Cloud, note: "Frontier models on Comfy Router, paid with Comfy credits", items: models.filter((m) => m.engine === "router") },
  ];

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 rounded-[var(--radius-panel)] border border-line bg-raised/60 px-4 py-3 text-left hover:border-dim"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-ink text-muted">
          {selected?.engine === "workflow" ? <Cpu className="size-[18px]" /> : <Cloud className="size-[18px]" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-[15px] font-semibold">{selected?.name ?? "Choose a model"}</span>
            {selected?.badges.slice(0, 1).map((b) => <Badge key={b}>{b}</Badge>)}
          </span>
          <span className="block truncate text-[12.5px] text-muted">{selected ? selected.vendor : `${models.length} models`}</span>
        </span>
        <ChevronDown className={clsx("size-4 text-muted transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="rise absolute top-full right-0 left-0 z-40 mt-2 max-h-[70vh] overflow-y-auto overscroll-contain rounded-[var(--radius-panel)] border border-line bg-panel p-2 shadow-2xl shadow-black/50">
          {groups.map((g) => {
            if (!g.items.length) return null;
            // When a whole group is blocked for one reason (e.g. no API key), say it once.
            const reasons = new Set(g.items.filter((m) => !m.available).map((m) => m.unavailableReason));
            const shared = g.items.every((m) => !m.available) && reasons.size === 1 && !g.items.some((m) => m.missingModels?.length) ? [...reasons][0] : undefined;
            return (
                <div key={g.title} className="mb-1">
                  <div className="px-3 pt-2 pb-1.5">
                    <div className="flex items-center gap-2">
                      <g.icon className="size-4 text-lav" />
                      <span className="text-[13px] font-semibold">{g.title}</span>
                    </div>
                    <p className="mt-0.5 text-[12px] text-dim">{g.note}</p>
                  </div>
                  {shared && (
                    <div className="mx-2 mb-2 flex items-center gap-3 rounded-xl bg-raised px-3 py-2.5 text-[12.5px]">
                      <span className="flex-1 text-muted">{shared}</span>
                      {shared.includes("API key") && (
                        <button
                          onClick={() => {
                            setOpen(false);
                            setSettingsOpen(true);
                          }}
                          className="shrink-0 rounded-full bg-accent px-3 py-1 font-semibold text-accent-ink"
                        >
                          Add key
                        </button>
                      )}
                    </div>
                  )}
                  {g.items.map((m) => {
                    const Row = m.available ? "button" : "div";
                    return (
                      <Row
                        key={m.id}
                        onClick={() => {
                          if (!m.available) return;
                          selectModel(kind, m.id);
                          setOpen(false);
                        }}
                        className={clsx(
                          "group flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left",
                          m.available && "hover:bg-raised",
                          m.id === selectedId && "bg-raised",
                        )}
                      >
                        <span className="min-w-0 flex-1 space-y-1">
                          <span className={clsx("block space-y-1", !m.available && "opacity-55")}>
                            <span className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold">{m.name}</span>
                              <span className="text-[12px] text-dim">{m.vendor}</span>
                              {m.badges
                                .filter((b) => b !== "AUDIO" && b !== "EDIT")
                                .slice(0, 2)
                                .map((b) => (
                                  <Badge key={b}>{b}</Badge>
                                ))}
                            </span>
                            <span className="block text-[12.5px] text-muted">{m.tagline}</span>
                            {m.available || shared ? (
                              <Capabilities m={m} />
                            ) : (
                              <span className="block text-[12px] text-muted">{m.unavailableReason}</span>
                            )}
                            {m.missingModels && m.missingModels.length > 0 && (
                              <span className="block space-y-0.5 pt-0.5 text-[11.5px] text-dim">
                                {m.missingModels.map((f) => (
                                  <span key={f.file} className="block truncate">
                                    models/{f.folder}/{f.file}
                                  </span>
                                ))}
                              </span>
                            )}
                          </span>
                          {m.missingModels && m.missingModels.length > 0 && (
                            <button
                              onClick={() => {
                                setOpen(false);
                                navigate(`/models?model=${encodeURIComponent(m.id)}`);
                              }}
                              className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-raised px-3 py-1 text-[12px] font-semibold text-fg hover:bg-hover"
                            >
                              <Download className="size-3" /> Download in Models
                            </button>
                          )}
                        </span>
                        {m.id === selectedId && <Check className="mt-1 size-4 text-accent" />}
                      </Row>
                    );
                  })}
                </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
