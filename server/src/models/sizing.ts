/** Parses "16:9" into a width/height ratio. Unknown values fall back to 1. */
export function ratioOf(aspect: string): number {
  const m = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(aspect);
  if (!m) return 1;
  return Number(m[1]) / Number(m[2]);
}

/**
 * Picks pixel dimensions for an aspect ratio near a target pixel count, snapped
 * to a multiple and kept inside [minPixels, maxPixels].
 */
export function dimsFor(
  aspect: string,
  targetPixels: number,
  opts: { multiple?: number; minPixels?: number; maxPixels?: number; maxSide?: number } = {},
): { width: number; height: number } {
  const multiple = opts.multiple ?? 16;
  const r = ratioOf(aspect);
  let h = Math.sqrt(targetPixels / r);
  let w = h * r;
  if (opts.maxSide && Math.max(w, h) > opts.maxSide) {
    const s = opts.maxSide / Math.max(w, h);
    w *= s;
    h *= s;
  }
  // On coarse grids (e.g. 64 px) rounding each side separately distorts the shape,
  // so try nearby grid sizes and keep the one closest in shape and pixel count.
  const snap = (v: number) => Math.max(multiple, Math.round(v / multiple) * multiple);
  const pixels = w * h;
  let width = snap(w);
  let height = snap(h);
  let best = Infinity;
  for (const hh of [Math.floor(h / multiple), Math.ceil(h / multiple)].map((n) => Math.max(1, n) * multiple)) {
    for (const ww of [Math.floor((hh * r) / multiple), Math.ceil((hh * r) / multiple)].map((n) => Math.max(1, n) * multiple)) {
      const score = Math.abs(Math.log(ww / hh / r)) + 0.25 * Math.abs(Math.log((ww * hh) / pixels));
      if (score < best) {
        best = score;
        width = ww;
        height = hh;
      }
    }
  }
  // Nudge up/down by one step until the pixel count fits the bounds.
  for (let i = 0; i < 64 && opts.minPixels && width * height < opts.minPixels; i++) {
    if (width / height < r) width += multiple;
    else height += multiple;
  }
  for (let i = 0; i < 64 && opts.maxPixels && width * height > opts.maxPixels; i++) {
    if (width / height > r) width -= multiple;
    else height -= multiple;
  }
  return { width, height };
}

/** Picks the closest aspect ratio from a list for an image of the given size. */
export function closestAspect(width: number, height: number, options: string[]): string {
  const r = width / height;
  let best = options[0];
  let bestDiff = Infinity;
  for (const opt of options) {
    if (!/^\d/.test(opt)) continue;
    const diff = Math.abs(Math.log(ratioOf(opt) / r));
    if (diff < bestDiff) {
      best = opt;
      bestDiff = diff;
    }
  }
  return best;
}
