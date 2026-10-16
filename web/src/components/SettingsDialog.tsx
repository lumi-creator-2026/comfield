import clsx from "clsx";
import { Check, ExternalLink, Loader2, RefreshCw, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "../lib/api";
import { useApp } from "../lib/store";
import { Segmented } from "./ui";

export const KEY_URL = "https://platform.comfy.org/profile/api-keys";

function StatusLine({ ok, children }: { ok: boolean | null; children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 text-[13px]">
      <span className={clsx("mt-1.5 size-2 shrink-0 rounded-full", ok === null ? "bg-dim" : ok ? "bg-ok" : "bg-danger")} />
      <span className={ok === false ? "text-fg" : "text-muted"}>{children}</span>
    </p>
  );
}

export function ApiKeyForm({ onSaved }: { onSaved?: () => void }) {
  const settings = useApp((s) => s.settings);
  const setSettings = useApp((s) => s.setSettings);
  const refreshStatus = useApp((s) => s.refreshStatus);
  const refreshModels = useApp((s) => s.refreshModels);
  const toast = useApp((s) => s.toast);
  const [key, setKey] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async (value: string | null) => {
    setSaving(true);
    try {
      setSettings(await api.saveSettings({ apiKey: value }));
      setKey("");
      await Promise.all([refreshStatus(), refreshModels()]);
      toast(value ? "API key saved." : "API key removed.", "ok");
      onSaved?.();
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (key.trim()) void save(key.trim());
      }}
      className="space-y-2"
    >
      <div className="flex gap-2">
        <input
          type="password"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder={settings?.hasApiKey ? `Saved: ${settings.apiKeyHint}` : "comfyui-…"}
          autoComplete="off"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-lg border border-line bg-ink/60 px-3 py-2 text-[13px] placeholder:text-dim focus:border-dim focus:outline-none"
          aria-label="Comfy API key"
        />
        <button type="submit" disabled={!key.trim() || saving} className="rounded-lg bg-accent px-4 text-[13px] font-semibold text-accent-ink disabled:bg-raised disabled:text-dim">
          {saving ? <Loader2 className="size-4 animate-spin" /> : "Save key"}
        </button>
      </div>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-dim">
        <a href={KEY_URL} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-lav hover:underline">
          Create a key on platform.comfy.org <ExternalLink className="size-3" />
        </a>
        <span>Stored only on this computer, in data/settings.json.</span>
        {settings?.hasApiKey && !settings.apiKeyFromEnv && (
          <button type="button" onClick={() => save(null)} className="text-muted underline-offset-2 hover:text-fg hover:underline">
            Remove key
          </button>
        )}
      </p>
    </form>
  );
}

export function SettingsDialog() {
  const open = useApp((s) => s.settingsOpen);
  const setOpen = useApp((s) => s.setSettingsOpen);
  const settings = useApp((s) => s.settings);
  const status = useApp((s) => s.status);
  const setSettings = useApp((s) => s.setSettings);
  const refreshStatus = useApp((s) => s.refreshStatus);
  const refreshModels = useApp((s) => s.refreshModels);
  const toast = useApp((s) => s.toast);
  const [comfyUrl, setComfyUrl] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setComfyUrl(settings?.comfyuiUrl ?? "");
      void refreshStatus();
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  if (!open || !settings) return null;
  const wf = status?.workflow;

  const save = async (patch: Parameters<typeof api.saveSettings>[0]) => {
    setBusy(true);
    try {
      setSettings(await api.saveSettings(patch));
      await refreshStatus(true);
      await refreshModels(true);
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/60 p-4 sm:items-center" onMouseDown={() => setOpen(false)}>
      <div
        className="rise w-full max-w-[560px] rounded-[var(--radius-panel)] border border-line bg-panel shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
      >
        <div className="flex items-center border-b border-line/70 px-6 py-4">
          <h2 className="font-display text-3xl font-bold">Settings</h2>
          <button onClick={() => setOpen(false)} className="ml-auto grid size-8 place-items-center rounded-full text-muted hover:bg-raised hover:text-fg" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>

        <div className="space-y-7 px-6 py-5">
          <section className="space-y-3">
            <div>
              <h3 className="text-[15px] font-semibold">Cloud models</h3>
              <p className="text-[13px] text-muted">Seedance, Kling, Veo, FLUX 3, Nano Banana and more, through Comfy Router. One Comfy API key covers all of them.</p>
            </div>
            <StatusLine ok={status ? (status.router.configured ? status.router.ok : null) : null}>
              {!status
                ? "Checking…"
                : !status.router.configured
                  ? "No API key yet."
                  : status.router.ok
                    ? `Connected with key ${settings.apiKeyHint}${settings.apiKeyFromEnv ? " (from .env)" : ""}.`
                    : status.router.message}
            </StatusLine>
            <ApiKeyForm />
          </section>

          <section className="space-y-3">
            <div>
              <h3 className="text-[15px] font-semibold">Open-weights models</h3>
              <p className="text-[13px] text-muted">Z-Image, Qwen Image Edit, LTX-2 and MiniMax H3 run as ComfyUI workflows through the Comfy SDK.</p>
            </div>
            <Segmented
              value={settings.workflowTarget}
              options={[
                { value: "local", label: "On this computer" },
                { value: "cloud", label: "On Comfy Cloud" },
              ]}
              onChange={(workflowTarget) => save({ workflowTarget })}
            />
            {settings.workflowTarget === "local" ? (
              <div className="space-y-2.5">
                <StatusLine ok={wf ? wf.comfyui.ok : null}>
                  {wf?.comfyui.ok
                    ? `ComfyUI ${wf.comfyui.version ?? ""} is running${wf.comfyui.device ? ` on ${wf.comfyui.device}` : ""}.`
                    : "ComfyUI isn't running. Open Comfy Desktop (or start ComfyUI), then refresh."}
                </StatusLine>
                <StatusLine ok={wf ? (wf.comfyui.ok ? wf.proxy.ok : null) : null}>
                  {wf?.proxy.ok
                    ? `Comfy API proxy is serving at ${wf.proxy.url}${wf.proxy.managed ? " (started by Comfield)" : ""}.`
                    : wf?.proxy.installed
                      ? wf.proxy.message ?? "Comfy API proxy isn't running yet."
                      : (
                        <>
                          Comfy API proxy isn't installed. In the Comfield folder run <code className="rounded bg-raised px-1 text-fg">npm run setup:local</code>.
                        </>
                      )}
                </StatusLine>
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void save({ comfyuiUrl: comfyUrl });
                  }}
                >
                  <input
                    value={comfyUrl}
                    onChange={(e) => setComfyUrl(e.target.value)}
                    className="min-w-0 flex-1 rounded-lg border border-line bg-ink/60 px-3 py-2 text-[13px] focus:border-dim focus:outline-none"
                    aria-label="ComfyUI address"
                  />
                  <button type="submit" disabled={busy || comfyUrl === settings.comfyuiUrl} className="rounded-lg bg-raised px-3 text-[13px] font-medium disabled:text-dim">
                    Save address
                  </button>
                </form>
                <p className="text-[12px] text-dim">Comfy Desktop and ComfyUI usually listen on http://127.0.0.1:8188 (some setups use port 8000).</p>
              </div>
            ) : (
              <StatusLine ok={settings.hasApiKey}>
                {settings.hasApiKey
                  ? "Workflows run on Comfy Cloud with your API key (requires a Comfy Cloud subscription with API access)."
                  : "Add your API key above to run workflows on Comfy Cloud."}
              </StatusLine>
            )}
            <button
              onClick={async () => {
                setBusy(true);
                await refreshStatus(true);
                await refreshModels(true).catch(() => undefined);
                setBusy(false);
              }}
              className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12.5px] text-muted hover:bg-raised hover:text-fg"
            >
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />} Check again
            </button>
          </section>

          <HfTokenSection />

          <section className="rounded-xl bg-ink/50 p-4 text-[12.5px] text-muted">
            <p className="flex items-center gap-1.5 font-medium text-fg">
              <Check className="size-4 text-ok" /> Your work stays on your machine
            </p>
            <p className="mt-1">Every image and video is downloaded into the Comfield data folder as soon as it's ready, so nothing disappears when provider links expire.</p>
          </section>
        </div>
      </div>
    </div>
  );
}

function HfTokenSection() {
  const settings = useApp((s) => s.settings);
  const setSettings = useApp((s) => s.setSettings);
  const toast = useApp((s) => s.toast);
  const [token, setToken] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async (value: string | null) => {
    setSaving(true);
    try {
      setSettings(await api.saveSettings({ hfToken: value }));
      setToken("");
      toast(value ? "Hugging Face token saved." : "Hugging Face token removed.", "ok");
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-3">
      <div>
        <h3 className="text-[15px] font-semibold">Model downloads</h3>
        <p className="text-[13px] text-muted">
          The Models page downloads files from Hugging Face. A few models are gated: accept the license on the model's Hugging Face page, then add a read token here. Most models don't need one.
        </p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (token.trim()) void save(token.trim());
        }}
        className="flex gap-2"
      >
        <input
          type="password"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder={settings?.hasHfToken ? "Token saved" : "hf_…"}
          autoComplete="off"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-lg border border-line bg-ink/60 px-3 py-2 text-[13px] placeholder:text-dim focus:border-dim focus:outline-none"
          aria-label="Hugging Face token"
        />
        <button type="submit" disabled={!token.trim() || saving} className="rounded-lg bg-raised px-3 text-[13px] font-medium disabled:text-dim">
          {saving ? <Loader2 className="size-4 animate-spin" /> : "Save token"}
        </button>
      </form>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-dim">
        <a href="https://huggingface.co/settings/tokens" target="_blank" rel="noreferrer" className="flex items-center gap-1 text-lav hover:underline">
          Create a token on huggingface.co <ExternalLink className="size-3" />
        </a>
        <span>Stored only on this computer.</span>
        {settings?.hasHfToken && (
          <button type="button" onClick={() => save(null)} className="text-muted underline-offset-2 hover:text-fg hover:underline">
            Remove token
          </button>
        )}
      </p>
    </section>
  );
}
