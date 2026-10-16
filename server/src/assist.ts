// Small helpers around Comfy Router: pre-flight cost estimates and prompt enhancement.

import { comfy } from "@comfyorg/sdk";
import type { GenerateRequest } from "../../shared/types";
import { getApiKey } from "./config";
import { buildContext } from "./generate";
import { getModel } from "./models/registry";

const ROUTER_BASE = process.env.COMFY_ROUTER_BASE_URL || "https://api.comfy.org";

export interface Estimate {
  source: "exact" | "estimated" | "unknown";
  amount?: string;
  min?: string;
  max?: string;
  credits?: number;
}

const estimateCache = new Map<string, { at: number; value: Estimate | null }>();

/** Asks Router what a run would cost (POST /v2/models/{id}/estimate), without running it. */
export async function estimateCost(req: GenerateRequest): Promise<Estimate | null> {
  const model = getModel(req.modelId);
  const key = getApiKey();
  if (!model || model.engine !== "router" || !key) return null;
  // Estimates don't depend on image bytes, so price the request without them.
  const probe: GenerateRequest = { ...req, references: [], startFrame: undefined, endFrame: undefined, prompt: req.prompt || "estimate" };
  const ctx = await buildContext(model, probe).catch(() => null);
  if (!ctx) return null;
  const body = model.build(ctx);
  const cacheKey = `${model.routerId}:${JSON.stringify(body)}`;
  const hit = estimateCache.get(cacheKey);
  if (hit && Date.now() - hit.at < 5 * 60_000) return hit.value;

  let value: Estimate | null = null;
  try {
    const res = await fetch(`${ROUTER_BASE}/v2/models/${model.routerId}/estimate`, {
      method: "POST",
      headers: { "X-API-Key": key, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) {
      const e = (await res.json()) as Record<string, unknown>;
      const source = e.source === "exact" || e.source === "estimated" ? e.source : "unknown";
      value = {
        source,
        amount: typeof e.amount === "string" ? e.amount : undefined,
        min: typeof e.min_amount === "string" ? e.min_amount : undefined,
        max: typeof e.max_amount === "string" ? e.max_amount : undefined,
        credits: typeof e.credits === "number" ? e.credits : undefined,
      };
    }
  } catch {
    value = null;
  }
  estimateCache.set(cacheKey, { at: Date.now(), value });
  return value;
}

const ENHANCE_MODEL = process.env.COMFIELD_ENHANCE_MODEL || "anthropic/claude-opus-5-5";

const SYSTEM = `You are a prompt director for AI image and video generators.
Rewrite the user's idea into one vivid, concrete prompt the model can follow.
Keep the user's subject, intent and any names or text exactly. Add specifics about subject, setting, composition, lighting, color and mood.
For video, describe the action as it unfolds and keep camera directions the user gave.
Write 2 to 4 sentences of plain prose. Reply with the prompt only: no preamble, quotes, lists or markdown.`;

/** Rewrites a short idea into a detailed prompt with Claude, called through Comfy Router. */
export async function enhancePrompt(prompt: string, kind: "image" | "video"): Promise<string> {
  if (!getApiKey()) throw new Error("Add your Comfy API key in Settings to enhance prompts.");
  const result = await comfy.models.run(
    ENHANCE_MODEL,
    {
      max_tokens: 4000,
      system: SYSTEM,
      output_config: { effort: "low" },
      messages: [{ role: "user", content: `Target: ${kind} generation.\nIdea: ${prompt}` }],
    },
    { timeoutMs: 90_000 },
  );
  if (result.kind !== "json") throw new Error("Unexpected response from the enhance model.");
  const data = result.data as { content?: { type: string; text?: string }[]; stop_reason?: string };
  if (data.stop_reason === "refusal") throw new Error("The enhancer declined this prompt. Try rephrasing it.");
  const text = (data.content ?? [])
    .filter((b) => b.type === "text" && b.text)
    .map((b) => b.text)
    .join("\n")
    .trim();
  if (!text) throw new Error("The enhancer returned an empty prompt.");
  return text.replace(/^["“]|["”]$/g, "");
}
