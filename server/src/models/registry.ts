import type { ModelInfo } from "../../../shared/types";
import { getApiKey, getSettings } from "../config";
import { comfyuiStatus, missingModelFiles } from "../local/comfyui";
import { ROUTER_MODELS } from "./router";
import type { ModelDef, RouterModelDef, WorkflowModelDef } from "./types";
import { loadWorkflowModels } from "./workflows";

let workflowModels: WorkflowModelDef[] = loadWorkflowModels();

export function reloadWorkflowModels(): void {
  workflowModels = loadWorkflowModels();
}

/** Open-weights models come first: they're free to run and work offline. */
export function allModels(): ModelDef[] {
  return [...workflowModels, ...ROUTER_MODELS];
}

export function getModel(id: string): ModelDef | undefined {
  return allModels().find((m) => m.id === id);
}

function toInfo(def: ModelDef): Omit<ModelInfo, "available"> {
  const { build, extract, routerId, ...rest } = def as RouterModelDef;
  const { files, pick, requiredModels, ...wfRest } = def as WorkflowModelDef;
  void build;
  void extract;
  void routerId;
  void files;
  void pick;
  void requiredModels;
  return def.engine === "router" ? rest : wfRest;
}

/** Model catalog with live availability for the current settings. */
export async function listModels(): Promise<ModelInfo[]> {
  const hasKey = Boolean(getApiKey());
  const { workflowTarget } = getSettings();
  const local = workflowTarget === "local" ? await comfyuiStatus() : null;

  return Promise.all(
    allModels().map(async (def): Promise<ModelInfo> => {
      const info = toInfo(def);
      if (def.engine === "router") {
        return hasKey
          ? { ...info, available: true }
          : { ...info, available: false, unavailableReason: "Add your Comfy API key in Settings to use cloud models." };
      }
      if (workflowTarget === "cloud") {
        return hasKey
          ? { ...info, available: true }
          : { ...info, available: false, unavailableReason: "Add your Comfy API key to run open-weights workflows on Comfy Cloud." };
      }
      if (!local?.ok) {
        return { ...info, available: false, unavailableReason: "Start ComfyUI (Comfy Desktop) to use open-weights models on your GPU." };
      }
      const missing = await missingModelFiles(def.requiredModels);
      if (missing === null) return { ...info, available: false, unavailableReason: "ComfyUI is not reachable." };
      if (missing.length) {
        return {
          ...info,
          available: false,
          unavailableReason: `Missing ${missing.length} model file${missing.length > 1 ? "s" : ""} in ComfyUI.`,
          missingModels: missing,
        };
      }
      return { ...info, available: true };
    }),
  );
}
