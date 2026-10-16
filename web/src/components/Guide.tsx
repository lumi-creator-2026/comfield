import clsx from "clsx";
import {
  AudioLines,
  BookOpen,
  Clapperboard,
  Cloud,
  Coins,
  Cpu,
  Download,
  ExternalLink,
  Film,
  ImagePlus,
  Images,
  Info,
  Keyboard,
  Library as LibraryIcon,
  LifeBuoy,
  Maximize2,
  Video,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { MOTIONS, STYLES } from "@shared/presets";
import type { ModelInfo } from "@shared/types";
import { API_KEYS_URL, COMFY_DESKTOP_URL, ISSUES_URL, REPO_URL, ROUTER_DOCS_URL, SDK_DOCS_URL } from "../lib/links";
import { useApp } from "../lib/store";

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
const MOD = isMac ? "⌘" : "Ctrl";

function H({ children }: { children: ReactNode }) {
  return <h3 className="mt-6 mb-2 text-[15px] font-semibold first:mt-0">{children}</h3>;
}
function P({ children }: { children: ReactNode }) {
  return <p className="mb-3 max-w-[68ch] text-[14px] leading-relaxed text-fg/85">{children}</p>;
}
function Li({ term, children }: { term?: ReactNode; children: ReactNode }) {
  return (
    <li className="mb-2 max-w-[68ch] text-[14px] leading-relaxed text-fg/85">
      {term && <span className="font-semibold text-fg">{term}: </span>}
      {children}
    </li>
  );
}
function Ul({ children }: { children: ReactNode }) {
  return <ul className="mb-3 list-disc space-y-0.5 pl-5 marker:text-dim">{children}</ul>;
}
function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded-md border border-line bg-raised px-1.5 py-0.5 font-sans text-[12px] font-semibold text-fg">{children}</kbd>;
}
function A({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-lav underline-offset-2 hover:underline">
      {children}
      <ExternalLink className="size-3" />
    </a>
  );
}
function Note({ children }: { children: ReactNode }) {
  return <div className="mb-3 max-w-[68ch] rounded-xl bg-ink/60 px-4 py-3 text-[13.5px] leading-relaxed text-muted">{children}</div>;
}

function ModelTable({ models }: { models: ModelInfo[] }) {
  const yes = (on: boolean | number, label?: string) =>
    on ? <span className="text-fg">{typeof on === "number" ? `${on}` : (label ?? "Yes")}</span> : <span className="text-dim">No</span>;
  return (
    <div className="mb-4 overflow-x-auto rounded-xl border border-line/70">
      <table className="w-full min-w-[620px] text-left text-[13px]">
        <thead className="bg-raised/60 text-[12px] text-muted">
          <tr>
            <th className="px-3 py-2 font-medium">Model</th>
            <th className="px-3 py-2 font-medium">From text</th>
            <th className="px-3 py-2 font-medium">Reference images</th>
            {models[0]?.kind === "video" && <th className="px-3 py-2 font-medium">Start / end frame</th>}
            {models[0]?.kind === "video" && <th className="px-3 py-2 font-medium">Sound</th>}
            <th className="px-3 py-2 font-medium">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line/50">
          {models.map((m) => (
            <tr key={m.id}>
              <td className="px-3 py-2">
                <span className="font-medium">{m.name}</span> <span className="text-dim">{m.vendor}</span>
                <span className="block text-[12px] text-muted">{m.tagline}</span>
              </td>
              <td className="px-3 py-2">{yes(m.features.text)}</td>
              <td className="px-3 py-2">{yes(m.features.references)}</td>
              {m.kind === "video" && (
                <td className="px-3 py-2">{m.features.endFrame ? "Both" : m.features.startFrame ? "Start" : <span className="text-dim">No</span>}</td>
              )}
              {m.kind === "video" && <td className="px-3 py-2">{yes(m.features.audio)}</td>}
              <td className="px-3 py-2">{m.available ? <span className="text-ok">Ready</span> : <span className="text-muted">{m.unavailableReason}</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface Section {
  id: string;
  title: string;
  icon: LucideIcon;
  body: () => ReactNode;
}

function useSections(): Section[] {
  const models = useApp((s) => s.models);
  const setSettingsOpen = useApp((s) => s.setSettingsOpen);
  const openGuide = useApp((s) => s.openGuide);
  const settingsButton = (
    <button
      onClick={() => {
        openGuide(null);
        setSettingsOpen(true);
      }}
      className="rounded-full bg-accent px-4 py-1.5 text-[13px] font-semibold text-accent-ink"
    >
      Open settings
    </button>
  );
  const navigate = useNavigate();
  const group = (engine: ModelInfo["engine"], kind: ModelInfo["kind"]) => models.filter((m) => m.engine === engine && m.kind === kind);

  return [
    {
      id: "start",
      title: "Start here",
      icon: BookOpen,
      body: () => (
        <>
          <P>Comfield turns a few words into images and video clips. It works like a film set: every time you press Generate you make a shot, and each variation inside it is a take.</P>
          <H>Three steps</H>
          <ol className="mb-4 max-w-[68ch] space-y-3">
            {[
              ["Connect an engine", "Open-weights models run free on your own GPU through ComfyUI. Cloud models run on Comfy Router with a Comfy API key. You can use either or both."],
              ["Pick a studio and a model", "Image makes stills, Video makes clips. Open the model picker at the top of the left panel; open-weights models are listed first."],
              [`Describe the shot and press Generate`, `Write what you want to see, adjust the settings below the prompt, then press Generate or ${MOD} + Enter.`],
            ].map(([t, d], i) => (
              <li key={t} className="flex gap-3">
                <span className="font-display text-2xl leading-6 font-bold text-accent">{i + 1}</span>
                <span className="text-[14px] leading-relaxed text-fg/85">
                  <span className="font-semibold text-fg">{t}.</span> {d}
                </span>
              </li>
            ))}
          </ol>
          <div className="mb-4">{settingsButton}</div>
          <H>Reading the top bar</H>
          <Ul>
            <Li term="Image, Video, Library">switch between the two studios and everything you've made.</Li>
            <Li term="Cloud and Your GPU">engine status. Green means ready, grey means not set up yet, red means something needs attention. Click it to open Settings.</Li>
            <Li term="Yellow number on a tab">how many takes are still generating there.</Li>
            <Li term="Gear">Settings, this guide, keyboard shortcuts and project links.</Li>
          </Ul>
        </>
      ),
    },
    {
      id: "engines",
      title: "Engines",
      icon: Cpu,
      body: () => (
        <>
          <P>Comfield has two engines. Both are part of the Comfy Developer Platform, and you can switch between them per generation just by picking a model.</P>
          <div className="mb-4 grid gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-line/70 p-4">
              <p className="flex items-center gap-2 font-semibold">
                <Cpu className="size-4 text-ok" /> Open weights
              </p>
              <p className="mt-1 text-[13.5px] leading-relaxed text-fg/85">
                Z-Image Turbo, Qwen Image Edit, LTX-2, MiniMax H3 and FastH3 run as ComfyUI workflows. Free to run, private, and you see real step-by-step progress.
              </p>
              <p className="mt-2 text-[12.5px] text-muted">
                Needs Comfy Desktop (or ComfyUI) running, the model files downloaded, and the Comfy API proxy installed once with <code className="text-fg">npm run setup:local</code>.
              </p>
            </div>
            <div className="rounded-xl border border-line/70 p-4">
              <p className="flex items-center gap-2 font-semibold">
                <Cloud className="size-4 text-lav" /> Cloud models
              </p>
              <p className="mt-1 text-[13.5px] leading-relaxed text-fg/85">
                Seedance, Kling, Veo, MiniMax H3, LTX 2.5, Wan, FLUX 3, Nano Banana, Seedream, GPT Image and more through Comfy Router. No GPU needed.
              </p>
              <p className="mt-2 text-[12.5px] text-muted">
                Needs a Comfy API key with credits. <A href={API_KEYS_URL}>Create a key</A>
              </p>
            </div>
          </div>
          <H>No GPU?</H>
          <P>In Settings, set Open-weights models to "On Comfy Cloud". The same workflows then run on Comfy Cloud with your API key (this needs a Comfy Cloud plan with API access).</P>
          <Note>Everything you generate is downloaded to your computer as soon as it's ready, in the data folder inside Comfield. Provider links expire, your files don't.</Note>
        </>
      ),
    },
    {
      id: "image",
      title: "Image studio",
      icon: Images,
      body: () => (
        <>
          <P>The left panel is the composer. Work from top to bottom, then press Generate.</P>
          <Ul>
            <Li term="Model">click the model card to see every image model, what each is good at, and whether it's ready. Badges: Open weights, Top pick, New, Fast, 4K.</Li>
            <Li term="Reference images">add images with + or drag them in (files from your computer or finished takes from the feed). Use them to edit an image ("make it night time"), combine people and products, or keep a look. They're numbered, so you can say "put the jacket from image 2 on the person in image 1". Qwen Image Edit needs at least one.</Li>
            <Li term="Prompt">describe the subject, setting, light and mood. Click an idea under an empty prompt to start from an example.</Li>
            <Li term="Enhance">rewrites a short idea into a detailed prompt. It uses Claude through Comfy Router, so it needs an API key. Undo puts your original back.</Li>
            <Li term="Style">adds one look to the prompt, from {STYLES.slice(0, 4).map((s) => s.name).join(", ")} and {STYLES.length - 4} more. Click it again to remove it.</Li>
            <Li term="Direct the shot">film-set controls: shot size, camera angle, lens, depth of field and lighting.</Li>
            <Li term="Aspect ratio and resolution">the shape and size of the image. Each model offers the sizes it supports.</Li>
            <Li term="Takes">make 1 to 4 variations in one go.</Li>
            <Li term="Advanced">a seed to repeat a result exactly, and things to avoid (a negative prompt) on models that support it.</Li>
          </Ul>
          <Note>The line under Generate tells you where the run happens and, for cloud models, roughly what it will cost.</Note>
        </>
      ),
    },
    {
      id: "video",
      title: "Video studio",
      icon: Video,
      body: () => (
        <>
          <Ul>
            <Li term="Start frame">animate an image. The clip begins exactly on this picture. Drag in a file or a finished image take, or press Animate on any image.</Li>
            <Li term="End frame">choose where the shot lands; the model fills in the motion between the two frames. Add a start frame first. The arrows button swaps them.</Li>
            <Li term="References">without a start frame, some models accept reference images to keep a character or product consistent.</Li>
            <Li term="Camera motion">{MOTIONS.length} moves, from dolly in and crash zoom to orbit, bullet time and FPV drone. Hover a tile to preview the move; Auto lets the model decide. Moves become precise camera direction in the prompt, and Veo and Kling also get their native camera controls.</Li>
            <Li term="Duration">clip length in seconds; each model lists the lengths it supports.</Li>
            <Li term="Sound">models with sound generate a synchronized soundtrack (ambience, effects, music or dialogue). Turn it off for silent clips.</Li>
          </Ul>
          <Note>For the most control, make an image first, pick the best take, then press Animate. That image becomes the first frame of your video.</Note>
        </>
      ),
    },
    {
      id: "shots",
      title: "Shots and takes",
      icon: Clapperboard,
      body: () => (
        <>
          <P>The right side of each studio is the feed, newest shot first. Each shot shows its prompt, model and settings above its takes (A, B, C, D).</P>
          <Ul>
            <Li term="While a take is generating">you see its status (in queue, loading models, sampling with step numbers), the elapsed time and a progress bar. The × cancels it.</Li>
            <Li term="If a take fails">it says what went wrong and what to do; Try again reruns it with a new seed.</Li>
            <Li term="Hover a finished take">Animate (images), Favorite and Download. Click it to open the viewer.</Li>
            <Li term="Drag a finished image">onto a frame or reference slot to reuse it.</Li>
            <Li term="Reuse settings">loads that shot's prompt and settings back into the composer.</Li>
            <Li term="Trash">deletes the whole shot after you confirm.</Li>
          </Ul>
          <Note>Generations keep running if you close the page, and Comfield picks them back up after a restart.</Note>
        </>
      ),
    },
    {
      id: "viewer",
      title: "Viewer",
      icon: Maximize2,
      body: () => (
        <>
          <P>Click any finished take to see it full size, with its details on the right.</P>
          <Ul>
            <Li term="Animate">sends the image to the Video studio as the start frame.</Li>
            <Li term="Use as reference">adds the image to the Image studio's reference images.</Li>
            <Li term="Download">saves the original file.</Li>
            <Li term="Reuse settings, Favorite, Delete">same as in the feed.</Li>
            <Li term="Show sent prompt">shows the full prompt after styles, camera moves and shot settings were added.</Li>
          </Ul>
          <P>
            Use <Kbd>←</Kbd> <Kbd>→</Kbd> to step through takes and <Kbd>Esc</Kbd> to close.
          </P>
        </>
      ),
    },
    {
      id: "library",
      title: "Library",
      icon: LibraryIcon,
      body: () => (
        <>
          <P>Every finished image and video from both studios, newest first. Search by prompt or model name, or filter to images, videos or favorites. Click a take to open it in the viewer.</P>
          <Note>Files live in Comfield's data folder (data/media). Back it up to keep your work; delete it to start fresh.</Note>
        </>
      ),
    },
    {
      id: "models",
      title: "Studio models",
      icon: Film,
      body: () => (
        <>
          <P>Live list of every model the Image and Video studios can use, and whether it's ready on your setup. To download more open models, use the Models page.</P>
          <H>
            <span className="inline-flex items-center gap-2">
              <Cpu className="size-4 text-ok" /> Open weights, images
            </span>
          </H>
          <ModelTable models={group("workflow", "image")} />
          <H>
            <span className="inline-flex items-center gap-2">
              <Cpu className="size-4 text-ok" /> Open weights, video
            </span>
          </H>
          <ModelTable models={group("workflow", "video")} />
          <H>
            <span className="inline-flex items-center gap-2">
              <Cloud className="size-4 text-lav" /> Cloud, images
            </span>
          </H>
          <ModelTable models={group("router", "image")} />
          <H>
            <span className="inline-flex items-center gap-2">
              <Cloud className="size-4 text-lav" /> Cloud, video
            </span>
          </H>
          <ModelTable models={group("router", "video")} />
          <P>
            Capabilities: <ImagePlus className="inline size-3.5" /> reference images, <Film className="inline size-3.5" /> start and end frames,{" "}
            <AudioLines className="inline size-3.5" /> sound.
          </P>
        </>
      ),
    },
    {
      id: "downloads",
      title: "Downloading models",
      icon: Download,
      body: () => (
        <>
          <P>
            The Models page lists every open model in ComfyUI's template library, sorted by what it makes: Image, Video, Audio, 3D, Text, and Tools such as upscalers,
            depth maps and background removal. The list comes from your own ComfyUI, so it grows when ComfyUI updates.
          </P>
          <H>What the labels mean</H>
          <Ul>
            <Li term="Ready in Comfield">the files are on disk and the studio can use the model now. Use in studio takes you there with it selected.</Li>
            <Li term="Downloaded">every file for at least one of its workflows is on disk. Open in ComfyUI loads that workflow in ComfyUI.</Li>
            <Li term="Works in Comfield">the studio can use this model once its files are downloaded.</Li>
            <Li term="No label">not downloaded yet. A note like “1 of 4 files already on disk” means shared files, such as text encoders, are already there.</Li>
          </Ul>
          <H>Downloading</H>
          <P>
            Click a model to see its workflows and the exact files each one needs, with sizes. Download a set and Comfield saves the files straight into ComfyUI's models
            folder (the shared folder, with Comfy Desktop). Two files download at a time. Progress shows on the page and as a badge on the Models tab, so you can keep
            working in the studio.
          </P>
          <Ul>
            <Li term="Cancel">stops the download and deletes the partial file.</Li>
            <Li term="Retry">a failed download picks up where it stopped.</Li>
            <Li term="Gated models">a few models ask you to accept a license on Hugging Face first. Accept it on the model's page, then add a Hugging Face token in Settings.</Li>
          </Ul>
          <Note>Video models are large, often 30 to 80 GB. The Models page shows the free space on the drive the files go to.</Note>
          <button
            onClick={() => {
              openGuide(null);
              navigate("/models");
            }}
            className="rounded-full bg-accent px-4 py-1.5 text-[13px] font-semibold text-accent-ink"
          >
            Open the Models page
          </button>
        </>
      ),
    },
    {
      id: "costs",
      title: "Costs",
      icon: Coins,
      body: () => (
        <>
          <Ul>
            <Li term="Open weights">free. They use your GPU and electricity, nothing else.</Li>
            <Li term="Cloud models">paid per generation from your Comfy workspace credits. Under the Generate button you'll see Comfy Router's estimate before you run it, multiplied by the number of takes.</Li>
            <Li term="Enhance">a small Claude request through Comfy Router, billed the same way.</Li>
            <Li term="Canceling">a cloud take that the provider already started may still be charged.</Li>
          </Ul>
          <P>
            Add credits and see your usage at <A href="https://platform.comfy.org">platform.comfy.org</A>.
          </P>
        </>
      ),
    },
    {
      id: "shortcuts",
      title: "Keyboard shortcuts",
      icon: Keyboard,
      body: () => (
        <div className="max-w-md divide-y divide-line/50 rounded-xl border border-line/70">
          {[
            [[MOD, "Enter"], "Generate"],
            [["/"], "Jump to the prompt"],
            [["?"], "Open this guide"],
            [["←", "→"], "Previous or next take in the viewer"],
            [["Esc"], "Close the viewer, menus and dialogs"],
          ].map(([keys, label]) => (
            <div key={label as string} className="flex items-center justify-between gap-4 px-4 py-2.5 text-[14px]">
              <span className="text-fg/85">{label as string}</span>
              <span className="flex gap-1">
                {(keys as string[]).map((k) => (
                  <Kbd key={k}>{k}</Kbd>
                ))}
              </span>
            </div>
          ))}
        </div>
      ),
    },
    {
      id: "help",
      title: "Troubleshooting",
      icon: LifeBuoy,
      body: () => (
        <>
          <Ul>
            <Li term="Your GPU is grey">ComfyUI isn't running. Open <A href={COMFY_DESKTOP_URL}>Comfy Desktop</A> or start ComfyUI. Comfield looks for it on ports 8188 and 8000; set another address in Settings.</Li>
            <Li term="Your GPU is red">the Comfy API proxy couldn't start. Run <code className="text-fg">npm run setup:local</code> in the Comfield folder (needs Python 3.10 or newer), then click Check again in Settings.</Li>
            <Li term="Missing model files">the model picker lists the missing files. Click Download in Models and Comfield fetches them into ComfyUI's models folder for you.</Li>
            <Li term="A download fails">retry to resume it. If it says the model is gated, accept its license on Hugging Face and add a token in Settings.</Li>
            <Li term="Out of GPU memory">pick 480p or a shorter duration, and close other apps that use the GPU.</Li>
            <Li term="The first run is slow">models load into memory the first time; the next takes are much faster. Switching between model families reloads them.</Li>
            <Li term="Cloud key rejected or out of credits">check the key in Settings and your balance on platform.comfy.org.</Li>
            <Li term="Blocked by a safety filter">cloud providers refuse some prompts and images. Rephrase, or try a different model.</Li>
          </Ul>
          <P>
            Still stuck? <A href={ISSUES_URL}>Report a problem on GitHub</A>.
          </P>
        </>
      ),
    },
    {
      id: "about",
      title: "About",
      icon: Info,
      body: () => (
        <>
          <P>Comfield is an open-source creative studio (MIT license) built for Comfy's Open Source Higgsfield challenge on the Comfy Developer Platform:</P>
          <Ul>
            <Li term="Comfy Router">runs every cloud model through one API, using the official @comfyorg/sdk. <A href={ROUTER_DOCS_URL}>Docs</A></Li>
            <Li term="Comfy SDK and Comfy API v2">run the open-weights ComfyUI workflows on your GPU (through comfy-api-proxy) or on Comfy Cloud, with the same code. <A href={SDK_DOCS_URL}>Docs</A></Li>
          </Ul>
          <P>
            Source code, installation guide and roadmap: <A href={REPO_URL}>github.com/synthetic-ape/comfield</A>
          </P>
        </>
      ),
    },
  ];
}

export function Guide() {
  const section = useApp((s) => s.guide);
  const openGuide = useApp((s) => s.openGuide);
  const sections = useSections();
  const content = useRef<HTMLDivElement>(null);
  const current = sections.find((s) => s.id === section) ?? sections[0];

  useEffect(() => {
    if (!section) return;
    content.current?.scrollTo({ top: 0 });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && openGuide(null);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [section, openGuide]);

  if (!section) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-0 sm:p-4" onMouseDown={() => openGuide(null)}>
      <div
        className="rise flex h-full w-full max-w-[1040px] flex-col overflow-hidden border-line bg-panel shadow-2xl sm:h-[min(820px,92vh)] sm:rounded-[var(--radius-panel)] sm:border md:flex-row"
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="How to use Comfield"
      >
        <nav className="flex shrink-0 gap-1 overflow-x-auto border-b border-line/70 p-2 md:w-[230px] md:flex-col md:overflow-y-auto md:border-r md:border-b-0 md:p-3" aria-label="Guide sections">
          <p className="hidden px-3 pt-1 pb-3 font-display text-2xl font-bold md:block">How to use</p>
          {sections.map((s) => (
            <button
              key={s.id}
              onClick={() => openGuide(s.id)}
              aria-current={s.id === current.id}
              className={clsx(
                "flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13.5px] whitespace-nowrap",
                s.id === current.id ? "bg-raised font-semibold text-fg" : "text-muted hover:bg-raised/60 hover:text-fg",
              )}
            >
              <s.icon className={clsx("size-4", s.id === current.id ? "text-accent" : "")} />
              {s.title}
            </button>
          ))}
        </nav>
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-center border-b border-line/70 px-6 py-4">
            <h2 className="font-display text-3xl font-bold">{current.title}</h2>
            <button onClick={() => openGuide(null)} className="ml-auto grid size-8 place-items-center rounded-full text-muted hover:bg-raised hover:text-fg" aria-label="Close guide">
              <X className="size-4" />
            </button>
          </div>
          <div ref={content} className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            {current.body()}
          </div>
        </div>
      </div>
    </div>
  );
}
