import { Loader2, Sparkles, Undo2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { PROMPT_IDEAS } from "@shared/presets";
import type { MediaKind } from "@shared/types";
import { api } from "../lib/api";
import { useApp } from "../lib/store";

const MOD = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl";

export function PromptBox({ kind, onSubmit }: { kind: MediaKind; onSubmit: () => void }) {
  const prompt = useApp((s) => s.composer[kind].prompt);
  const setComposer = useApp((s) => s.setComposer);
  const hasKey = useApp((s) => Boolean(s.settings?.hasApiKey));
  const toast = useApp((s) => s.toast);
  const [enhancing, setEnhancing] = useState(false);
  const [previous, setPrevious] = useState<string | null>(null);
  const ref = useRef<HTMLTextAreaElement>(null);
  const ideas = useMemo(() => [...PROMPT_IDEAS[kind]].sort(() => Math.random() - 0.5).slice(0, 3), [kind]);

  const set = (value: string) => setComposer(kind, { prompt: value });

  const enhance = async () => {
    if (!prompt.trim() || enhancing) return;
    setEnhancing(true);
    try {
      const res = await api.enhance(prompt, kind);
      setPrevious(prompt);
      set(res.prompt);
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setEnhancing(false);
    }
  };

  return (
    <div className="rounded-[var(--radius-panel)] border border-line bg-ink/60 focus-within:border-dim">
      <textarea
        ref={ref}
        value={prompt}
        onChange={(e) => {
          set(e.target.value);
          setPrevious(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            onSubmit();
          }
        }}
        rows={4}
        placeholder={kind === "video" ? "Describe the scene and what happens in it…" : "Describe the image you want…"}
        className="block max-h-[40vh] min-h-[104px] w-full resize-y bg-transparent px-4 pt-3.5 pb-2 text-[15px] leading-relaxed placeholder:text-dim focus:outline-none"
        aria-label="Prompt"
      />
      {!prompt && (
        <div className="flex flex-wrap gap-1.5 px-3 pb-2">
          {ideas.map((idea) => (
            <button
              key={idea}
              onClick={() => set(idea)}
              className="max-w-full truncate rounded-full bg-raised px-2.5 py-1 text-left text-[12px] text-muted hover:text-fg"
              title={idea}
            >
              {idea}
            </button>
          ))}
        </div>
      )}
      <div className="flex items-center gap-2 border-t border-line/60 px-2 py-1.5">
        <button
          onClick={enhance}
          disabled={!prompt.trim() || enhancing || !hasKey}
          title={hasKey ? "Rewrite your idea into a detailed prompt (Claude via Comfy Router)" : "Add a Comfy API key to enhance prompts"}
          className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12.5px] font-medium text-lav hover:bg-raised disabled:text-dim disabled:hover:bg-transparent"
        >
          {enhancing ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
          {enhancing ? "Enhancing…" : "Enhance"}
        </button>
        {previous !== null && (
          <button
            onClick={() => {
              set(previous);
              setPrevious(null);
            }}
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-[12.5px] text-muted hover:bg-raised hover:text-fg"
          >
            <Undo2 className="size-3.5" /> Undo
          </button>
        )}
        <span className="ml-auto pr-2 text-[11.5px] text-dim tabular-nums">{prompt.length > 0 ? `${prompt.length} chars` : `${MOD} + Enter to generate`}</span>
      </div>
    </div>
  );
}
