import clsx from "clsx";
import { Heart, Play, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { api } from "../lib/api";
import { useApp } from "../lib/store";
import { Segmented } from "../components/ui";

type Filter = "all" | "image" | "video" | "favorite";

export function Library() {
  const generations = useApp((s) => s.generations);
  const upsert = useApp((s) => s.upsert);
  const openLightbox = useApp((s) => s.openLightbox);
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");

  useEffect(() => {
    const t = setTimeout(() => {
      api
        .generations({
          kind: filter === "image" || filter === "video" ? filter : undefined,
          favorite: filter === "favorite",
          q: q.trim() || undefined,
          limit: 200,
        })
        .then((r) => upsert(r.items), () => undefined);
    }, 250);
    return () => clearTimeout(t);
  }, [filter, q, upsert]);

  const items = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return Object.values(generations)
      .filter((g) => g.status === "succeeded" && g.outputs.length)
      .filter((g) => (filter === "image" || filter === "video" ? g.kind === filter : filter === "favorite" ? g.favorite : true))
      .filter((g) => !needle || g.request.prompt.toLowerCase().includes(needle) || g.modelName.toLowerCase().includes(needle))
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [generations, filter, q]);

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-[1400px] px-4 pt-6 pb-20 sm:px-8">
        <div className="mb-6 flex flex-wrap items-end gap-4">
          <h1 className="font-display text-5xl font-bold">Library</h1>
          <span className="pb-1.5 text-muted">{items.length === 1 ? "1 take" : `${items.length} takes`}</span>
          <div className="ml-auto flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 rounded-xl border border-line bg-panel px-3 py-2 focus-within:border-dim">
              <Search className="size-4 text-dim" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search prompts or models" className="w-56 bg-transparent text-[13px] placeholder:text-dim focus:outline-none" />
            </label>
            <div className="w-[320px]">
              <Segmented
                value={filter}
                onChange={setFilter}
                options={[
                  { value: "all", label: "All" },
                  { value: "image", label: "Images" },
                  { value: "video", label: "Videos" },
                  { value: "favorite", label: "Favorites" },
                ]}
              />
            </div>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="grid place-items-center py-24 text-center text-muted">
            <p className="font-display text-3xl font-bold text-fg">{q || filter !== "all" ? "No takes match" : "Nothing here yet"}</p>
            <p className="mt-2">{q || filter !== "all" ? "Try another search or filter." : "Finished images and videos collect here."}</p>
          </div>
        ) : (
          <div className="columns-2 gap-2 sm:columns-3 lg:columns-4 2xl:columns-5">
            {items.map((g) => {
              const out = g.outputs[0];
              return (
                <button
                  key={g.id}
                  onClick={() => openLightbox(g.id)}
                  className="group relative mb-2 block w-full break-inside-avoid overflow-hidden rounded-[var(--radius-tile)] bg-raised"
                  style={{ aspectRatio: out.width && out.height ? `${out.width} / ${out.height}` : g.kind === "video" ? "16 / 9" : "1 / 1" }}
                >
                  {out.type === "video" ? (
                    <video
                      src={`${out.url}#t=0.1`}
                      muted
                      loop
                      playsInline
                      preload="metadata"
                      className="size-full object-cover"
                      onMouseEnter={(e) => void e.currentTarget.play().catch(() => undefined)}
                      onMouseLeave={(e) => e.currentTarget.pause()}
                    />
                  ) : (
                    <img src={out.url} alt={g.request.prompt} loading="lazy" className="size-full object-cover" />
                  )}
                  {out.type === "video" && (
                    <span className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-ink/70">
                      <Play className="size-3 fill-current" />
                    </span>
                  )}
                  {g.favorite && <Heart className="absolute top-2 left-2 size-4 fill-accent text-accent" />}
                  <span
                    className={clsx(
                      "absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-3 pt-8 pb-2 text-left text-[12px] opacity-0 transition-opacity group-hover:opacity-100",
                    )}
                  >
                    <span className="line-clamp-2">{g.request.prompt || "Image edit"}</span>
                    <span className="text-muted">{g.modelName}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
