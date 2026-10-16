import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { MediaKind, MediaOutput } from "../../shared/types";
import { MEDIA_DIR } from "./config";

const EXT_BY_MIME: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
};

export function extFor(mime: string): string {
  return EXT_BY_MIME[mime.split(";")[0].trim().toLowerCase()] ?? "bin";
}

/** Detects common image/video containers from their magic bytes. */
export function sniffMime(bytes: Uint8Array): string | undefined {
  const b = bytes;
  if (b.length < 12) return undefined;
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP") return "image/webp";
  if (ascii(b, 0, 3) === "GIF") return "image/gif";
  if (ascii(b, 4, 8) === "ftyp") {
    const brand = ascii(b, 8, 12);
    return brand === "qt  " ? "video/quicktime" : "video/mp4";
  }
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "video/webm";
  return undefined;
}

function ascii(b: Uint8Array, start: number, end: number): string {
  return String.fromCharCode(...b.subarray(start, end));
}

/** Reads pixel dimensions from PNG, JPEG, WebP or GIF headers. */
export function imageSize(b: Uint8Array): { width: number; height: number } | undefined {
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const mime = sniffMime(b);
  try {
    if (mime === "image/png") return { width: view.getUint32(16), height: view.getUint32(20) };
    if (mime === "image/gif") return { width: view.getUint16(6, true), height: view.getUint16(8, true) };
    if (mime === "image/webp") {
      const chunk = ascii(b, 12, 16);
      if (chunk === "VP8 ") return { width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff };
      if (chunk === "VP8L") {
        const bits = view.getUint32(21, true);
        return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
      }
      if (chunk === "VP8X") {
        const w = 1 + (b[24] | (b[25] << 8) | (b[26] << 16));
        const h = 1 + (b[27] | (b[28] << 8) | (b[29] << 16));
        return { width: w, height: h };
      }
    }
    if (mime === "image/jpeg") {
      let i = 2;
      while (i < b.length) {
        if (b[i] !== 0xff) {
          i++;
          continue;
        }
        const marker = b[i + 1];
        const len = view.getUint16(i + 2);
        if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
          return { height: view.getUint16(i + 5), width: view.getUint16(i + 7) };
        }
        i += 2 + len;
      }
    }
  } catch {
    return undefined;
  }
  return undefined;
}

/** Reads video dimensions from an MP4/MOV track header ('tkhd' box, 16.16 fixed point). */
export function mp4Size(b: Uint8Array): { width: number; height: number } | undefined {
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  // The moov box is usually near the start (faststart) but may sit at the end.
  for (let i = 4; i < b.length - 4; i++) {
    if (b[i] !== 0x74 || b[i + 1] !== 0x6b || b[i + 2] !== 0x68 || b[i + 3] !== 0x64) continue; // "tkhd"
    const start = i - 4;
    const size = view.getUint32(start);
    if (size < 84 || start + size > b.length) continue;
    const width = view.getUint32(start + size - 8) / 65536;
    const height = view.getUint32(start + size - 4) / 65536;
    if (width > 0 && height > 0) return { width: Math.round(width), height: Math.round(height) };
  }
  return undefined;
}

/** Saves bytes for a generation's output and returns the public descriptor. */
export async function saveOutput(
  generationId: string,
  index: number,
  bytes: Uint8Array,
  kind: MediaKind,
  mimeHint?: string,
): Promise<MediaOutput> {
  const sniffed = sniffMime(bytes);
  const mime = sniffed ?? mimeHint ?? (kind === "video" ? "video/mp4" : "image/png");
  const type: MediaKind = mime.startsWith("video/") ? "video" : mime.startsWith("image/") ? "image" : kind;
  const dir = join(MEDIA_DIR, generationId);
  await mkdir(dir, { recursive: true });
  const name = `${index + 1}.${extFor(mime)}`;
  await writeFile(join(dir, name), bytes);
  const size = type === "image" ? imageSize(bytes) : mp4Size(bytes);
  return { url: `/media/${generationId}/${name}`, type, mime, ...size };
}

/** Downloads a remote asset (the URLs providers hand back expire, so we keep a copy). */
export async function downloadBytes(url: string, signal?: AbortSignal): Promise<{ bytes: Uint8Array; mime?: string }> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { signal, redirect: "follow" });
      if (!res.ok) throw new Error(`download failed: HTTP ${res.status}`);
      const bytes = new Uint8Array(await res.arrayBuffer());
      return { bytes, mime: res.headers.get("content-type")?.split(";")[0] ?? undefined };
    } catch (err) {
      lastErr = err;
      if (signal?.aborted) break;
      await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}
