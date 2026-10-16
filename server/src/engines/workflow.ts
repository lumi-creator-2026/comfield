// Runs open-weights ComfyUI workflows through the official Comfy SDK (Comfy API v2).
// Target "local" = your own ComfyUI behind comfy-api-proxy; "cloud" = Comfy Cloud.
// Same code either way: only COMFY_BASE_URL and the key differ.

import { writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { Comfy, type Job } from "@comfyorg/sdk";
import type { Generation, MediaOutput } from "../../../shared/types";
import { getApiKey, getSettings, MEDIA_DIR } from "../config";
import { toFriendlyError } from "../errors";
import { ensureProxy, proxyState } from "../local/comfyui";
import { saveOutput } from "../media";
import { dimsFor } from "../models/sizing";
import type { BuildContext, WorkflowFile, WorkflowModelDef } from "../models/types";
import { store } from "../store";

const controllers = new Map<string, AbortController>();
const jobs = new Map<string, Job>();

function makeClient(target: "local" | "cloud"): Comfy {
  const { proxyUrl } = getSettings();
  // The SDK reads COMFY_BASE_URL at construction; set it just for this call.
  const previous = process.env.COMFY_BASE_URL;
  try {
    if (target === "local") {
      process.env.COMFY_BASE_URL = proxyUrl;
      return new Comfy({ clientInfo: "comfield" });
    }
    delete process.env.COMFY_BASE_URL;
    const apiKey = getApiKey();
    if (!apiKey) throw new Error("Add your Comfy API key in Settings to run workflows on Comfy Cloud.");
    return new Comfy({ apiKey, clientInfo: "comfield" });
  } finally {
    if (previous === undefined) delete process.env.COMFY_BASE_URL;
    else process.env.COMFY_BASE_URL = previous;
  }
}

async function clientFor(target: "local" | "cloud"): Promise<Comfy> {
  if (target === "local" && !(await ensureProxy())) {
    throw new Error(proxyState().lastError ?? "comfy-api-proxy is not available.");
  }
  return makeClient(target);
}

/** Frame count for a duration, honoring rules like "8n+1" (LTX) or "4n+1" (Wan-style VAEs). */
export function framesFor(seconds: number, fps: number, wf: WorkflowFile): number {
  let frames = Math.round(seconds * fps);
  const rule = wf.constraints?.length_rule ?? "";
  const m = /^(\d+)n\s*\+\s*(\d+)$/.exec(rule.replace(/\s/g, ""));
  if (m) {
    const step = Number(m[1]);
    const plus = Number(m[2]);
    frames = Math.max(1, Math.round((frames - plus) / step)) * step + plus;
  }
  const min = wf.constraints?.min_length;
  const max = wf.constraints?.max_length;
  if (min && frames < min) frames = min;
  if (max && frames > max) {
    frames = max;
  }
  return frames;
}

function sizeFor(ctx: BuildContext, wf: WorkflowFile, kind: "image" | "video"): { width: number; height: number } {
  const targets: Record<string, number> = {
    "1MP": 1024 * 1024,
    "2MP": 1536 * 1536,
    "480p": 854 * 480,
    "720p": 1280 * 720,
  };
  const pixels = targets[ctx.resolution] ?? (kind === "video" ? targets["480p"] : targets["1MP"]);
  // Image-to-video follows the start frame's shape so the subject isn't cropped.
  let aspect = ctx.aspectRatio;
  const frame = ctx.start ?? (kind === "image" ? ctx.refs[0] : undefined);
  if (frame?.width && frame?.height && (ctx.start || wf.mode === "edit")) aspect = `${frame.width}:${frame.height}`;
  const cap = wf.constraints?.max_pixels;
  return dimsFor(aspect, cap ? Math.min(pixels, cap) : pixels, {
    multiple: wf.constraints?.size_multiple ?? 32,
    maxSide: wf.constraints?.max_side,
    maxPixels: cap,
  });
}

export function prepareGraph(
  wf: WorkflowFile,
  ctx: BuildContext,
  kind: "image" | "video",
): { graph: WorkflowFile["graph"]; images: { binding: string; path: string }[] } {
  const graph = structuredClone(wf.graph);
  const set = (key: string, value: unknown) => {
    for (const b of wf.bindings[key] ?? []) {
      if (graph[b.node]) graph[b.node].inputs[b.input] = value;
    }
  };

  set("prompt", ctx.prompt);
  if (ctx.negative) set("negative", ctx.negative);
  set("seed", ctx.seed ?? Math.floor(Math.random() * 2 ** 31));
  set("batch", 1);
  const { width, height } = sizeFor(ctx, wf, kind);
  set("width", width);
  set("height", height);
  if (kind === "video") {
    const fps = Number(wf.defaults.fps ?? 24);
    set("fps", fps);
    set("length", framesFor(ctx.duration, fps, wf));
  }

  const images: { binding: string; path: string }[] = [];
  const slots: [string, string | undefined][] =
    wf.mode === "edit"
      ? [
          ["image_1", ctx.refs[0]?.path],
          ["image_2", ctx.refs[1]?.path],
          ["image_3", ctx.refs[2]?.path],
        ]
      : [
          ["image_1", ctx.start?.path],
          ["end_image", ctx.end?.path],
        ];
  for (const [binding, path] of slots) {
    if (!wf.bindings[binding]) continue;
    if (path) {
      images.push({ binding, path });
      continue;
    }
    const opt = wf.optional?.[binding];
    if (!opt) throw new Error(`This workflow needs an image for "${binding.replace("_", " ")}".`);
    for (const n of opt.remove_nodes ?? []) delete graph[n];
    for (const r of opt.remove_inputs ?? []) if (graph[r.node]) delete graph[r.node].inputs[r.input];
  }
  return { graph, images };
}

export async function runWorkflow(gen: Generation, model: WorkflowModelDef, ctx: BuildContext): Promise<void> {
  const controller = new AbortController();
  controllers.set(gen.id, controller);
  const target = getSettings().workflowTarget;
  try {
    store.update(gen.id, { progressText: target === "local" ? "Connecting to ComfyUI…" : "Connecting to Comfy Cloud…" });
    const client = await clientFor(target);
    const wfFile = model.pick(ctx);
    const { graph, images } = prepareGraph(wfFile, ctx, model.kind);
    const wf = client.workflows.fromJson(graph);
    for (const img of images) {
      const asset = client.assets.fromFile(img.path);
      for (const b of wfFile.bindings[img.binding]) wf.setInput(b.node, b.input, asset);
    }
    const job = await client.submit(wf, {
      idempotencyKey: gen.id,
      signal: controller.signal,
      apiKey: target === "cloud" ? getApiKey() : undefined,
    });
    jobs.set(gen.id, job);
    store.update(gen.id, { remote: { jobId: job.id, target }, progressText: "Queued on ComfyUI" });
    await follow(gen.id, job, model, wfFile, controller.signal);
  } catch (err) {
    fail(gen.id, err);
  } finally {
    controllers.delete(gen.id);
    jobs.delete(gen.id);
  }
}

export async function resumeWorkflow(gen: Generation, model: WorkflowModelDef): Promise<void> {
  const jobId = gen.remote?.jobId;
  const target = (gen.remote?.target as "local" | "cloud" | undefined) ?? getSettings().workflowTarget;
  if (!jobId) {
    fail(gen.id, new Error("Interrupted before it was submitted. Please retry."));
    return;
  }
  const controller = new AbortController();
  controllers.set(gen.id, controller);
  try {
    const client = await clientFor(target);
    const job = await client.jobs.get(jobId);
    jobs.set(gen.id, job);
    await follow(gen.id, job, model, Object.values(model.files)[0], controller.signal);
  } catch (err) {
    fail(gen.id, err);
  } finally {
    controllers.delete(gen.id);
    jobs.delete(gen.id);
  }
}

async function follow(id: string, job: Job, model: WorkflowModelDef, wf: WorkflowFile, signal: AbortSignal): Promise<void> {
  let lastProgress = 0;
  let lastPreview = 0;
  let previewIndex = 0;
  try {
    for await (const ev of job.events(signal)) {
      const current = store.get(id);
      if (!current || current.status === "canceled") return;
      const now = Date.now();
      if (ev.kind === "statusChange") {
        if (ev.status === "running") store.update(id, { status: "running", startedAt: current.startedAt ?? now, progressText: "Generating…" });
        else if (ev.status === "queued") store.update(id, { status: "queued", queuePosition: ev.queuePosition, progressText: "Waiting for GPU…" });
        if (["succeeded", "failed", "canceled", "expired"].includes(ev.status)) break;
      } else if (ev.kind === "progress" && now - lastProgress > 400) {
        lastProgress = now;
        const hasSteps = ev.step != null && Boolean(ev.steps && ev.steps > 1);
        const step = hasSteps ? `, step ${ev.step} of ${ev.steps}` : "";
        const node = ev.currentNodeClass ? prettyNode(ev.currentNodeClass) : "Generating";
        // ComfyUI's overall value counts finished nodes, which races ahead of the
        // slow sampler. Only sampler steps move the bar; the UI eases the rest.
        const stepProgress = hasSteps ? 0.05 + 0.85 * (ev.step! / ev.steps!) : 0;
        store.update(id, {
          status: "running",
          startedAt: current.startedAt ?? now,
          progress: Math.max(current.progress ?? 0, stepProgress) || undefined,
          progressText: `${node}${step}`,
        });
      } else if (ev.kind === "preview" && now - lastPreview > 900) {
        lastPreview = now;
        const dir = join(MEDIA_DIR, id);
        await mkdir(dir, { recursive: true });
        const ext = ev.contentType.includes("png") ? "png" : "jpg";
        const name = `preview-${previewIndex++ % 2}.${ext}`;
        await writeFile(join(dir, name), ev.data);
        store.update(id, { previewUrl: `/media/${id}/${name}?t=${now}` });
      }
    }
  } catch (err) {
    if (signal.aborted) throw err;
    // The live stream is a convenience; polling below is authoritative.
  }

  await job.result(signal);
  store.update(id, { status: "saving", progressText: "Saving output…" });
  const wanted = new Set(wf.outputs.map((o) => o.node));
  let outs = job.outputs.filter((o) => o.type === "image" || o.type === "video");
  const preferred = outs.filter((o) => wanted.has(o.nodeId));
  if (preferred.length) outs = preferred;
  if (!outs.length) throw new Error("The workflow finished but produced no image or video.");
  const outputs: MediaOutput[] = [];
  for (const [i, out] of outs.entries()) {
    const bytes = await out.toBytes({ signal });
    outputs.push(await saveOutput(id, i, bytes, model.kind, out.contentType));
  }
  store.update(id, {
    status: "succeeded",
    outputs,
    progress: 1,
    progressText: undefined,
    completedAt: Date.now(),
    queuePosition: null,
  });
}

function prettyNode(classType: string): string {
  if (/sampler|guider|noise/i.test(classType)) return "Sampling";
  if (/decode/i.test(classType)) return "Decoding";
  if (/encode|clip|text/i.test(classType)) return "Encoding prompt";
  if (/load/i.test(classType)) return "Loading models";
  if (/upscale|latentupscale/i.test(classType)) return "Upscaling";
  if (/save|video|create/i.test(classType)) return "Encoding video";
  return classType.replace(/([a-z])([A-Z])/g, "$1 $2");
}

function fail(id: string, err: unknown): void {
  const current = store.get(id);
  if (!current || current.status === "canceled") return;
  const error = toFriendlyError(err);
  if (error.code === "cancelled") {
    store.update(id, { status: "canceled", completedAt: Date.now(), progressText: undefined });
    return;
  }
  console.warn(`[workflow] ${current.modelId} failed:`, err);
  store.update(id, { status: "failed", error, completedAt: Date.now(), progressText: undefined });
}

export async function cancelWorkflow(id: string): Promise<void> {
  const job = jobs.get(id);
  controllers.get(id)?.abort();
  if (job) await job.cancel().catch(() => undefined);
}
