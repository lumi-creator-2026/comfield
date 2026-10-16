import { randomUUID } from "node:crypto";
import { composePrompt } from "../../shared/presets";
import type { GenerateRequest, Generation } from "../../shared/types";
import { cancelRouter, resumeRouter, runRouter } from "./engines/router";
import { cancelWorkflow, resumeWorkflow, runWorkflow } from "./engines/workflow";
import { getModel } from "./models/registry";
import type { BuildContext, ModelDef } from "./models/types";
import { store } from "./store";
import { loadImageInput } from "./uploads";

export class RequestError extends Error {
  status = 400;
}

function pick<T>(value: T | undefined, allowed: T[], fallback: T | undefined): T | undefined {
  if (!allowed.length) return value ?? fallback;
  if (value !== undefined && allowed.includes(value)) return value;
  return fallback ?? allowed[0];
}

function closestNumber(value: number | undefined, allowed: number[], fallback: number | undefined): number {
  if (!allowed.length) return value ?? fallback ?? 5;
  const target = value ?? fallback ?? allowed[0];
  return allowed.reduce((best, n) => (Math.abs(n - target) < Math.abs(best - target) ? n : best), allowed[0]);
}

/** Validates a request against the model and resolves everything a build needs. */
export async function buildContext(model: ModelDef, req: GenerateRequest): Promise<BuildContext> {
  const prompt = (req.prompt ?? "").trim();
  const f = model.features;
  const refIds = (req.references ?? []).slice(0, f.references);
  const startId = f.startFrame ? req.startFrame : undefined;
  const endId = f.endFrame ? req.endFrame : undefined;

  if (!prompt && !(f.references && refIds.length)) throw new RequestError("Write a prompt to describe what you want.");
  if (!f.text && !refIds.length && !startId) {
    throw new RequestError(model.kind === "image" ? "This model edits images: add at least one reference image." : "This model needs a start frame.");
  }
  if (endId && !startId && model.engine === "router" && !["wan/wan3.0-video"].includes(model.id)) {
    throw new RequestError("Add a start frame to use an end frame.");
  }

  const [refs, start, end] = await Promise.all([
    Promise.all(refIds.map(loadImageInput)),
    startId ? loadImageInput(startId) : undefined,
    endId ? loadImageInput(endId) : undefined,
  ]);

  return {
    req,
    prompt: composePrompt({
      prompt: prompt || "Edit the image",
      style: req.style,
      motion: model.kind === "video" ? req.motion : undefined,
      shot: req.shot,
    }),
    negative: f.negativePrompt ? req.negativePrompt?.trim() || undefined : undefined,
    seed: undefined,
    aspectRatio: pick(req.aspectRatio, model.aspectRatios, model.defaults.aspectRatio) ?? "16:9",
    resolution: pick(req.resolution, model.resolutions.map((r) => r.value), model.defaults.resolution) ?? "",
    duration: closestNumber(req.duration, model.durations, model.defaults.duration),
    audio: f.audio ? (req.audio ?? model.defaults.audio ?? true) : false,
    refs,
    start,
    end,
  };
}

export async function startGeneration(req: GenerateRequest): Promise<Generation[]> {
  const model = getModel(req.modelId);
  if (!model) throw new RequestError("Unknown model.");
  const base = await buildContext(model, req);
  const count = Math.max(1, Math.min(model.maxCount, Math.floor(req.count ?? 1)));
  const batchId = randomUUID();
  const created: Generation[] = [];

  for (let i = 0; i < count; i++) {
    const seed = model.features.seed
      ? req.seed != null && Number.isFinite(req.seed)
        ? Math.floor(req.seed) + i
        : Math.floor(Math.random() * 2_147_483_647)
      : undefined;
    const now = Date.now();
    const gen: Generation = {
      id: randomUUID(),
      batchId,
      createdAt: now + i, // keep batch order stable in the feed
      updatedAt: now,
      kind: model.kind,
      engine: model.engine,
      modelId: model.id,
      modelName: model.name,
      request: { ...req, count: 1, aspectRatio: base.aspectRatio, resolution: base.resolution, duration: model.kind === "video" ? base.duration : undefined, audio: base.audio },
      finalPrompt: base.prompt,
      seed,
      status: "queued",
      progressText: "Submitting…",
      outputs: [],
      typicalSeconds: model.typicalSeconds,
    };
    store.insert(gen);
    created.push(gen);
    const ctx: BuildContext = { ...base, seed };
    dispatch(gen, model, ctx);
  }
  return created;
}

function dispatch(gen: Generation, model: ModelDef, ctx: BuildContext): void {
  const run = model.engine === "router" ? runRouter(gen, model, ctx) : runWorkflow(gen, model, ctx);
  run.catch((err) => console.error(`[generate] unexpected failure for ${gen.id}`, err));
}

export async function cancelGeneration(id: string): Promise<Generation | undefined> {
  const gen = store.get(id);
  if (!gen) return undefined;
  if (gen.status === "succeeded" || gen.status === "failed" || gen.status === "canceled") return gen;
  const updated = store.update(id, { status: "canceled", completedAt: Date.now(), progressText: undefined });
  if (gen.engine === "router") await cancelRouter(id);
  else await cancelWorkflow(id);
  return updated;
}

export async function retryGeneration(id: string): Promise<Generation[]> {
  const gen = store.get(id);
  if (!gen) throw new RequestError("Generation not found.");
  return startGeneration({ ...gen.request, seed: undefined, count: 1 });
}

/** Re-attaches to generations that were still running when the server stopped. */
export function resumeActive(): void {
  for (const gen of store.active()) {
    const model = getModel(gen.modelId);
    if (!model) {
      store.update(gen.id, { status: "failed", error: { message: "This model is no longer available." } });
      continue;
    }
    console.log(`[generate] resuming ${gen.modelName} ${gen.id}`);
    const run = model.engine === "router" ? resumeRouter(gen, model) : resumeWorkflow(gen, model);
    run.catch((err) => console.error(`[generate] resume failed for ${gen.id}`, err));
  }
}
