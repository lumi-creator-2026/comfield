import type { GenerateRequest, MediaKind, ModelInfo } from "../../../shared/types";

/** An uploaded image, resolved and ready to embed in a request. */
export interface ImageInput {
  id: string;
  path: string;
  mime: string;
  base64: string;
  dataUri: string;
  width?: number;
  height?: number;
}

export interface BuildContext {
  req: GenerateRequest;
  /** User prompt with presets applied. */
  prompt: string;
  negative?: string;
  seed?: number;
  aspectRatio: string;
  resolution: string;
  duration: number;
  audio: boolean;
  refs: ImageInput[];
  start?: ImageInput;
  end?: ImageInput;
}

export type StaticModelInfo = Omit<ModelInfo, "available" | "unavailableReason" | "missingModels">;

/** A media asset found in a provider's native result. */
export type MediaRef = { url: string; mime?: string } | { base64: string; mime?: string };

export interface RouterModelDef extends StaticModelInfo {
  engine: "router";
  /** Canonical Comfy Router model id, `{provider}/{model}`. */
  routerId: string;
  build(ctx: BuildContext): Record<string, unknown>;
  /** Optional model-specific result reader; the generic extractor is used otherwise. */
  extract?(data: unknown, kind: MediaKind): MediaRef[];
}

export interface WorkflowBinding {
  node: string;
  input: string;
}

export interface WorkflowFile {
  id: string;
  name: string;
  kind: MediaKind;
  mode: string;
  source_template?: string;
  description?: string;
  defaults: Record<string, number | string>;
  bindings: Record<string, WorkflowBinding[]>;
  optional?: Record<string, { remove_nodes?: string[]; remove_inputs?: WorkflowBinding[] }>;
  outputs: { node: string; type: string }[];
  constraints?: {
    size_multiple?: number;
    max_side?: number;
    min_side?: number;
    max_pixels?: number;
    length_rule?: string;
    max_length?: number;
    min_length?: number;
  };
  required_models: { folder: string; file: string; url?: string }[];
  notes?: string;
  graph: Record<string, { class_type: string; inputs: Record<string, unknown>; _meta?: unknown }>;
}

export interface WorkflowModelDef extends StaticModelInfo {
  engine: "workflow";
  /** One or more workflow files; `pick` chooses which one serves a request. */
  files: Record<string, WorkflowFile>;
  pick(ctx: BuildContext): WorkflowFile;
  requiredModels: { folder: string; file: string; url?: string }[];
}

export type ModelDef = RouterModelDef | WorkflowModelDef;
