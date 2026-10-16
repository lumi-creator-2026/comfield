import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Upload } from "../../shared/types";
import { UPLOAD_DIR } from "./config";
import { extFor, imageSize, sniffMime } from "./media";
import type { ImageInput } from "./models/types";
import { store, type StoredUpload } from "./store";

const MAX_BYTES = 25 * 1024 * 1024;

export async function saveUpload(bytes: Uint8Array, name?: string): Promise<Upload> {
  if (bytes.byteLength > MAX_BYTES) throw new Error("Image is larger than 25 MB.");
  const mime = sniffMime(bytes);
  if (!mime?.startsWith("image/")) throw new Error("Only PNG, JPEG, WebP or GIF images are supported.");
  const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 24);
  const existing = store.getUpload(hash);
  if (existing && existsSync(existing.path)) return publicUpload(existing);
  const file = `${hash}.${extFor(mime)}`;
  const path = join(UPLOAD_DIR, file);
  await writeFile(path, bytes);
  const size = imageSize(bytes);
  const stored: StoredUpload = {
    id: hash,
    url: `/uploads/${file}`,
    mime,
    bytes: bytes.byteLength,
    name,
    path,
    createdAt: Date.now(),
    ...size,
  };
  store.putUpload(stored);
  return publicUpload(stored);
}

/** Registers an existing generated image (e.g. "Animate this") as an upload. */
export async function uploadFromMedia(path: string): Promise<Upload> {
  const bytes = new Uint8Array(await readFile(path));
  return saveUpload(bytes);
}

function publicUpload(u: StoredUpload): Upload {
  const { path, createdAt, ...rest } = u;
  void path;
  void createdAt;
  return rest;
}

export async function loadImageInput(id: string): Promise<ImageInput> {
  const u = store.getUpload(id);
  if (!u || !existsSync(u.path)) throw new Error("A reference image is missing. Please upload it again.");
  const base64 = (await readFile(u.path)).toString("base64");
  return {
    id,
    path: u.path,
    mime: u.mime,
    base64,
    dataUri: `data:${u.mime};base64,${base64}`,
    width: u.width,
    height: u.height,
  };
}
