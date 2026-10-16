// The model library: reading model files out of ComfyUI templates, sorting templates
// into media types, and keeping downloads inside ComfyUI's model folders.

import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { kindOf, templateFiles } from "../server/src/local/catalog";
import { safeTarget } from "../server/src/local/downloads";

const file = (name: string, directory: string, url = `https://huggingface.co/x/resolve/main/${name}`) => ({ name, directory, url });

describe("templateFiles", () => {
  it("collects model files from nodes and subgraphs, once each", () => {
    const doc = {
      nodes: [
        { properties: { models: [file("model.safetensors", "diffusion_models"), file("vae.safetensors", "vae")] } },
        { properties: { models: [file("model.safetensors", "diffusion_models")] } },
        { properties: {} },
      ],
      definitions: { subgraphs: [{ nodes: [{ properties: { models: [file("te.safetensors", "text_encoders")] } }] }] },
    };
    expect(templateFiles(doc).map((f) => `${f.folder}/${f.name}`)).toEqual([
      "diffusion_models/model.safetensors",
      "text_encoders/te.safetensors",
      "vae/vae.safetensors",
    ]);
  });

  it("skips entries without an https download link", () => {
    const doc = { nodes: [{ properties: { models: [file("a.safetensors", "loras", "http://example.com/a"), { name: "b.safetensors", directory: "loras" }] } }] };
    expect(templateFiles(doc)).toEqual([]);
  });
});

describe("kindOf", () => {
  it("maps ComfyUI template categories to media types", () => {
    expect(kindOf({ title: "Video", type: "video" })).toEqual({ kind: "video", tool: false });
    expect(kindOf({ title: "Video Tools", type: "image" })).toEqual({ kind: "video", tool: true });
    expect(kindOf({ title: "Audio", type: "audio" })).toEqual({ kind: "audio", tool: false });
    expect(kindOf({ title: "3D", type: "3d" })).toEqual({ kind: "3d", tool: false });
    expect(kindOf({ title: "LLM", type: "image" })).toEqual({ kind: "llm", tool: false });
    expect(kindOf({ title: "Image Tools", type: "image" })).toEqual({ kind: "image", tool: true });
    expect(kindOf({ title: "Getting Started", type: "image" })).toEqual({ kind: "image", tool: false });
  });
});

describe("safeTarget", () => {
  const dir = resolve("models", "loras");

  it("accepts model files, including ones in a sub-folder", () => {
    expect(safeTarget(dir, "style.safetensors")).toBe(join(dir, "style.safetensors"));
    expect(safeTarget(dir, "ltx/camera.safetensors")).toBe(join(dir, "ltx", "camera.safetensors"));
  });

  it("refuses paths that leave the folder and files that aren't models", () => {
    expect(safeTarget(dir, "../checkpoints/x.safetensors")).toBeNull();
    expect(safeTarget(dir, resolve("elsewhere", "x.safetensors"))).toBeNull();
    expect(safeTarget(dir, "run.exe")).toBeNull();
    expect(safeTarget(dir, "notes.safetensors.bat")).toBeNull();
  });
});
