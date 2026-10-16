import type { MediaKind } from "@shared/types";
import { Composer } from "../components/Composer";
import { Feed } from "../components/Feed";

export function Studio({ kind }: { kind: MediaKind }) {
  // Desktop: composer and feed scroll side by side. Phones: one column that scrolls as a whole.
  return (
    <div className="h-full overflow-y-auto lg:flex lg:overflow-hidden">
      <aside className="border-line/70 bg-panel lg:h-full lg:w-[420px] lg:shrink-0 lg:border-r">
        <Composer key={kind} kind={kind} />
      </aside>
      <section id="feed" className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto" aria-label={kind === "video" ? "Video takes" : "Image takes"}>
        <Feed kind={kind} />
      </section>
    </div>
  );
}
