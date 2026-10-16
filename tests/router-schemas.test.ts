// Validates every request body Comfield builds for Comfy Router against the
// model's published input schema (https://docs.comfy.org/router-schemas/...).
// Runs without an API key and costs nothing. Schemas are cached in the OS temp dir.

import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Ajv from "ajv";
import { describe, expect, it } from "vitest";
import { ROUTER_MODELS } from "../server/src/models/router";
import type { BuildContext, ImageInput, RouterModelDef } from "../server/src/models/types";

const CACHE = join(tmpdir(), "comfield-router-schemas");
mkdirSync(CACHE, { recursive: true });

async function loadSchema(routerId: string): Promise<Record<string, any> | null> {
  const file = join(CACHE, routerId.replace(/\//g, "__") + ".json");
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  try {
    const res = await fetch(`https://docs.comfy.org/router-schemas/${routerId}.json`, { signal: AbortSignal.timeout(20_000) });
    if (!res.ok) return null;
    const text = await res.text();
    writeFileSync(file, text);
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// A 512x512 grey PNG-ish payload; only its shape matters to the schema.
const PIXEL = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const img = (id: string, mime = "image/png"): ImageInput => ({
  id,
  path: `/tmp/${id}.png`,
  mime,
  base64: PIXEL,
  dataUri: `data:${mime};base64,${PIXEL}`,
  width: 1024,
  height: 1024,
});

function ctx(model: RouterModelDef, patch: Partial<BuildContext> = {}): BuildContext {
  return {
    req: { modelId: model.id, prompt: "A red fox in fresh snow" },
    prompt: "A red fox trotting through fresh snow, cinematic light.",
    negative: model.features.negativePrompt ? "blurry" : undefined,
    seed: model.features.seed ? 1234 : undefined,
    aspectRatio: model.defaults.aspectRatio ?? model.aspectRatios[0],
    resolution: model.defaults.resolution ?? model.resolutions[0]?.value ?? "",
    duration: model.defaults.duration ?? model.durations[0] ?? 5,
    audio: model.features.audio,
    refs: [],
    ...patch,
  };
}

/** Every request shape the UI can produce for a model. */
function variants(model: RouterModelDef): [string, BuildContext][] {
  const out: [string, BuildContext][] = [["text only", ctx(model)]];
  for (const ar of model.aspectRatios) out.push([`aspect ${ar}`, ctx(model, { aspectRatio: ar })]);
  for (const r of model.resolutions) out.push([`resolution ${r.value}`, ctx(model, { resolution: r.value })]);
  for (const d of model.durations) out.push([`duration ${d}`, ctx(model, { duration: d })]);
  if (model.features.audio) out.push(["audio off", ctx(model, { audio: false })]);
  if (model.features.references) {
    out.push(["1 reference", ctx(model, { refs: [img("r1")] })]);
    out.push([`${Math.min(3, model.features.references)} references`, ctx(model, { refs: [img("r1"), img("r2", "image/jpeg"), img("r3")].slice(0, model.features.references) })]);
  }
  if (model.features.startFrame) out.push(["start frame", ctx(model, { start: img("s"), req: { modelId: model.id, prompt: "x", motion: "dolly-in" } })]);
  if (model.features.endFrame) out.push(["start + end frame", ctx(model, { start: img("s"), end: img("e") })]);
  return out;
}

const ajv = new Ajv({ strict: false, allErrors: true, validateFormats: false });

describe("schema validation is meaningful", () => {
  it("rejects an invalid Seedance body", async () => {
    const doc = await loadSchema("byteplus/dreamina-seedance-2-5-260628");
    if (!doc) return;
    const path = Object.keys(doc.paths).find((p) => doc.paths[p].post)!;
    ajv.addSchema(doc, "neg");
    const validate = ajv.getSchema(`neg#/paths/${path.replace(/\//g, "~1")}/post/requestBody/content/application~1json/schema`)!;
    expect(validate({ content: [{ type: "text", text: "x" }], ratio: "7:5", resolution: "8k" })).toBe(false);
  });
});

describe("Comfy Router request bodies match published schemas", () => {
  for (const model of ROUTER_MODELS) {
    it(`${model.routerId}`, async () => {
      const doc = await loadSchema(model.routerId);
      if (!doc) {
        console.warn(`schema unavailable for ${model.routerId}, skipping`);
        return;
      }
      const path = Object.keys(doc.paths).find((p) => p.endsWith(model.routerId) && doc.paths[p].post);
      expect(path, "schema has the run route").toBeTruthy();
      const id = `doc:${model.routerId}`;
      if (!ajv.getSchema(id)) ajv.addSchema(doc, id);
      const pointer = `${id}#/paths/${path!.replace(/~/g, "~0").replace(/\//g, "~1")}/post/requestBody/content/application~1json/schema`;
      const validate = ajv.getSchema(pointer);
      expect(validate, "request schema compiles").toBeTruthy();
      const failures: string[] = [];
      for (const [name, c] of variants(model)) {
        const body = model.build(c);
        if (!validate!(body)) {
          failures.push(`${name}: ${ajv.errorsText(validate!.errors, { separator: "; " })}\n    body=${JSON.stringify(body).replace(/"[A-Za-z0-9+/=]{40,}"/g, '"<b64>"').slice(0, 400)}`);
        }
      }
      expect(failures, failures.join("\n")).toEqual([]);
    });
  }
});
