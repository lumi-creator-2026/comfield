export function elapsed(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return `${m}m ${String(s % 60).padStart(2, "0")}s`;
}

export function relativeTime(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 60_000) return "just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} min ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} h ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function money(amount?: string): string | null {
  if (!amount) return null;
  const n = Number(amount);
  if (!Number.isFinite(n)) return null;
  return n < 0.01 ? "<$0.01" : `$${n.toFixed(n < 1 ? 2 : 2)}`;
}

/** CSS aspect-ratio value from "16:9". */
export function cssAspect(ratio?: string): string {
  const m = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(ratio ?? "");
  return m ? `${m[1]} / ${m[2]}` : "1 / 1";
}

const COMMON_RATIOS = ["1:1", "4:5", "5:4", "3:4", "4:3", "2:3", "3:2", "9:16", "16:9", "21:9", "9:21"];

/** Nearest familiar aspect label for real pixel dimensions (e.g. 544×736 → 3:4). */
export function aspectLabel(width: number, height: number): string {
  const r = width / height;
  let best = COMMON_RATIOS[0];
  let diff = Infinity;
  for (const label of COMMON_RATIOS) {
    const [w, h] = label.split(":").map(Number);
    const d = Math.abs(Math.log(w / h / r));
    if (d < diff) {
      diff = d;
      best = label;
    }
  }
  return best;
}

export function takeLetter(index: number): string {
  return String.fromCharCode(65 + (index % 26));
}

export function bytes(n?: number | null): string {
  if (!n) return "";
  if (n >= 1e9) return `${(n / 1e9).toFixed(n >= 1e11 ? 0 : 1)} GB`;
  if (n >= 1e6) return `${Math.round(n / 1e6)} MB`;
  return `${Math.max(1, Math.round(n / 1e3))} KB`;
}

export function eta(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "";
  if (seconds < 60) return "under a minute left";
  if (seconds < 3600) return `${Math.round(seconds / 60)} min left`;
  return `${(seconds / 3600).toFixed(1)} h left`;
}
