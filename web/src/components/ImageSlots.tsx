import clsx from "clsx";
import { ArrowLeftRight, ImagePlus, Loader2, Plus, X } from "lucide-react";
import { useRef, useState, type DragEvent, type ReactNode } from "react";
import type { Upload } from "@shared/types";
import { api } from "../lib/api";
import { TAKE_MIME, imageFromDataTransfer, prepareImage } from "../lib/image";
import { useApp } from "../lib/store";

/** Uploads a dropped/picked file or a dragged take, returning the server-side upload. */
async function resolveDrop(e: DragEvent | null, file: File | null): Promise<Upload | null> {
  const take = e?.dataTransfer.getData(TAKE_MIME);
  if (take) {
    const { id, index } = JSON.parse(take) as { id: string; index: number };
    return api.uploadFromGeneration(id, index);
  }
  const f = file ?? (e ? imageFromDataTransfer(e.dataTransfer) : null);
  if (!f) return null;
  const { blob, name } = await prepareImage(f);
  return api.upload(blob, name);
}

function useImageDrop(onUpload: (u: Upload) => void) {
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const toast = useApp((s) => s.toast);
  const input = useRef<HTMLInputElement>(null);

  const handle = async (e: DragEvent | null, file: File | null) => {
    setBusy(true);
    try {
      const u = await resolveDrop(e, file);
      if (u) onUpload(u);
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  const dropProps = {
    onDragOver: (e: DragEvent) => {
      e.preventDefault();
      setOver(true);
    },
    onDragLeave: () => setOver(false),
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      setOver(false);
      void handle(e, null);
    },
  };
  const picker = (
    <input
      ref={input}
      type="file"
      accept="image/*"
      className="hidden"
      onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) void handle(null, f);
        e.target.value = "";
      }}
    />
  );
  return { busy, over, dropProps, picker, pick: () => input.current?.click() };
}

export function FrameSlot({
  label,
  value,
  onChange,
  disabled,
  hint,
}: {
  label: string;
  value?: Upload;
  onChange: (u?: Upload) => void;
  disabled?: boolean;
  hint?: ReactNode;
}) {
  const { busy, over, dropProps, picker, pick } = useImageDrop((u) => onChange(u));
  return (
    <div className={clsx("min-w-0 flex-1", disabled && "pointer-events-none opacity-40")}>
      <div
        {...dropProps}
        onClick={() => !value && pick()}
        role={value ? undefined : "button"}
        tabIndex={value ? undefined : 0}
        onKeyDown={(e) => !value && (e.key === "Enter" || e.key === " ") && pick()}
        className={clsx(
          "viewfinder group relative aspect-[4/3] rounded-[var(--radius-tile)] border border-dashed bg-ink/60 transition-colors",
          over ? "border-accent bg-accent/5" : value ? "border-transparent" : "border-line hover:border-dim",
          !value && "cursor-pointer",
        )}
        style={{ ["--vf-mark" as string]: value ? "rgba(243,240,247,.7)" : "rgba(167,159,179,.45)" }}
      >
        {value ? (
          <>
            <img src={value.url} alt={label} className="absolute inset-0 size-full rounded-[var(--radius-tile)] object-cover" />
            <button
              onClick={(e) => {
                e.stopPropagation();
                onChange(undefined);
              }}
              className="absolute top-1.5 right-1.5 z-10 grid size-6 place-items-center rounded-full bg-ink/80 text-fg opacity-0 group-hover:opacity-100 focus:opacity-100"
              aria-label={`Remove ${label}`}
            >
              <X className="size-3.5" />
            </button>
          </>
        ) : (
          <span className="absolute inset-0 grid place-items-center text-center text-[12px] text-muted">
            {busy ? (
              <Loader2 className="size-5 animate-spin" />
            ) : (
              <span className="flex flex-col items-center gap-1">
                <ImagePlus className="size-5" />
                {label}
              </span>
            )}
          </span>
        )}
        {picker}
      </div>
      {hint && <p className="mt-1 text-[11.5px] text-dim">{hint}</p>}
    </div>
  );
}

export function FramePair({
  start,
  end,
  onStart,
  onEnd,
  endEnabled,
}: {
  start?: Upload;
  end?: Upload;
  onStart: (u?: Upload) => void;
  onEnd: (u?: Upload) => void;
  endEnabled: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <FrameSlot label="Start frame" value={start} onChange={onStart} />
      {endEnabled && (
        <>
          <button
            onClick={() => {
              onStart(end);
              onEnd(start);
            }}
            disabled={!start && !end}
            className="grid size-7 shrink-0 place-items-center rounded-full text-dim hover:bg-raised hover:text-fg disabled:opacity-30"
            aria-label="Swap start and end frames"
            title="Swap frames"
          >
            <ArrowLeftRight className="size-3.5" />
          </button>
          <FrameSlot label="End frame" value={end} onChange={onEnd} disabled={!start && !end} />
        </>
      )}
    </div>
  );
}

export function ReferenceStrip({ items, max, onChange }: { items: Upload[]; max: number; onChange: (items: Upload[]) => void }) {
  const { busy, over, dropProps, picker, pick } = useImageDrop((u) => {
    if (items.some((i) => i.id === u.id)) return;
    onChange([...items, u].slice(0, max));
  });
  return (
    <div {...dropProps} className={clsx("flex flex-wrap gap-2 rounded-xl p-1 transition-colors", over && "bg-accent/5 outline outline-1 outline-accent")}>
      {items.map((u, i) => (
        <div key={u.id} className="group relative size-16 overflow-hidden rounded-lg bg-ink">
          <img src={u.url} alt={`Reference ${i + 1}`} className="size-full object-cover" />
          <span className="absolute bottom-0.5 left-1 font-display text-[13px] font-bold text-white drop-shadow">{i + 1}</span>
          <button
            onClick={() => onChange(items.filter((x) => x.id !== u.id))}
            className="absolute top-0.5 right-0.5 grid size-5 place-items-center rounded-full bg-ink/80 opacity-0 group-hover:opacity-100 focus:opacity-100"
            aria-label={`Remove reference ${i + 1}`}
          >
            <X className="size-3" />
          </button>
        </div>
      ))}
      {items.length < max && (
        <button
          onClick={pick}
          className="grid size-16 place-items-center rounded-lg border border-dashed border-line text-muted hover:border-dim hover:text-fg"
          aria-label="Add reference image"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
        </button>
      )}
      {picker}
    </div>
  );
}
