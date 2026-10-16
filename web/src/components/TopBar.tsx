import clsx from "clsx";
import { useMemo } from "react";
import { GearMenu } from "./GearMenu";
import { NavLink } from "react-router-dom";
import { isActiveDownload, useApp } from "../lib/store";

export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect width="64" height="64" rx="14" fill="#2c2434" />
      <path
        d="M14 20h10M14 20v10M50 20H40M50 20v10M14 44h10M14 44V34M50 44H40M50 44V34"
        stroke="#F0FF41"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="32" cy="32" r="6" fill="#F0FF41" />
    </svg>
  );
}

function Dot({ state }: { state: "ok" | "off" | "bad" | "busy" }) {
  return (
    <span
      className={clsx(
        "inline-block size-2 rounded-full",
        state === "ok" && "bg-ok",
        state === "off" && "bg-dim",
        state === "bad" && "bg-danger",
        state === "busy" && "animate-pulse bg-lav",
      )}
    />
  );
}

export function TopBar() {
  const status = useApp((s) => s.status);
  const generations = useApp((s) => s.generations);
  const running = useMemo(
    () => Object.values(generations).filter((g) => g.status === "queued" || g.status === "running" || g.status === "saving"),
    [generations],
  );
  const setSettingsOpen = useApp((s) => s.setSettingsOpen);
  const downloads = useApp((s) => s.downloads);
  const activeDownloads = useMemo(() => Object.values(downloads).filter(isActiveDownload).length, [downloads]);

  const cloud: "ok" | "off" | "bad" = !status ? "off" : !status.router.configured ? "off" : status.router.ok ? "ok" : "bad";
  const wf = status?.workflow;
  const gpu: "ok" | "off" | "bad" =
    !wf ? "off" : wf.target === "cloud" ? cloud : !wf.comfyui.ok ? "off" : wf.proxy.ok ? "ok" : "bad";

  const runningImages = running.filter((g) => g.kind === "image").length;
  const runningVideos = running.filter((g) => g.kind === "video").length;

  const tab = ({ isActive }: { isActive: boolean }) =>
    clsx(
      "relative rounded-full px-2.5 py-1.5 text-[15px] font-medium transition-colors sm:px-4",
      isActive ? "bg-raised text-fg" : "text-muted hover:text-fg",
    );

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line/70 px-3 sm:px-5">
      <NavLink to="/image" className="flex shrink-0 items-center gap-2 pr-1 sm:pr-2" aria-label="Comfield home">
        <Logo className="size-8" />
        <span className="hidden font-display text-2xl font-bold tracking-wide md:inline">Comfield</span>
      </NavLink>

      <nav className="flex min-w-0 items-center gap-0.5 sm:gap-1" aria-label="Pages">
        <NavLink to="/image" className={tab}>
          Image
          {runningImages > 0 && <Badge n={runningImages} />}
        </NavLink>
        <NavLink to="/video" className={tab}>
          Video
          {runningVideos > 0 && <Badge n={runningVideos} />}
        </NavLink>
        <NavLink to="/library" className={tab}>
          Library
        </NavLink>
        <NavLink to="/models" className={tab} title={activeDownloads ? `${activeDownloads} downloading` : undefined}>
          Models
          {activeDownloads > 0 && <Badge n={activeDownloads} />}
        </NavLink>
      </nav>

      <div className="ml-auto flex items-center gap-2">
        <button
          onClick={() => setSettingsOpen(true)}
          className="hidden items-center gap-3 rounded-full border border-line px-3 py-1.5 text-[13px] text-muted hover:border-dim hover:text-fg sm:flex"
          title="Engine status"
        >
          <span className="flex items-center gap-1.5">
            <Dot state={cloud} /> Cloud
          </span>
          <span className="flex items-center gap-1.5">
            <Dot state={gpu} /> {wf?.target === "cloud" ? "Open models (cloud)" : "Your GPU"}
          </span>
        </button>
        <GearMenu />
      </div>
    </header>
  );
}

function Badge({ n }: { n: number }) {
  return (
    <span className="absolute -top-1 -right-1 grid min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] leading-4 font-bold text-accent-ink">
      {n}
    </span>
  );
}
