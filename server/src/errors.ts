import { ComfyError, JobFailed, routerErrors } from "@comfyorg/sdk";

export interface FriendlyError {
  code?: string;
  message: string;
  hint?: string;
}

const BY_CODE: Record<string, Omit<FriendlyError, "code">> = {
  insufficient_credits: {
    message: "Your Comfy workspace is out of credits.",
    hint: "Add credits at platform.comfy.org, then retry.",
  },
  unauthorized: { message: "The Comfy API key was rejected.", hint: "Check the key in Settings." },
  forbidden: { message: "This API key is not allowed to use this model.", hint: "Check your workspace permissions on platform.comfy.org." },
  not_enabled: {
    message: "Comfy Router queueing is not enabled for this key.",
    hint: "Create a new API key inside a Comfy workspace at platform.comfy.org.",
  },
  content_policy_violation: {
    message: "The model's safety filter blocked this request.",
    hint: "Rephrase the prompt or use different reference images.",
  },
  model_not_found: { message: "This model is not available on Comfy Router right now." },
  rate_limited: { message: "Too many requests right now.", hint: "Wait a moment and retry." },
  concurrency_limit_exceeded: { message: "Too many generations are running at once.", hint: "Wait for one to finish, then retry." },
  provider_timeout: { message: "The model provider timed out.", hint: "Retry in a moment." },
  deadline_exceeded: { message: "The generation took too long to return.", hint: "Retry; long videos can exceed the deadline." },
  service_unavailable: { message: "Comfy Router is temporarily unavailable.", hint: "Retry in a moment." },
  provider_error: { message: "The model provider returned an error." },
  queue_timeout: { message: "The request waited too long in the queue and expired.", hint: "Retry." },
  cancelled: { message: "Canceled." },
};

export function toFriendlyError(err: unknown): FriendlyError {
  if (err instanceof routerErrors.RouterError) {
    const code = err.errorType || undefined;
    const base = (code && BY_CODE[code]) || { message: err.message || "The model request failed." };
    if (err instanceof routerErrors.InvalidInput) {
      const details = err.detail
        .map((d) => `${d.loc?.filter((p) => p !== "body").join(".") || "input"}: ${d.msg}`)
        .slice(0, 3)
        .join("; ");
      return { code: "invalid_input", message: details ? `The model rejected the input: ${details}` : "The model rejected the input.", hint: "Try different settings or a different model." };
    }
    if (code === "provider_error" && err.message) return { code, message: `Provider error: ${trimMessage(err.message)}` };
    return { code, ...base };
  }
  if (err instanceof JobFailed) {
    const e = err.error as { message?: string; class_type?: string; node_id?: string } | null;
    const where = e?.class_type ? ` (node ${e.class_type})` : "";
    const msg = e?.message ? trimMessage(e.message) : err.message;
    const oom = /out of memory|OOM|CUDA error/i.test(msg);
    return {
      code: "job_failed",
      message: `ComfyUI could not finish the workflow${where}: ${msg}`,
      hint: oom ? "Your GPU ran out of memory. Try a lower resolution or a shorter duration." : undefined,
    };
  }
  if (err instanceof ComfyError) {
    const code = err.code || undefined;
    const base = code ? BY_CODE[code] : undefined;
    if (base) return { code, ...base };
    if (err.httpStatus === 401) return { code: "unauthorized", ...BY_CODE.unauthorized };
    if (err.httpStatus === 402) return { code: "insufficient_credits", ...BY_CODE.insufficient_credits };
    return { code, message: trimMessage(err.message) };
  }
  if (err instanceof Error) {
    if (err.name === "AbortError") return { code: "cancelled", message: "Canceled." };
    if (/fetch failed|ECONNREFUSED/i.test(err.message)) {
      return { code: "network", message: "Could not reach the service.", hint: "Check your internet connection or that ComfyUI is running." };
    }
    return { message: trimMessage(err.message) };
  }
  return { message: String(err) };
}

function trimMessage(msg: string): string {
  const oneLine = msg.replace(/\s+/g, " ").trim();
  return oneLine.length > 400 ? `${oneLine.slice(0, 400)}…` : oneLine;
}
