# Comfield architecture

Comfield is a local web app: a Node server that talks to the Comfy Developer Platform, and a React interface served by that server.

```
web/ (React, Vite, Tailwind)          server/ (Node 22, Hono, TypeScript via tsx)
  studios, feed, viewer, guide  ──▶   /api/*  ── generate.ts ──┬── engines/router.ts   ──▶ Comfy Router (api.comfy.org)
  models page                                                  └── engines/workflow.ts ──▶ comfy-api-proxy ──▶ ComfyUI
  live updates via SSE          ◀──   /api/events                                         └▶ Comfy Cloud
                                      /api/catalog ─── local/catalog.ts ───▶ ComfyUI /templates, /models, /internal/folder_paths
                                      /api/downloads ─ local/downloads.ts ─▶ Hugging Face ──▶ ComfyUI model folders
                                      /media, /uploads
shared/  types + creative presets used by both sides
workflows/  API-format ComfyUI graphs with input bindings
data/  settings.json, generations.json, uploads/, media/   (created at runtime, git-ignored)
```

## Request lifecycle

1. The composer posts a `GenerateRequest` to `POST /api/generate`: model id, prompt, presets, aspect ratio, resolution, duration, takes, image upload ids.
2. `generate.ts` validates it against the model's features, resolves uploaded images, composes the final prompt (`shared/presets.ts`: style, camera motion and shot settings) and creates one `Generation` per take. Each take gets its own seed.
3. Each take is dispatched to an engine and the API answers immediately. Progress reaches the browser over `GET /api/events` (server-sent events).
4. When a take finishes, its outputs are downloaded into `data/media/<generation id>/` and the generation is marked `succeeded` with local URLs.

On restart, `resumeActive()` re-attaches to every take that was still running, using the remote ids stored on the generation.

## Engines

### Comfy Router (`server/src/engines/router.ts`)

- Uses `@comfyorg/sdk`'s module-level `comfy.models` with the key from settings (`comfy.config({ credentials })`). The key is never placed in the process environment.
- `comfy.models.submit(routerId, body, { idempotencyKey: generation.id })` queues the run, `handle.events()` reports queue position and status, and `handle.get()` returns the provider's native result.
- Keys without a workspace can't use the queue (`NotEnabled`); Comfield then falls back to the synchronous `comfy.models.run`.
- Results have no common shape across providers. `models/extract.ts` walks the native JSON for media (`result.sample`, `content.video_url`, `data[].b64_json`, `inlineData`, `fileUri` and so on) unless a model supplies its own `extract()`.
- Router errors are mapped to plain-language messages with a fix (`errors.ts`).
- Cost estimates come from `POST /v2/models/{id}/estimate` (`assist.ts`).

### ComfyUI workflows (`server/src/engines/workflow.ts`)

- Uses the SDK's `Comfy` client, so the same code runs against:
  - **local**: `comfy-api-proxy` in front of your ComfyUI (`COMFY_BASE_URL=http://127.0.0.1:8189`, no key), or
  - **cloud**: Comfy Cloud (default base URL, your API key).
- `local/comfyui.ts` finds ComfyUI (8188, then 8000), lists installed model files through ComfyUI's `/models/{folder}`, and starts `comfy-api-proxy` from `.venv/` when needed.
- Each workflow file is an API-format graph plus **bindings**: for every input Comfield sets (prompt, seed, width, height, length, fps, images), the list of node inputs that receive it. `prepareGraph()` deep-copies the graph and fills the bindings:
  - **Sizes:** derived from aspect ratio and resolution, snapped to the workflow's grid (`size_multiple`) and pixel cap.
  - **Image-to-video:** follows the start frame's shape so nothing is cropped.
  - **Frame counts:** follow the model's rule (`8n+1` for LTX-2, `17n+5` for MiniMax H3).
  - **Optional image inputs:** unused ones are removed as the file's `optional` section describes.
- Images are uploaded with `client.assets.fromFile()` and bound to `LoadImage` nodes. `job.events()` streams progress, sampler steps and preview frames, and `job.outputs` are downloaded at the end.

## Model library (`server/src/local/catalog.ts`, `downloads.ts`)

The Models page is built from the user's own ComfyUI, so it always matches what that ComfyUI can run.

- **Catalog.** `GET {comfyui}/templates/index.json` lists ComfyUI's workflow templates by category. For every open-source template, Comfield fetches the template JSON and collects the files in `nodes[].properties.models` (subgraphs included): file name, model folder and download URL. Templates are grouped into model families by their first model name, categories map to a media type (image, video, audio, 3D, LLM) plus a *tool* flag, and each distinct file set becomes a *pack* (one per workflow). The result is cached in `data/catalog-cache.json` and rebuilt when ComfyUI's version or template index changes.
- **Comfield packs.** Each studio workflow model adds an "Everything Comfield needs" pack built from its `requiredModels`, attached to the family whose templates it was adapted from.
- **Status.** Presence comes from ComfyUI's `/models/{folder}` listing (cached for 30 s, cleared after downloads). A family is *ready* when one of its Comfield models is available, *downloaded* when any pack is complete, *partial* when some files are present, else *missing*.
- **Sizes.** Template sizes come from the index; per-file sizes come from a `HEAD` on the Hugging Face `resolve` URL (`X-Linked-Size`), cached in `data/model-sizes.json`.
- **Downloads.** `/internal/folder_paths` gives the directories behind each model folder; Comfield saves into the one named like the folder (Comfy Desktop lists its shared models folder first), and only if it exists on this machine. Only files listed in the catalog can be downloaded, names are checked so they stay inside the folder, and only model file extensions are accepted. Files stream to `<name>.comfield-part` with a free-space check (size plus 512 MB), resume with HTTP `Range`, and are renamed when complete. Two run at a time. An optional Hugging Face token (Settings or `HF_TOKEN`) is sent only to `huggingface.co`. Progress is pushed as `download` events.

## Data model

`shared/types.ts` is the contract between server and browser.

| Type | Purpose |
| --- | --- |
| `ModelInfo` | What the UI needs to render a model: features, aspect ratios, resolutions, durations, defaults, availability and the reason when unavailable. |
| `GenerateRequest` | What the composer sends. |
| `Generation` | One take: status, progress text, timing, outputs, remote ids for resuming, error with hint, favorite. |
| `CatalogModel`, `CatalogPack`, `CatalogFile` | A model family on the Models page, its workflows and their files with presence and size. |
| `DownloadJob` | One file download: status, bytes, total, speed, error and hint. |
| `ServerEvent` | Live update pushed over SSE. |

History is stored in `data/generations.json`, written atomically and debounced.

## HTTP API

| Method and path | Purpose |
| --- | --- |
| `GET /api/status` (`?start=1`) | Router key check, ComfyUI and proxy health (optionally starts the proxy) |
| `GET /api/settings`, `PUT /api/settings` | Public settings (the key is masked); update key, ComfyUI address, workflow target, Hugging Face token |
| `GET /api/models`, `POST /api/models/refresh` | Model catalog with live availability |
| `POST /api/uploads` | Upload an image (multipart `file`) |
| `POST /api/uploads/from-generation` | Turn a finished image take into an upload (Animate, Use as reference) |
| `POST /api/generate` | Start one or more takes |
| `POST /api/estimate` | Router cost estimate for a request |
| `POST /api/enhance` | Rewrite a prompt with Claude through Comfy Router |
| `GET /api/generations` | History, filterable by `kind`, `favorite`, `q` |
| `GET /api/generations/:id` | One take |
| `POST /api/generations/:id/cancel`, `/retry`, `/favorite` | Take actions |
| `DELETE /api/generations/:id` | Delete a take |
| `GET /api/catalog`, `POST /api/catalog/refresh` | Model library with live status, free disk space and whether downloads are possible |
| `POST /api/catalog/sizes` | File sizes for model URLs (`{ urls }`) |
| `GET /api/catalog/thumb/:file` | Template thumbnails, proxied from ComfyUI |
| `GET /api/downloads`, `POST /api/downloads` | List downloads; start downloads (`{ files: [{ folder, name }] }`, catalog files only) |
| `POST /api/downloads/cancel`, `POST /api/downloads/clear` | Cancel one download (`{ id }`); clear finished ones |
| `GET /api/events` | Server-sent events: `generation`, `generation-deleted`, `status`, `models-changed`, `catalog-changed`, `download` |
| `GET /media/*`, `GET /uploads/*` | Stored files, with HTTP range support for video |

Requests with an `Origin` header from another site are rejected, and the server binds to `127.0.0.1` by default.

## Adding a cloud model

1. Read the model's input schema: `https://docs.comfy.org/router-schemas/<provider>/<model>.json`.
2. Add a `RouterModelDef` to `ROUTER_MODELS` in `server/src/models/router.ts`:

```ts
const myModel: RouterModelDef = {
  id: "provider/model-id",
  routerId: "provider/model-id",
  engine: "router",
  kind: "video",
  name: "My Model",
  vendor: "Provider",
  tagline: "What it's good at, in one line",
  badges: ["NEW"],
  features: { text: true, references: 0, startFrame: true, endFrame: false, audio: true, negativePrompt: false, seed: true },
  aspectRatios: ["16:9", "9:16"],
  resolutions: [{ value: "720p", label: "720p" }],
  durations: [5, 10],
  maxCount: 4,
  defaults: { aspectRatio: "16:9", resolution: "720p", duration: 5, audio: true },
  typicalSeconds: 90,
  build: (ctx) => ({
    prompt: ctx.prompt,
    duration: ctx.duration,
    image: ctx.start?.dataUri,
  }),
};
```

3. Run `npm test`. The schema test builds every combination your definition allows and validates it against the published schema.

## Adding an open-weights workflow

1. Build and test the workflow in ComfyUI, then export it with **Save (API format)**.
2. Wrap it in the format described in [workflows/README.md](../workflows/README.md): `bindings`, `optional`, `outputs`, `constraints`, `required_models` and `defaults`.
3. Add or extend a family in `server/src/models/workflows.ts`, mapping modes (`t2i`, `edit`, `t2v`, `i2v`, `flf2v`) to workflow ids.
4. Run `npm test`. The workflow test checks every binding against the graph and looks for dangling links after optional inputs are removed.

## Front end

| Part | Where |
| --- | --- |
| State | `web/src/lib/store.ts` (zustand). The composer state per studio is persisted in `localStorage`. |
| Live updates | `connectEvents()`: an `EventSource` that reconnects with backoff and catches up on reconnect. |
| Layout | `pages/Studio.tsx`: composer on the left, feed on the right; one scrolling column on phones. `pages/Models.tsx`: type tabs, status filters, cards and a detail drawer (`/models?kind=video`, `/models?model=<id>`). |
| Design tokens | `web/src/styles.css`: aubergine ink, Comfy yellow accent, lavender secondary, Big Shoulders Display for slate-style headings, Instrument Sans for text. Camera-motion previews are pure CSS animations on a layered scene. |
| Guide | `components/Guide.tsx`, reachable from the gear menu, `?` and deep links such as `/image?guide=models`. |
