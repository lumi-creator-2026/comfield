// Runs Comfy Router models with the official SDK's queued delivery:
// comfy.models.submit → handle.events() (queue status) → handle.get() (native result).

import { comfy, routerErrors, type RequestHandle, type RunResult } from "@comfyorg/sdk";
import type { Generation } from "../../../shared/types";
import { getApiKey } from "../config";
import { toFriendlyError } from "../errors";
import { downloadBytes, saveOutput } from "../media";
import { extractFailure, extractMedia } from "../models/extract";
import type { BuildContext, RouterModelDef } from "../models/types";
import { store } from "../store";

const controllers = new Map<string, AbortController>();
const handles = new Map<string, RequestHandle>();

export function configureRouter(): void {
  const key = getApiKey();
  comfy.config({ credentials: key ? key : undefined });
}

export async function runRouter(gen: Generation, model: RouterModelDef, ctx: BuildContext): Promise<void> {
  const controller = new AbortController();
  controllers.set(gen.id, controller);
  try {
    const body = model.build(ctx);
    let result: RunResult;
    try {
      const handle = await comfy.models.submit(model.routerId, body, { idempotencyKey: gen.id, signal: controller.signal });
      handles.set(gen.id, handle);
      store.update(gen.id, { remote: { requestId: handle.requestId } });
      result = await follow(gen.id, handle, controller.signal);
    } catch (err) {
      // Keys without a workspace can't use the queue; fall back to the synchronous route.
      if (!(err instanceof routerErrors.NotEnabled)) throw err;
      store.update(gen.id, { status: "running", startedAt: Date.now() });
      result = await comfy.models.run(model.routerId, body, {
        idempotencyKey: gen.id,
        signal: controller.signal,
        maxBytes: 512 * 1024 * 1024,
      });
    }
    await finish(gen.id, model, result, controller.signal);
  } catch (err) {
    fail(gen.id, err);
  } finally {
    controllers.delete(gen.id);
    handles.delete(gen.id);
  }
}

/** Picks a Router request back up after a server restart. */
export async function resumeRouter(gen: Generation, model: RouterModelDef): Promise<void> {
  const requestId = gen.remote?.requestId;
  if (!requestId) {
    fail(gen.id, new Error("Interrupted before it was submitted. Please retry."));
    return;
  }
  const controller = new AbortController();
  controllers.set(gen.id, controller);
  try {
    const handle = comfy.models.handle(model.routerId, requestId);
    handles.set(gen.id, handle);
    const result = await follow(gen.id, handle, controller.signal);
    await finish(gen.id, model, result, controller.signal);
  } catch (err) {
    fail(gen.id, err);
  } finally {
    controllers.delete(gen.id);
    handles.delete(gen.id);
  }
}

async function follow(id: string, handle: RequestHandle, signal: AbortSignal): Promise<RunResult> {
  for await (const update of handle.events({ signal, timeoutMs: null })) {
    const current = store.get(id);
    if (!current || current.status === "canceled") break;
    if (update.completed) {
      store.update(id, { status: "saving", queuePosition: null, progressText: "Downloading result…" });
      break;
    }
    const running = update.status === "IN_PROGRESS";
    store.update(id, {
      status: running ? "running" : "queued",
      queuePosition: update.queuePosition,
      startedAt: running ? (current.startedAt ?? Date.now()) : current.startedAt,
      progressText: running ? "Generating…" : update.queuePosition ? `In queue, position ${update.queuePosition + 1}` : "In queue",
    });
  }
  return handle.get({ signal, timeoutMs: null });
}

async function finish(id: string, model: RouterModelDef, result: RunResult, signal: AbortSignal): Promise<void> {
  if (store.get(id)?.status === "canceled") return;
  store.update(id, { status: "saving", progressText: "Downloading result…" });
  const outputs = [];
  if (result.kind === "binary") {
    outputs.push(await saveOutput(id, 0, result.data, model.kind, result.contentType));
  } else {
    const refs = model.extract ? model.extract(result.data, model.kind) : extractMedia(result.data, model.kind);
    if (!refs.length) {
      const reason = extractFailure(result.data);
      throw new Error(reason ? `The model returned no media: ${reason}` : "The model returned no media.");
    }
    for (const [i, ref] of refs.entries()) {
      if ("url" in ref) {
        const { bytes, mime } = await downloadBytes(ref.url, signal);
        outputs.push(await saveOutput(id, i, bytes, model.kind, ref.mime ?? mime));
      } else {
        outputs.push(await saveOutput(id, i, new Uint8Array(Buffer.from(ref.base64, "base64")), model.kind, ref.mime));
      }
    }
  }
  store.update(id, {
    status: "succeeded",
    outputs,
    completedAt: Date.now(),
    progress: 1,
    progressText: undefined,
    queuePosition: null,
    creditsUsed: result.kind === "json" ? (result.creditsUsed ?? null) : null,
  });
}

function fail(id: string, err: unknown): void {
  const current = store.get(id);
  if (!current || current.status === "canceled") return;
  const error = toFriendlyError(err);
  if (error.code === "cancelled") {
    store.update(id, { status: "canceled", completedAt: Date.now(), progressText: undefined });
    return;
  }
  console.warn(`[router] ${current.modelId} failed:`, err);
  store.update(id, { status: "failed", error, completedAt: Date.now(), progressText: undefined });
}

export async function cancelRouter(id: string): Promise<void> {
  const handle = handles.get(id);
  controllers.get(id)?.abort();
  if (handle) await handle.cancel().catch(() => undefined);
}
