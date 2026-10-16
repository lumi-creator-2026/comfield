import { useEffect, useRef, useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Guide } from "./components/Guide";
import { Lightbox } from "./components/Lightbox";
import { Onboarding } from "./components/Onboarding";
import { SettingsDialog } from "./components/SettingsDialog";
import { Toasts } from "./components/Toasts";
import { TopBar } from "./components/TopBar";
import { connectEvents, useApp } from "./lib/store";
import { Library } from "./pages/Library";
import { Models } from "./pages/Models";
import { Studio } from "./pages/Studio";

export default function App() {
  const boot = useApp((s) => s.boot);
  const loaded = useApp((s) => s.loaded);
  const status = useApp((s) => s.status);
  const [bootError, setBootError] = useState<string | null>(null);
  const lastStatus = useRef("");

  useEffect(() => {
    // Deep link into the guide, e.g. /image?guide=models
    const guide = new URLSearchParams(location.search).get("guide");
    if (guide) useApp.getState().openGuide(guide);
    boot().catch((err: Error) => setBootError(err.message));
    const disconnect = connectEvents();
    // Also starts comfy-api-proxy as soon as ComfyUI appears (e.g. Desktop opened later).
    const timer = setInterval(() => useApp.getState().refreshStatus(true), 15_000);
    return () => {
      disconnect();
      clearInterval(timer);
    };
  }, [boot]);

  // Global shortcuts: "/" jumps to the prompt, "?" opens the guide.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable=true]") || e.ctrlKey || e.metaKey || e.altKey) return;
      const { lightbox, settingsOpen, guide, openGuide } = useApp.getState();
      if (e.key === "?") {
        e.preventDefault();
        openGuide("shortcuts");
      } else if (e.key === "/" && !lightbox && !settingsOpen && !guide) {
        const prompt = document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Prompt"]');
        if (prompt) {
          e.preventDefault();
          prompt.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Tab title follows the page.
  const page = useLocation().pathname.split("/")[1] || "image";
  useEffect(() => {
    const titles: Record<string, string> = { video: "Video Studio", library: "Library", models: "Models" };
    document.title = `Comfield ${titles[page] ?? "Image Studio"}`;
  }, [page]);

  // When an engine comes up or goes down, refresh which models are usable.
  useEffect(() => {
    if (!status) return;
    const sig = [status.router.ok, status.workflow.comfyui.ok, status.workflow.proxy.ok, status.workflow.target].join();
    if (lastStatus.current && lastStatus.current !== sig) useApp.getState().refreshModels().catch(() => undefined);
    lastStatus.current = sig;
  }, [status]);

  if (bootError) {
    return (
      <div className="grid h-full place-items-center p-6 text-center">
        <div className="max-w-md space-y-3">
          <h1 className="font-display text-4xl font-bold">Comfield can't reach its server</h1>
          <p className="text-muted">{bootError}</p>
          <p className="text-muted">
            Start it with <code className="rounded bg-raised px-1.5 py-0.5 text-fg">npm start</code> in the Comfield folder, then reload this page.
          </p>
          <button className="mt-2 rounded-full bg-accent px-5 py-2 font-semibold text-accent-ink" onClick={() => location.reload()}>
            Reload
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <TopBar />
      <main className="min-h-0 flex-1">
        {loaded ? (
          <Routes>
            <Route path="/" element={<Navigate to="/image" replace />} />
            <Route path="/image" element={<Studio kind="image" />} />
            <Route path="/video" element={<Studio kind="video" />} />
            <Route path="/library" element={<Library />} />
            <Route path="/models" element={<Models />} />
            <Route path="*" element={<Navigate to="/image" replace />} />
          </Routes>
        ) : (
          <div className="grid h-full place-items-center text-muted">Loading the studio…</div>
        )}
      </main>
      <Lightbox />
      <SettingsDialog />
      <Guide />
      <Onboarding />
      <Toasts />
    </div>
  );
}
