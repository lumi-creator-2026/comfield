import clsx from "clsx";
import { Cloud, Cpu, Loader2 } from "lucide-react";
import { useState } from "react";
import { api } from "../lib/api";
import { useApp } from "../lib/store";
import { ApiKeyForm } from "./SettingsDialog";
import { Logo } from "./TopBar";

export function Onboarding() {
  const loaded = useApp((s) => s.loaded);
  const models = useApp((s) => s.models);
  const status = useApp((s) => s.status);
  const dismissed = useApp((s) => s.onboardingDismissed);
  const dismiss = useApp((s) => s.dismissOnboarding);
  const refreshStatus = useApp((s) => s.refreshStatus);
  const refreshModels = useApp((s) => s.refreshModels);
  const setSettings = useApp((s) => s.setSettings);
  const [checking, setChecking] = useState(false);

  const nothingUsable = models.length > 0 && models.every((m) => !m.available);
  if (!loaded || dismissed || !status || !nothingUsable) return null;
  const wf = status.workflow;

  return (
    <div className="fixed inset-0 z-[55] overflow-y-auto bg-ink">
      <div className="mx-auto flex min-h-full max-w-[980px] flex-col justify-center px-5 py-12">
        <Logo className="size-14" />
        <h1 className="mt-6 font-display text-6xl leading-[0.95] font-bold sm:text-7xl">Direct images and video, your way.</h1>
        <p className="mt-4 max-w-xl text-[16px] text-muted">
          Comfield is an open-source creative studio built on the Comfy Developer Platform. Connect at least one engine to start shooting.
        </p>

        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <div className="rounded-[var(--radius-panel)] border border-line bg-panel p-6">
            <Cloud className="size-6 text-lav" />
            <h2 className="mt-3 text-[18px] font-semibold">Cloud models</h2>
            <p className="mt-1 text-[13.5px] text-muted">
              Seedance 2.5, Kling 3.0, Veo 3.1, FLUX 3, Nano Banana Pro, Seedream 5 and more through Comfy Router. Pay per generation with Comfy credits.
            </p>
            <div className="mt-5">
              <ApiKeyForm />
            </div>
          </div>

          <div className="rounded-[var(--radius-panel)] border border-line bg-panel p-6">
            <Cpu className="size-6 text-ok" />
            <h2 className="mt-3 text-[18px] font-semibold">Your own GPU</h2>
            <p className="mt-1 text-[13.5px] text-muted">
              Open-weights models (Z-Image, Qwen Image Edit, LTX-2, MiniMax H3) run free on your machine through ComfyUI.
            </p>
            <ol className="mt-4 space-y-2 text-[13.5px]">
              <li className={clsx("flex gap-2", wf.comfyui.ok ? "text-muted line-through" : "text-fg")}>
                <span className="font-display text-lg leading-5 font-bold">1</span>
                Open Comfy Desktop or start ComfyUI.
              </li>
              <li className={clsx("flex gap-2", wf.proxy.installed ? "text-muted line-through" : "text-fg")}>
                <span className="font-display text-lg leading-5 font-bold">2</span>
                <span>
                  Run <code className="rounded bg-raised px-1">npm run setup:local</code> once in the Comfield folder.
                </span>
              </li>
              <li className="flex gap-2 text-fg">
                <span className="font-display text-lg leading-5 font-bold">3</span>
                Download the model files a workflow needs (the model picker lists them).
              </li>
            </ol>
            <button
              onClick={async () => {
                setChecking(true);
                // Choosing this path means: run open-weights models on this computer.
                if (wf.target !== "local") setSettings(await api.saveSettings({ workflowTarget: "local" }));
                await refreshStatus(true);
                await refreshModels(true).catch(() => undefined);
                setChecking(false);
              }}
              className="mt-5 flex items-center gap-2 rounded-lg bg-raised px-4 py-2 text-[13px] font-medium hover:bg-hover"
            >
              {checking && <Loader2 className="size-4 animate-spin" />}
              {wf.target !== "local" && wf.comfyui.ok ? "Use my GPU" : "Check my setup"}
            </button>
          </div>
        </div>

        <button onClick={dismiss} className="mt-8 self-start text-[13px] text-muted underline-offset-4 hover:text-fg hover:underline">
          Look around first
        </button>
      </div>
    </div>
  );
}
