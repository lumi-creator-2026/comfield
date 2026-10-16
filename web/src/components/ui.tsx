import clsx from "clsx";
import { useEffect, useRef, type ReactNode } from "react";

export function Label({ children, hint, right }: { children: ReactNode; hint?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2 flex items-baseline gap-2">
      <span className="text-[13px] font-semibold text-fg">{children}</span>
      {hint && <span className="text-[12px] text-dim">{hint}</span>}
      {right && <span className="ml-auto">{right}</span>}
    </div>
  );
}

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  size = "md",
}: {
  value: T;
  options: { value: T; label: ReactNode; title?: string; disabled?: boolean }[];
  onChange: (v: T) => void;
  size?: "sm" | "md";
}) {
  return (
    <div className="flex flex-wrap gap-1 rounded-xl bg-ink/60 p-1" role="radiogroup">
      {options.map((o) => (
        <button
          key={String(o.value)}
          role="radio"
          aria-checked={o.value === value}
          title={o.title}
          disabled={o.disabled}
          onClick={() => onChange(o.value)}
          className={clsx(
            "flex-1 rounded-lg font-medium whitespace-nowrap transition-colors disabled:opacity-35",
            size === "sm" ? "px-2 py-1 text-[12px]" : "px-2.5 py-1.5 text-[13px]",
            o.value === value ? "bg-raised text-fg shadow-[inset_0_0_0_1px_var(--color-line)]" : "text-muted hover:text-fg",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={clsx("relative h-6 w-10 rounded-full transition-colors", checked ? "bg-accent" : "bg-line")}
    >
      <span
        className={clsx(
          "absolute top-1 size-4 rounded-full transition-all",
          checked ? "left-5 bg-accent-ink" : "left-1 bg-muted",
        )}
      />
    </button>
  );
}

export function useClickOutside(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);
  return ref;
}

export function Badge({ children }: { children: ReactNode }) {
  const tone =
    children === "OPEN"
      ? "bg-ok/15 text-ok"
      : children === "NEW"
        ? "bg-accent/15 text-accent"
        : children === "TOP"
          ? "bg-lav/20 text-lav"
          : "bg-raised text-muted";
  const text: Record<string, string> = { OPEN: "Open weights", NEW: "New", TOP: "Top pick", FAST: "Fast", EDIT: "Edits", AUDIO: "Audio", "4K": "4K" };
  return <span className={clsx("rounded-md px-1.5 py-0.5 text-[11px] font-semibold", tone)}>{text[String(children)] ?? children}</span>;
}
