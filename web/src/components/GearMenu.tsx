import clsx from "clsx";
import { BookOpen, Bug, Code, ExternalLink, Keyboard, Settings, SlidersHorizontal } from "lucide-react";
import { useState, type ReactNode } from "react";
import { ISSUES_URL, REPO_URL } from "../lib/links";
import { useApp } from "../lib/store";
import { useClickOutside } from "./ui";

function Item({ icon, title, note, onClick, href }: { icon: ReactNode; title: string; note?: string; onClick?: () => void; href?: string }) {
  const body = (
    <>
      <span className="mt-0.5 text-muted group-hover:text-fg">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[13.5px] font-medium">
          {title}
          {href && <ExternalLink className="size-3 text-dim" />}
        </span>
        {note && <span className="block text-[12px] text-dim">{note}</span>}
      </span>
    </>
  );
  const cls = "group flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-raised focus-visible:bg-raised";
  return href ? (
    <a href={href} target="_blank" rel="noreferrer" className={cls} role="menuitem" onClick={onClick}>
      {body}
    </a>
  ) : (
    <button className={cls} role="menuitem" onClick={onClick}>
      {body}
    </button>
  );
}

/** The gear button: settings, the built-in guide, shortcuts and project links. */
export function GearMenu() {
  const [open, setOpen] = useState(false);
  const setSettingsOpen = useApp((s) => s.setSettingsOpen);
  const openGuide = useApp((s) => s.openGuide);
  const ref = useClickOutside(open, () => setOpen(false));
  const go = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className={clsx("grid size-9 place-items-center rounded-full text-muted hover:bg-raised hover:text-fg", open && "bg-raised text-fg")}
        aria-label="Menu"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Settings className="size-[18px]" />
      </button>
      {open && (
        <div role="menu" className="rise absolute top-full right-0 z-50 mt-2 w-[280px] rounded-[var(--radius-panel)] border border-line bg-panel p-1.5 shadow-2xl shadow-black/50">
          <Item icon={<SlidersHorizontal className="size-4" />} title="Settings" note="API key, your GPU and engines" onClick={go(() => setSettingsOpen(true))} />
          <Item icon={<BookOpen className="size-4" />} title="How to use" note="Every tool in the studio, explained" onClick={go(() => openGuide("start"))} />
          <Item icon={<Keyboard className="size-4" />} title="Keyboard shortcuts" onClick={go(() => openGuide("shortcuts"))} />
          <div className="mx-3 my-1 border-t border-line/70" />
          <Item icon={<Code className="size-4" />} title="Comfield on GitHub" note="Source code, docs and updates" href={REPO_URL} onClick={() => setOpen(false)} />
          <Item icon={<Bug className="size-4" />} title="Report a problem" href={ISSUES_URL} onClick={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}
