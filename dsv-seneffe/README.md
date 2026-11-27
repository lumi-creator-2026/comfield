# DSV Logistics — Seneffe · Immersive 3D experience

A scroll-driven WebGL journey through a modern logistics site: arrival, the building, the docks and trucks, the warehouse interior, operations, data, people, sustainability and Seneffe's place in Europe.

> **Status:** concept / production-ready front-end. All 3D is procedural (no photos or 3D scans were available). The interior was modelled from two reference photos of the site: blue uprights and orange beams on the racking, yellow location signs, yellow protectors and barriers, big bags on wooden pallets, yellow forklifts and reach trucks, operators in orange hi-vis, red sprinkler pipes, LED high-bay lights, and a light concrete floor with white and yellow markings.
> **No operational facts about DSV Seneffe are stated.** Dashboard values, map connections and sustainability content are clearly flagged placeholders (see *Content & data*).

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production bundle in dist/
npm run preview
# force a render tier for testing: /?quality=high | medium | low
```

---

## 1. Architecture

| Layer | Tech | Why |
|---|---|---|
| App shell | **React 19 + TypeScript + Vite** | One immersive page: a static SPA is simpler and faster than Next.js here. The components port to a Next.js `app/` route unchanged, if you need SSR for the surrounding corporate pages. |
| 3D | **Three.js + React Three Fiber + Drei** | Declarative scene graph, plus `PerformanceMonitor`, `AdaptiveDpr`, `Environment` and `Html` from Drei. |
| Post FX | **@react-three/postprocessing** | N8AO (ambient occlusion), mip-map bloom, SMAA and vignette. Only on capable tiers. |
| Motion | **GSAP** (intro timeline) + **Lenis** (smooth scroll) + CSS transitions | Lenis drives one scroll value, and GSAP is used only where a timeline is needed. |
| State | **Zustand** + a mutable `live` object | React state holds discrete UI changes. Per-frame values (scroll `f`, pointer, intro progress) are kept in plain objects so the render loop never causes React re-renders. |

```
src/
  App.tsx                 page composition, scene/tone attributes
  state/store.ts          zustand store + `live` per-frame values
  hooks/scroller.ts       Lenis → continuous scene coordinate `f`
  hooks/useEnvironment.ts quality detection, reduced motion, reveal, magnetic
  data/                   ALL editable content & data (see below)
  audio/SoundManager.ts   opt-in sound design architecture
  components/             DOM layer: Intro, Navigation (+ProgressRail), CustomCursor,
                          Sections (Hero, LogisticsFlow, Warehouse, People, CommandCenter,
                          Sustainability, Seneffe, Contact/Footer), DataDashboard, charts
  three/                  WebGL layer
    Experience.tsx        Canvas, quality tiers, post-processing
    director.ts           camera shots + scene "moods" timeline
    CameraRig.tsx         scroll / intro / hover-focus / parallax camera
    Atmosphere.tsx        fog, background, lights, environment, ground
    Building.tsx          shell, façade, 12 docks with sectional doors, office, roof
    Site.tsx              yard, road, markings, poles, trees, car park, trailers
    Trucks.tsx            tractor-trailer model + arrive/reverse/dock/depart loop
    Warehouse3D.tsx       racking, loads, signs, bulk big bags, prep zone (instanced)
    Activity.tsx          forklifts, reach trucks, conveyors, people
    Overlays.tsx          flow path & stations, command-center layers, people lines
    EuropeMap.tsx         dot-matrix Europe + animated connections
    Ambience.tsx          light shafts, dust particles
    layout.ts             single source of truth for site dimensions
    materials.ts          shared materials + procedural textures
```

The component names map onto the brief: `Hero3D` → `three/*` + `Hero`, `Warehouse3D`, `LogisticsFlow` (`Operations` + `LogisticsFlow3D`), `DataDashboard`, `EuropeMap`, `Sustainability`, `PeopleSection`, `Navigation`, `CustomCursor`.

## 2. Scenes and transitions

One persistent canvas sits behind the page. Each section is a tall "stage" with pinned content. The scroll position maps to a continuous coordinate `f` (0 = Overview … 8 = Contact), and `director.ts` turns `f` into a camera shot and a **mood** (roof opacity, fog, background, lights, which overlays are visible). Camera distance is blended in **log space**, so the move from inside an aisle (≈ 5 m) to a view of Europe (≈ 5 km) feels like one even zoom.

| f | Scene | Camera | Mood |
|---|---|---|---|
| intro | Arrive | flies in from ~1.4 km | night, fog |
| 0 | Overview | aerial ¾ view | night, roof on |
| 1 | Operations | elevated cut-away | roof off, flow path + 6 stations |
| 2 | Data | slow orbit | denser fog behind dashboards |
| 2.55 → 2.82 | *transition* | yard → **through the open entry dock** | façade dissolves near the camera |
| 3 | Warehouse | eye level, main aisle | interior LEDs on, light shafts, dust |
| 4 | People | prep zone | flows converge on the teams |
| 5 | Technology | rises through the roof to plan view | command-center layers |
| 6 | Sustainability | wide daylight view | bright, light background |
| 7 | Seneffe | zooms out to Europe | dot map, arcs, site becomes a point |
| 8 | Contact | minimal aerial | night |

"Explore the site" runs a 5-second Lenis scroll to the Warehouse stage, so the camera flies through the dock door into the building.

## 3. Interactions

- **Flow steps:** hover, focus or tap a step to move the camera towards its station. The station brightens, the others dim and an info card appears.
- **Command center:** a radio group (Warehouse / Transport / People / Technology / Sustainability) switches the 3D layers: zone volumes, transport flows, rings around people, links between system nodes, and the roof/lighting grid.
- **Dashboard:** keyboard-navigable tabs, line chart with crosshair tooltip, bar chart with per-bar tooltip, and a table view for each chart.
- Magnetic buttons, a custom cursor whose label follows `data-cursor`, pointer parallax on the camera, reveal-on-view, and a progress rail.

## 4. Responsive

- **Portrait screens:** exterior shots pull the camera back by up to ×2.4, and interior shots widen the field of view, so the subject stays framed.
- **Below 960 px:** full-screen menu, content anchored to the bottom over a vertical scrim, progress rail hidden.
- **Below 640 px:** the dashboard and sustainability pillars become swipeable strips, and the type scale switches to `clamp(3rem, 14vw, 5rem)`.
- The custom cursor is disabled on touch devices and when reduced motion is on.

## 5. Performance strategy

- **Instancing everywhere.** Uprights, braces, beams, loads, big bags, signs (an atlas UV per instance), markings, trees and map dots are each drawn as one `InstancedMesh`.
- **Shared materials** and procedural `CanvasTexture`s, so nothing has to be downloaded for the 3D. The Europe dots are precomputed at build time into `europe-dots.json` (≈ 39 KB, `npm run gen:map`).
- **Quality tiers** (`high`, `medium`, `low`) are picked from device signals (pointer type, cores, memory, GPU renderer). At runtime, drei's `PerformanceMonitor` lowers the tier when the frame rate drops, and `AdaptiveDpr` adjusts the resolution. The *Performance mode* toggle forces `low`: no shadows and no post-processing, fewer racks and loads, fewer people and vehicles, 200 particles, and a device pixel ratio of at most 1.15.
- **Dynamic depth range.** The near and far planes follow the camera's altitude, from metres to kilometres.
- **Code splitting.** The 3D bundle loads lazily, after the DOM and intro are already on screen.
- **Ready for GLB assets.** To replace a procedural object with a real scan or model, load a `.glb` with drei's `useGLTF(url, true)` (Draco enabled) inside the same `<Suspense>` boundary, at the coordinates from `layout.ts`.

## 6. Accessibility

Semantic landmarks, a skip link and visible focus rings. Navigation, steps, tabs (arrow keys) and the mode radio group all work from the keyboard. Charts have `aria-label`s plus a table view, and the canvas is `aria-hidden` because all meaning is in the DOM. **`prefers-reduced-motion`** gives a short intro, no camera smoothing or parallax, static vehicles and people, no particles, no smooth scroll and no CSS animations. Text sits on scrims for contrast, and there is a fallback when WebGL is unavailable.

## 7. Sound

`audio/SoundManager.ts`: **off by default**, and it only starts after the user clicks the sound toggle. A synthesised ambient bed (filtered brown noise plus a low hum) and a soft cue on scene changes work without any files. Recorded cues can be added with `sound.register('door', '/audio/door.mp3')` and `sound.play('door')`.

## 8. Content and data: what to replace before going live

| File | What | Current state |
|---|---|---|
| `src/components/Logo.tsx` | logo | **text placeholder**: use the official DSV asset from the brand team |
| `src/three/materials.ts` → `signPanelTex` | façade sign | text placeholder |
| `src/data/dashboard.ts` | dashboards | `sampleSource` returns values marked `sample: true` (a "Sample data" badge is shown). Implement `DashboardSource` against a real API |
| `src/data/network.ts` | map connections | 8 destinations marked `placeholder: true` |
| `src/data/content.ts` | copy, contact, socials | contact fields are `null`, so "To be provided" is shown |
| `SUSTAINABILITY_PILLARS` | sustainability | topics only; each says "Verified content to be provided by DSV" |
| `src/three/layout.ts` | site geometry | stylised layout, not surveyed: adjust the dock count, dimensions and zones to the real site |
