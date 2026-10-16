// Open-weights models served by ComfyUI workflows (run locally through
// comfy-api-proxy, or on Comfy Cloud). Workflow graphs live in /workflows as
// API-format JSON plus "bindings" that say which node inputs receive the prompt,
// seed, size, frames and images.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { WORKFLOW_DIR } from "../config";
import type { BuildContext, WorkflowFile, WorkflowModelDef } from "./types";

interface Family {
  id: string;
  name: string;
  vendor: string;
  tagline: string;
  kind: "image" | "video";
  badges: string[];
  /** mode → workflow file id */
  files: Partial<Record<"t2i" | "edit" | "t2v" | "i2v" | "flf2v", string>>;
  typicalSeconds: number;
  audio?: boolean;
}

const FAMILIES: Family[] = [
  {
    id: "local/z-image-turbo",
    name: "Z-Image Turbo",
    vendor: "Tongyi-MAI",
    tagline: "Photoreal text-to-image in seconds on your own GPU",
    kind: "image",
    badges: ["OPEN", "FAST"],
    files: { t2i: "z-image-turbo" },
    typicalSeconds: 15,
  },
  {
    id: "local/qwen-image-edit",
    name: "Qwen Image Edit",
    vendor: "Alibaba Qwen",
    tagline: "Edit and combine up to 3 images with an instruction",
    kind: "image",
    badges: ["OPEN", "EDIT"],
    files: { edit: "qwen-image-edit-2511" },
    typicalSeconds: 40,
  },
  {
    id: "local/ltx-2",
    name: "LTX-2",
    vendor: "Lightricks",
    tagline: "Open video model with synchronized audio",
    kind: "video",
    badges: ["OPEN", "AUDIO"],
    files: { t2v: "ltx2-t2v", i2v: "ltx2-i2v", flf2v: "ltx2-flf2v" },
    typicalSeconds: 130,
    audio: true,
  },
  {
    id: "local/minimax-h3",
    name: "MiniMax H3 Open",
    vendor: "MiniMax",
    tagline: "Hailuo-grade motion running on your machine",
    kind: "video",
    badges: ["OPEN", "NEW"],
    files: { t2v: "minimax-h3-t2v", i2v: "minimax-h3-i2v", flf2v: "minimax-h3-flf2v" },
    typicalSeconds: 105,
    audio: true,
  },
  {
    id: "local/fasth3",
    name: "FastH3",
    vendor: "FastVideo",
    tagline: "8-step distilled H3 for quick local drafts",
    kind: "video",
    badges: ["OPEN", "FAST"],
    files: { t2v: "fasth3-t2v", i2v: "fasth3-i2v", flf2v: "fasth3-flf2v" },
    typicalSeconds: 75,
    audio: true,
  },
];

function loadWorkflowFiles(): Map<string, WorkflowFile> {
  const files = new Map<string, WorkflowFile>();
  let names: string[] = [];
  try {
    names = readdirSync(WORKFLOW_DIR).filter((n) => n.endsWith(".json"));
  } catch {
    return files;
  }
  for (const name of names) {
    try {
      const wf = JSON.parse(readFileSync(join(WORKFLOW_DIR, name), "utf8")) as WorkflowFile;
      if (wf?.id && wf.graph && wf.bindings) files.set(wf.id, wf);
    } catch (err) {
      console.warn(`[workflows] skipping ${name}: ${(err as Error).message}`);
    }
  }
  return files;
}

export function loadWorkflowModels(): WorkflowModelDef[] {
  const available = loadWorkflowFiles();
  const models: WorkflowModelDef[] = [];

  for (const fam of FAMILIES) {
    const files: Record<string, WorkflowFile> = {};
    for (const [mode, fileId] of Object.entries(fam.files)) {
      const wf = fileId ? available.get(fileId) : undefined;
      if (wf) files[mode] = wf;
    }
    if (!Object.keys(files).length) continue;

    const required = new Map<string, { folder: string; file: string; url?: string }>();
    for (const wf of Object.values(files)) for (const m of wf.required_models ?? []) required.set(`${m.folder}/${m.file}`, m);

    const any = Object.values(files)[0];
    const editFile = files.edit;
    const refSlots = editFile ? ["image_1", "image_2", "image_3"].filter((k) => editFile.bindings[k]).length : 0;
    const video = fam.kind === "video";

    models.push({
      id: fam.id,
      engine: "workflow",
      kind: fam.kind,
      name: fam.name,
      vendor: fam.vendor,
      tagline: fam.tagline,
      badges: fam.badges,
      features: {
        text: Boolean(files.t2i || files.t2v),
        references: refSlots,
        startFrame: Boolean(files.i2v || files.flf2v),
        endFrame: Boolean(files.flf2v),
        audio: Boolean(fam.audio),
        negativePrompt: Object.values(files).some((f) => f.bindings.negative),
        seed: true,
      },
      aspectRatios: video ? ["16:9", "9:16", "1:1", "4:3", "3:4"] : ["1:1", "3:4", "4:3", "9:16", "16:9", "2:3", "3:2"],
      resolutions: video
        ? [
            { value: "480p", label: "480p" },
            { value: "720p", label: "720p" },
          ]
        : [
            { value: "1MP", label: "1 MP" },
            { value: "2MP", label: "2 MP" },
          ],
      durations: video ? [3, 5, 8] : [],
      maxCount: 4,
      defaults: video ? { aspectRatio: "16:9", resolution: "480p", duration: 5, audio: true } : { aspectRatio: "3:4", resolution: "1MP" },
      typicalSeconds: fam.typicalSeconds,
      files,
      requiredModels: [...required.values()],
      pick(ctx: BuildContext): WorkflowFile {
        if (files.edit && (ctx.refs.length || !files.t2i)) return files.edit;
        if (ctx.start && ctx.end && files.flf2v) return files.flf2v;
        if (ctx.start && files.i2v) return files.i2v;
        if (ctx.start && files.flf2v) return files.flf2v;
        const fallback = files.t2v ?? files.t2i ?? files.i2v ?? files.flf2v ?? files.edit;
        if (!fallback) throw new Error("no workflow available");
        return fallback;
      },
    });
  }
  return models;
}
