import type { StatusReport } from "../../shared/types";
import { getApiKey, getSettings, onSettingsChange } from "./config";
import { comfyuiStatus, ensureProxy, proxyExecutable, proxyHealthy, proxyState } from "./local/comfyui";

const ROUTER_BASE = process.env.COMFY_ROUTER_BASE_URL || "https://api.comfy.org";

let routerCheck: { key: string; at: number; ok: boolean; message?: string } | null = null;
onSettingsChange(() => {
  routerCheck = null;
});

/** Verifies the API key against the Router catalog (cached for 10 minutes). */
async function checkRouter(): Promise<StatusReport["router"]> {
  const key = getApiKey();
  if (!key) return { configured: false, ok: null, message: "No Comfy API key yet." };
  if (routerCheck && routerCheck.key === key && Date.now() - routerCheck.at < 10 * 60_000) {
    return { configured: true, ok: routerCheck.ok, message: routerCheck.message };
  }
  let ok = false;
  let message: string | undefined;
  try {
    const res = await fetch(`${ROUTER_BASE}/v2/models?limit=1`, {
      headers: { "X-API-Key": key },
      signal: AbortSignal.timeout(6000),
    });
    ok = res.ok;
    if (res.status === 401) message = "The API key was rejected. Check it in Settings.";
    else if (!res.ok) message = `Comfy Router answered HTTP ${res.status}.`;
  } catch (err) {
    message = `Could not reach Comfy Router (${(err as Error).message}).`;
    // Network trouble is not cached so it recovers quickly.
    return { configured: true, ok: false, message };
  }
  routerCheck = { key, at: Date.now(), ok, message };
  return { configured: true, ok, message };
}

export async function getStatus(opts: { startProxy?: boolean } = {}): Promise<StatusReport> {
  const settings = getSettings();
  const [router, comfyui] = await Promise.all([checkRouter(), comfyuiStatus()]);
  let proxyOk = await proxyHealthy();
  if (!proxyOk && opts.startProxy && comfyui.ok && settings.workflowTarget === "local") {
    proxyOk = await ensureProxy();
  }
  const ps = proxyState();
  return {
    router,
    workflow: {
      target: settings.workflowTarget,
      comfyui: { url: settings.comfyuiUrl, ...comfyui },
      proxy: {
        url: settings.proxyUrl,
        ok: proxyOk,
        installed: proxyExecutable() !== null || proxyOk,
        managed: ps.managed,
        message: proxyOk ? undefined : ps.lastError,
      },
    },
  };
}
