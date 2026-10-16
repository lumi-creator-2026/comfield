// Checks every workflow in /workflows: bindings point at real node inputs, and the
// graph Comfield submits (after filling values and removing unused optional image
// inputs) has no dangling links.

import { describe, expect, it } from "vitest";
import { framesFor, prepareGraph } from "../server/src/engines/workflow";
import { loadWorkflowModels } from "../server/src/models/workflows";
import type { BuildContext, ImageInput, WorkflowFile } from "../server/src/models/types";

const img = (id: string): ImageInput => ({ id, path: `/tmp/${id}.png`, mime: "image/png", base64: "", dataUri: "", width: 1024, height: 768 });

function ctx(patch: Partial<BuildContext> = {}): BuildContext {
  return {
    req: { modelId: "x", prompt: "test" },
    prompt: "A lighthouse in a storm.",
    seed: 42,
    aspectRatio: "16:9",
    resolution: "480p",
    duration: 5,
    audio: true,
    refs: [],
    ...patch,
  };
}

function danglingLinks(graph: WorkflowFile["graph"]): string[] {
  const bad: string[] = [];
  for (const [id, node] of Object.entries(graph)) {
    for (const [input, value] of Object.entries(node.inputs)) {
      if (Array.isArray(value) && value.length === 2 && typeof value[0] === "string" && typeof value[1] === "number" && !graph[value[0]]) {
        bad.push(`${id}.${input} -> missing node ${value[0]}`);
      }
    }
  }
  return bad;
}

const models = loadWorkflowModels();

describe("workflow files", () => {
  it("are present", () => {
    expect(models.length).toBeGreaterThan(0);
  });

  for (const model of models) {
    for (const [mode, wf] of Object.entries(model.files)) {
      it(`${wf.id} (${mode}) bindings reference real inputs`, () => {
        for (const [key, targets] of Object.entries(wf.bindings)) {
          for (const t of targets) {
            expect(wf.graph[t.node], `${key} -> node ${t.node}`).toBeTruthy();
            expect(Object.keys(wf.graph[t.node].inputs), `${key} -> ${t.node}.${t.input}`).toContain(t.input);
          }
        }
        for (const out of wf.outputs) expect(wf.graph[out.node], `output node ${out.node}`).toBeTruthy();
      });

      it(`${wf.id} (${mode}) prepares a complete graph`, () => {
        const c =
          wf.mode === "edit"
            ? ctx({ refs: [img("a")] })
            : wf.mode === "i2v"
              ? ctx({ start: img("s") })
              : wf.mode === "flf2v"
                ? ctx({ start: img("s"), end: img("e") })
                : ctx();
        const { graph, images } = prepareGraph(wf, c, model.kind);
        expect(danglingLinks(graph)).toEqual([]);
        const expectedImages = ["image_1", "image_2", "image_3", "end_image"].filter((k) => wf.bindings[k] && (k === "image_1" || (k === "end_image" && c.end)));
        expect(images.map((i) => i.binding).sort()).toEqual(expectedImages.sort());
        for (const b of wf.bindings.prompt ?? []) expect(graph[b.node].inputs[b.input]).toBe(c.prompt);
        if (model.kind === "video" && wf.bindings.length) {
          const frames = graph[wf.bindings.length[0].node].inputs[wf.bindings.length[0].input] as number;
          expect(frames).toBe(framesFor(5, Number(wf.defaults.fps ?? 24), wf));
        }
        for (const key of ["width", "height"]) {
          for (const b of wf.bindings[key] ?? []) {
            const v = graph[b.node].inputs[b.input] as number;
            expect(v % (wf.constraints?.size_multiple ?? 1), `${key}=${v}`).toBe(0);
          }
        }
      });
    }
  }
});

describe("frame counts", () => {
  const wf = (rule: string, min = 1, max = 1000) => ({ constraints: { length_rule: rule, min_length: min, max_length: max } }) as WorkflowFile;
  it("follows 8n+1 (LTX)", () => {
    expect(framesFor(5, 24, wf("8n+1")) % 8).toBe(1);
  });
  it("follows 17n+5 (H3)", () => {
    expect((framesFor(5, 24, wf("17n+5")) - 5) % 17).toBe(0);
  });
  it("clamps to the maximum", () => {
    expect(framesFor(60, 24, wf("8n+1", 9, 257))).toBe(257);
  });
});
