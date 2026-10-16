import clsx from "clsx";
import { X } from "lucide-react";
import { useApp } from "../lib/store";

export function Toasts() {
  const toasts = useApp((s) => s.toasts);
  const drop = useApp((s) => s.dropToast);
  return (
    <div className="pointer-events-none fixed bottom-4 left-1/2 z-[70] flex w-[min(92vw,440px)] -translate-x-1/2 flex-col gap-2" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={clsx(
            "rise pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 text-[13.5px] shadow-2xl shadow-black/40",
            t.tone === "error" ? "border-danger/40 bg-[#2f1d24] text-fg" : "border-line bg-raised text-fg",
          )}
        >
          <span className="flex-1">{t.text}</span>
          {t.action && (
            <button
              className="font-semibold text-accent hover:underline"
              onClick={() => {
                t.action!.run();
                drop(t.id);
              }}
            >
              {t.action.label}
            </button>
          )}
          <button onClick={() => drop(t.id)} className="text-dim hover:text-fg" aria-label="Dismiss">
            <X className="size-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
