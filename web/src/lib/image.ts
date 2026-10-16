// Prepares images in the browser before upload: downscale huge photos and
// re-encode to JPEG/PNG so every model accepts them and requests stay small.

const MAX_SIDE = 2048;

export async function prepareImage(file: File): Promise<{ blob: Blob; name: string }> {
  if (!file.type.startsWith("image/")) throw new Error("That file isn't an image.");
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error("This image format can't be read. Try PNG or JPEG.");
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const keepAsIs = scale === 1 && (file.type === "image/jpeg" || file.type === "image/png") && file.size < 8 * 1024 * 1024;
  if (keepAsIs) {
    bitmap.close();
    return { blob: file, name: file.name };
  }
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not process the image.");
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const png = file.type === "image/png";
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, png ? "image/png" : "image/jpeg", 0.92));
  if (!blob) throw new Error("Could not process the image.");
  const base = file.name.replace(/\.[^.]+$/, "") || "image";
  return { blob, name: `${base}.${png ? "png" : "jpg"}` };
}

export function imageFromDataTransfer(dt: DataTransfer): File | null {
  for (const item of Array.from(dt.items)) {
    if (item.kind === "file" && item.type.startsWith("image/")) return item.getAsFile();
  }
  return null;
}

/** Drag payload used when dragging a finished take onto a frame or reference slot. */
export const TAKE_MIME = "application/x-comfield-take";
