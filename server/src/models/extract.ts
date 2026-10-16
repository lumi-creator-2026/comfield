import type { MediaKind } from "../../../shared/types";
import type { MediaRef } from "./types";

// Keys whose values are never the generated asset itself.
const SKIP_KEYS = new Set([
  "last_frame_url",
  "watermark_url",
  "draft_cache",
  "status_url",
  "response_url",
  "cancel_url",
  "callback_url",
  "mp3_url",
  "wav_url",
  "poster",
  "thumbnail",
  "thumbnail_url",
  "cover_image_url",
]);

const URL_KEYS = new Set(["url", "sample", "video_url", "image_url", "uri", "fileuri", "video", "image", "output", "download_url", "signed_url"]);
const B64_KEYS = new Set(["b64_json", "bytesbase64encoded", "base64", "b64"]);

const IMAGE_EXT = /\.(png|jpe?g|webp|gif)(\?|$)/i;
const VIDEO_EXT = /\.(mp4|mov|webm)(\?|$)/i;

/**
 * Walks a provider's native result and collects the generated media. Comfy Router
 * returns each model's own shape (BFL `result.sample`, Seedance `content.video_url`,
 * OpenAI `data[].b64_json`, Gemini `inlineData`, ...), so this looks for the
 * well-known spellings rather than one envelope.
 */
export function extractMedia(data: unknown, kind: MediaKind): MediaRef[] {
  const found: MediaRef[] = [];
  const seen = new Set<string>();

  const add = (ref: MediaRef) => {
    const key = "url" in ref ? ref.url : ref.base64.slice(0, 64) + ref.base64.length;
    if (seen.has(key)) return;
    seen.add(key);
    found.push(ref);
  };

  const visit = (node: unknown, parentKey: string, parent: Record<string, unknown> | null) => {
    if (node == null) return;
    if (typeof node === "string") {
      const key = parentKey.toLowerCase();
      if (SKIP_KEYS.has(key)) return;
      if (/^https?:\/\//i.test(node) && (URL_KEYS.has(key) || IMAGE_EXT.test(node) || VIDEO_EXT.test(node))) {
        const mime = typeof parent?.mimeType === "string" ? parent.mimeType : typeof parent?.mime_type === "string" ? parent.mime_type : undefined;
        add({ url: node, mime });
        return;
      }
      if (node.startsWith("data:") && node.includes(";base64,")) {
        const [head, b64] = node.split(";base64,");
        add({ base64: b64, mime: head.slice(5) });
        return;
      }
      if ((B64_KEYS.has(key) || (key === "data" && parent && typeof parent.mimeType === "string")) && node.length > 200) {
        const mime =
          (typeof parent?.mimeType === "string" && parent.mimeType) ||
          (typeof parent?.mime_type === "string" && parent.mime_type) ||
          undefined;
        add({ base64: node, mime });
      }
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) visit(item, parentKey, parent);
      return;
    }
    if (typeof node === "object") {
      const obj = node as Record<string, unknown>;
      if (obj.thought === true) return; // Gemini reasoning parts
      for (const [k, v] of Object.entries(obj)) visit(v, k, obj);
    }
  };

  visit(data, "", null);

  // Prefer assets that match the requested kind when the result mixes both.
  const matches = found.filter((ref) => {
    const hint = ref.mime ?? ("url" in ref ? (VIDEO_EXT.test(ref.url) ? "video/" : IMAGE_EXT.test(ref.url) ? "image/" : "") : "");
    return !hint || hint.startsWith(kind);
  });
  return matches.length ? matches : found;
}

/** Pulls a human-readable failure reason out of a native result, if it has one. */
export function extractFailure(data: unknown): string | undefined {
  if (!data || typeof data !== "object") return undefined;
  const d = data as Record<string, any>;
  const candidates = [
    d.error?.message,
    d.task?.error?.message,
    d.data?.task_status_msg,
    d.message && d.code && d.code !== 0 ? d.message : undefined,
    d.promptFeedback?.blockReasonMessage,
    d.promptFeedback?.blockReason,
    d.block_reason,
    typeof d.status === "string" && /moderated/i.test(d.status) ? d.status : undefined,
  ];
  return candidates.find((c) => typeof c === "string" && c.length > 0);
}
