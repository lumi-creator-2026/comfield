// Comfy Router models. Each definition maps Comfield's normalized request onto the
// partner model's own native request body (Router forwards it unchanged), using the
// per-model schemas published at https://docs.comfy.org/router-schemas/.

import { MOTIONS } from "../../../shared/presets";
import { dimsFor } from "./sizing";
import type { BuildContext, ImageInput, RouterModelDef } from "./types";

const IMG_ASPECTS = ["1:1", "3:4", "4:3", "9:16", "16:9", "2:3", "3:2", "4:5", "5:4", "21:9"];

const noFeatures = { text: true, references: 0, startFrame: false, endFrame: false, audio: false, negativePrompt: false, seed: false };

const compact = <T extends Record<string, unknown>>(obj: T): T => {
  for (const k of Object.keys(obj)) if (obj[k] === undefined) delete obj[k];
  return obj;
};

const asOneOrMany = (items: string[]) => (items.length === 1 ? items[0] : items);

// ---------------------------------------------------------------- image models

const flux3: RouterModelDef = {
  id: "bfl/flux-3-image",
  routerId: "bfl/flux-3-image",
  engine: "router",
  kind: "image",
  name: "FLUX 3",
  vendor: "Black Forest Labs",
  tagline: "Frontier photorealism, typography and multi-reference edits",
  badges: ["NEW", "EDIT"],
  features: { ...noFeatures, references: 10 },
  aspectRatios: IMG_ASPECTS,
  resolutions: [
    { value: "1k", label: "1K" },
    { value: "1.5k", label: "1.5K" },
    { value: "2k", label: "2K" },
    { value: "4k", label: "4K" },
  ],
  durations: [],
  maxCount: 4,
  defaults: { aspectRatio: "3:4", resolution: "1k" },
  typicalSeconds: 25,
  build: (ctx) =>
    compact({
      prompt: ctx.prompt,
      aspect_ratio: ctx.aspectRatio,
      resolution: ctx.resolution,
      images: ctx.refs.length ? asOneOrMany(ctx.refs.map((r) => r.base64)) : undefined,
    }),
};

function geminiImage(id: string, name: string, tagline: string, badges: string[], typicalSeconds: number): RouterModelDef {
  return {
    id,
    routerId: id,
    engine: "router",
    kind: "image",
    name,
    vendor: "Google",
    tagline,
    badges,
    features: { ...noFeatures, references: 8, seed: true },
    aspectRatios: ["1:1", "3:4", "4:3", "9:16", "16:9", "2:3", "3:2", "4:5", "5:4", "21:9"],
    resolutions: [
      { value: "1K", label: "1K" },
      { value: "2K", label: "2K" },
      { value: "4K", label: "4K" },
    ],
    durations: [],
    maxCount: 4,
    defaults: { aspectRatio: "3:4", resolution: "1K" },
    typicalSeconds,
    build: (ctx) => ({
      contents: [
        {
          role: "user",
          parts: [
            ...ctx.refs.map((r) => ({ inlineData: { mimeType: r.mime, data: r.base64 } })),
            { text: ctx.prompt },
          ],
        },
      ],
      generationConfig: compact({
        responseModalities: ["TEXT", "IMAGE"],
        imageConfig: { aspectRatio: ctx.aspectRatio, imageSize: ctx.resolution },
        seed: ctx.seed,
      }),
      uploadImagesToStorage: true,
    }),
  };
}

const nanoBananaPro = geminiImage(
  "vertexai/gemini-3-pro-image",
  "Nano Banana Pro",
  "Google's reasoning image model: precise edits, text and consistency",
  ["TOP", "EDIT"],
  30,
);
const nanoBanana21 = geminiImage(
  "vertexai/gemini-nano-banana-2.1",
  "Nano Banana 2.1",
  "Fast, cheap and great at conversational edits",
  ["NEW", "FAST", "EDIT"],
  15,
);

function seedream(id: string, name: string, tiers: Record<string, number>, minPixels: number, maxPixels: number, tagline: string, badges: string[]): RouterModelDef {
  return {
    id,
    routerId: id,
    engine: "router",
    kind: "image",
    name,
    vendor: "ByteDance",
    tagline,
    badges,
    features: { ...noFeatures, references: 10, seed: true },
    aspectRatios: IMG_ASPECTS,
    resolutions: Object.keys(tiers).map((t) => ({ value: t, label: t })),
    durations: [],
    maxCount: 4,
    defaults: { aspectRatio: "3:4", resolution: Object.keys(tiers)[0] },
    typicalSeconds: 20,
    build: (ctx) => {
      const { width, height } = dimsFor(ctx.aspectRatio, tiers[ctx.resolution] ?? Object.values(tiers)[0], {
        multiple: 16,
        minPixels,
        maxPixels,
      });
      return compact({
        prompt: ctx.prompt,
        size: `${width}x${height}`,
        image: ctx.refs.length ? asOneOrMany(ctx.refs.map((r) => r.dataUri)) : undefined,
        seed: ctx.seed,
        watermark: false,
        response_format: "url",
      });
    },
  };
}

const seedreamPro = seedream(
  "byteplus/seedream-5-0-pro-260628",
  "Seedream 5.0 Pro",
  { "1K": 1_100_000, "2K": 4_100_000 },
  1_048_576,
  4_194_304,
  "Cinematic detail with rich multi-image blending",
  ["TOP", "EDIT"],
);
const seedreamFlash = seedream(
  "byteplus/seedream-5-0-flash-260915",
  "Seedream 5.0 Flash",
  { "1K": 1_100_000, "1.5K": 2_400_000, "2K": 4_200_000 },
  921_600,
  4_624_220,
  "Seedream quality at flash speed",
  ["FAST", "EDIT"],
);

const gptImage2: RouterModelDef = {
  id: "openai/gpt-image-2",
  routerId: "openai/gpt-image-2",
  engine: "router",
  kind: "image",
  name: "GPT Image 2",
  vendor: "OpenAI",
  tagline: "Instruction-following image generation and editing",
  badges: ["EDIT"],
  features: { ...noFeatures, references: 8 },
  aspectRatios: ["1:1", "3:2", "2:3"],
  resolutions: [
    { value: "low", label: "Draft" },
    { value: "medium", label: "Standard" },
    { value: "high", label: "High" },
  ],
  durations: [],
  maxCount: 4,
  defaults: { aspectRatio: "1:1", resolution: "medium" },
  typicalSeconds: 45,
  build: (ctx) =>
    compact({
      prompt: ctx.prompt,
      size: ctx.aspectRatio === "3:2" ? "1536x1024" : ctx.aspectRatio === "2:3" ? "1024x1536" : "1024x1024",
      quality: ctx.resolution,
      n: 1,
      image: ctx.refs.length ? ctx.refs.map((r) => r.dataUri) : undefined,
    }),
};

const qwenImage3: RouterModelDef = {
  id: "qwen/qwen-image-3.0",
  routerId: "qwen/qwen-image-3.0",
  engine: "router",
  kind: "image",
  name: "Qwen Image 3.0",
  vendor: "Alibaba Qwen",
  tagline: "Strong text rendering and faithful edits",
  badges: ["EDIT"],
  features: { ...noFeatures, references: 3, negativePrompt: true, seed: true },
  aspectRatios: IMG_ASPECTS,
  resolutions: [
    { value: "1K", label: "1K" },
    { value: "2K", label: "2K" },
  ],
  durations: [],
  maxCount: 4,
  defaults: { aspectRatio: "3:4", resolution: "1K" },
  typicalSeconds: 25,
  build: (ctx) => {
    const { width, height } = dimsFor(ctx.aspectRatio, ctx.resolution === "2K" ? 4_000_000 : 1_050_000, {
      multiple: 16,
      minPixels: 262_144,
      maxPixels: 6_553_600,
    });
    return {
      input: {
        messages: [
          {
            role: "user",
            content: [...ctx.refs.map((r) => ({ image: r.dataUri })), { text: ctx.prompt }],
          },
        ],
      },
      parameters: compact({
        n: 1,
        size: `${width}*${height}`,
        seed: ctx.seed,
        negative_prompt: ctx.negative || undefined,
        prompt_extend: true,
        watermark: false,
      }),
    };
  },
};

const klingImageO1: RouterModelDef = {
  id: "kling/kling-image-o1",
  routerId: "kling/kling-image-o1",
  engine: "router",
  kind: "image",
  name: "Kling Image O1",
  vendor: "Kling AI",
  tagline: "Omni image model with strong character consistency",
  badges: ["EDIT"],
  features: { ...noFeatures, references: 6 },
  aspectRatios: ["1:1", "3:4", "4:3", "9:16", "16:9", "2:3", "3:2", "21:9"],
  resolutions: [
    { value: "1k", label: "1K" },
    { value: "2k", label: "2K" },
    { value: "4k", label: "4K" },
  ],
  durations: [],
  maxCount: 4,
  defaults: { aspectRatio: "3:4", resolution: "1k" },
  typicalSeconds: 40,
  build: (ctx) =>
    compact({
      prompt: withKlingRefs(ctx.prompt, ctx.refs.length),
      aspect_ratio: ctx.aspectRatio,
      resolution: ctx.resolution,
      n: 1,
      image_list: ctx.refs.length ? ctx.refs.map((r) => ({ image: r.base64 })) : undefined,
    }),
};

const grokImage: RouterModelDef = {
  id: "xai/grok-imagine-image-2.0",
  routerId: "xai/grok-imagine-image-2.0",
  engine: "router",
  kind: "image",
  name: "Grok Imagine 2.0",
  vendor: "xAI",
  tagline: "Bold, vivid images in seconds",
  badges: ["FAST"],
  features: { ...noFeatures },
  aspectRatios: ["1:1", "3:4", "4:3", "9:16", "16:9", "2:3", "3:2"],
  resolutions: [
    { value: "1k", label: "1K" },
    { value: "2k", label: "2K" },
  ],
  durations: [],
  maxCount: 4,
  defaults: { aspectRatio: "3:4", resolution: "1k" },
  typicalSeconds: 12,
  build: (ctx) => ({ prompt: ctx.prompt, aspect_ratio: ctx.aspectRatio, resolution: ctx.resolution, n: 1 }),
};

// ---------------------------------------------------------------- video models

const VIDEO_ASPECTS = ["16:9", "9:16", "1:1", "4:3", "3:4", "21:9"];

function contentItems(ctx: BuildContext): Record<string, unknown>[] {
  const items: Record<string, unknown>[] = [{ type: "text", text: ctx.prompt }];
  const frame = (img: ImageInput, role: string) => ({ type: "image_url", image_url: { url: img.dataUri }, role });
  if (ctx.start) items.push(frame(ctx.start, "first_frame"));
  if (ctx.end) items.push(frame(ctx.end, "last_frame"));
  // Keyframe roles and reference roles are mutually exclusive.
  if (!ctx.start && !ctx.end) for (const r of ctx.refs) items.push(frame(r, "reference_image"));
  return items;
}

const seedance25: RouterModelDef = {
  id: "byteplus/dreamina-seedance-2-5-260628",
  routerId: "byteplus/dreamina-seedance-2-5-260628",
  engine: "router",
  kind: "video",
  name: "Seedance 2.5",
  vendor: "ByteDance",
  tagline: "Cinematic multi-shot video with native audio, up to 1080p",
  badges: ["TOP", "AUDIO"],
  features: { text: true, references: 4, startFrame: true, endFrame: true, audio: true, negativePrompt: false, seed: true },
  aspectRatios: ["16:9", "9:16", "1:1", "4:3", "3:4", "21:9"],
  resolutions: [
    { value: "480p", label: "480p" },
    { value: "720p", label: "720p" },
    { value: "1080p", label: "1080p" },
  ],
  durations: [5, 8, 10, 15],
  maxCount: 4,
  defaults: { aspectRatio: "16:9", resolution: "720p", duration: 5, audio: true },
  typicalSeconds: 120,
  build: (ctx) =>
    compact({
      content: contentItems(ctx),
      duration: ctx.duration,
      resolution: ctx.resolution,
      ratio: ctx.start ? "adaptive" : ctx.aspectRatio,
      generate_audio: ctx.audio,
      seed: ctx.seed,
      watermark: false,
    }),
};

const klingOmni: RouterModelDef = {
  id: "kling/kling-v3-omni",
  routerId: "kling/kling-v3-omni",
  engine: "router",
  kind: "video",
  name: "Kling 3.0 Omni",
  vendor: "Kling AI",
  tagline: "Expressive motion, start/end frames and reference images",
  badges: ["AUDIO"],
  features: { text: true, references: 4, startFrame: true, endFrame: true, audio: true, negativePrompt: false, seed: false },
  aspectRatios: ["16:9", "9:16", "1:1"],
  resolutions: [
    { value: "720p", label: "720p Standard" },
    { value: "1080p", label: "1080p Pro" },
  ],
  durations: [5, 10, 15],
  maxCount: 4,
  defaults: { aspectRatio: "16:9", resolution: "1080p", duration: 5, audio: true },
  typicalSeconds: 150,
  build: (ctx) => {
    const imageList: Record<string, unknown>[] = [];
    if (ctx.start) imageList.push({ image_url: ctx.start.base64, type: "first_frame" });
    if (ctx.end && ctx.start) imageList.push({ image_url: ctx.end.base64, type: "end_frame" });
    const useRefs = !ctx.start && ctx.refs.length > 0;
    if (useRefs) for (const r of ctx.refs) imageList.push({ image_url: r.base64 });
    return compact({
      prompt: useRefs ? withKlingRefs(ctx.prompt, ctx.refs.length) : ctx.prompt,
      duration: String(ctx.duration),
      mode: ctx.resolution === "720p" ? "std" : "pro",
      aspect_ratio: ctx.start ? undefined : ctx.aspectRatio,
      sound: ctx.audio ? "on" : "off",
      image_list: imageList.length ? imageList : undefined,
    });
  },
};

function veo(id: string, name: string, badges: string[], typicalSeconds: number, tagline: string): RouterModelDef {
  return {
    id,
    routerId: id,
    engine: "router",
    kind: "video",
    name,
    vendor: "Google",
    tagline,
    badges,
    features: { text: true, references: 3, startFrame: true, endFrame: true, audio: true, negativePrompt: true, seed: true },
    aspectRatios: ["16:9", "9:16"],
    resolutions: [
      { value: "720p", label: "720p" },
      { value: "1080p", label: "1080p" },
    ],
    durations: [4, 6, 8],
    maxCount: 4,
    defaults: { aspectRatio: "16:9", resolution: "720p", duration: 8, audio: true },
    typicalSeconds,
    build: (ctx) => {
      const img = (i: ImageInput) => ({ bytesBase64Encoded: i.base64, mimeType: i.mime === "image/png" ? "image/png" : "image/jpeg" });
      const motion = MOTIONS.find((m) => m.id === ctx.req.motion);
      const instance = compact({
        prompt: ctx.prompt,
        image: ctx.start ? img(ctx.start) : undefined,
        lastFrame: ctx.start && ctx.end ? img(ctx.end) : undefined,
        cameraControl: ctx.start && motion?.veo ? motion.veo : undefined,
        referenceImages:
          !ctx.start && ctx.refs.length ? ctx.refs.slice(0, 3).map((r) => ({ image: img(r), referenceType: "asset" })) : undefined,
      });
      return {
        instances: [instance],
        parameters: compact({
          aspectRatio: ctx.aspectRatio,
          durationSeconds: ctx.duration,
          generateAudio: ctx.audio,
          resolution: ctx.resolution,
          sampleCount: 1,
          seed: ctx.seed,
          negativePrompt: ctx.negative || undefined,
          personGeneration: "allow_adult",
        }),
      };
    },
  };
}

const veo31 = veo("veo/veo-3.1-generate-001", "Veo 3.1", ["TOP", "AUDIO"], 120, "Google's flagship: realistic physics, dialogue and sound");
const veo31Fast = veo("veo/veo-3.1-fast-generate-001", "Veo 3.1 Fast", ["FAST", "AUDIO"], 70, "Veo quality, faster and cheaper");

const minimaxH3: RouterModelDef = {
  id: "minimax/minimax-h3",
  routerId: "minimax/minimax-h3",
  engine: "router",
  kind: "video",
  name: "MiniMax H3",
  vendor: "MiniMax",
  tagline: "Hailuo 03: dynamic action and precise camera direction",
  badges: ["NEW"],
  features: { text: true, references: 4, startFrame: true, endFrame: true, audio: false, negativePrompt: false, seed: true },
  aspectRatios: ["16:9", "9:16", "1:1", "4:3", "3:4", "21:9"],
  resolutions: [
    { value: "768P", label: "768p" },
    { value: "2K", label: "2K" },
  ],
  durations: [5, 10, 15],
  maxCount: 4,
  defaults: { aspectRatio: "16:9", resolution: "768P", duration: 5 },
  typicalSeconds: 150,
  build: (ctx) =>
    compact({
      content: contentItems(ctx),
      duration: ctx.duration,
      resolution: ctx.resolution,
      ratio: ctx.start || ctx.end ? undefined : ctx.aspectRatio,
      seed: ctx.seed,
    }),
};

function ltx(id: string, name: string, resolutions: { value: string; label: string }[], badges: string[], typicalSeconds: number, tagline: string): RouterModelDef {
  const sizes: Record<string, [number, number]> = { "720p": [1280, 720], "1080p": [1920, 1080], "1440p": [2560, 1440], "4k": [3840, 2160] };
  return {
    id,
    routerId: id,
    engine: "router",
    kind: "video",
    name,
    vendor: "Lightricks",
    tagline,
    badges,
    features: { text: true, references: 0, startFrame: false, endFrame: false, audio: true, negativePrompt: false, seed: false },
    aspectRatios: ["16:9", "9:16"],
    resolutions,
    durations: [4, 6, 8, 10],
    maxCount: 4,
    defaults: { aspectRatio: "16:9", resolution: "1080p", duration: 6, audio: true },
    typicalSeconds,
    build: (ctx) => {
      const [w, h] = sizes[ctx.resolution] ?? sizes["1080p"];
      const portrait = ctx.aspectRatio === "9:16";
      return {
        prompt: ctx.prompt,
        duration: ctx.duration,
        fps: 25,
        generate_audio: ctx.audio,
        resolution: portrait ? `${h}x${w}` : `${w}x${h}`,
      };
    },
  };
}

const ltxPro = ltx(
  "ltx/ltx-2-5-pro",
  "LTX 2.5 Pro",
  [
    { value: "720p", label: "720p" },
    { value: "1080p", label: "1080p" },
  ],
  ["AUDIO"],
  90,
  "Lightricks' production model with synced audio",
);
const ltxFast = ltx(
  "ltx/ltx-2-5-fast",
  "LTX 2.5 Fast",
  [
    { value: "720p", label: "720p" },
    { value: "1080p", label: "1080p" },
    { value: "1440p", label: "1440p" },
    { value: "4k", label: "4K" },
  ],
  ["FAST", "4K", "AUDIO"],
  45,
  "Fast drafts up to native 4K",
);

const flux3Video: RouterModelDef = {
  id: "bfl/flux-3-video",
  routerId: "bfl/flux-3-video",
  engine: "router",
  kind: "video",
  name: "FLUX 3 Video",
  vendor: "Black Forest Labs",
  tagline: "FLUX-grade visuals in motion, with audio",
  badges: ["NEW", "AUDIO"],
  features: { text: true, references: 0, startFrame: true, endFrame: true, audio: true, negativePrompt: false, seed: false },
  aspectRatios: ["16:9", "9:16", "1:1", "4:3", "3:4", "21:9"],
  resolutions: [
    { value: "hd", label: "HD" },
    { value: "fhd", label: "Full HD" },
  ],
  durations: [5, 8, 10, 15, 20],
  maxCount: 4,
  defaults: { aspectRatio: "16:9", resolution: "hd", duration: 5, audio: true },
  typicalSeconds: 120,
  build: (ctx) => {
    const keyframes = ctx.start ? (ctx.end ? [ctx.start.base64, ctx.end.base64] : ctx.start.base64) : undefined;
    return compact({
      mode: ctx.start ? "i2v" : "t2v",
      prompt: ctx.prompt,
      aspect_ratio: ctx.start ? "auto" : ctx.aspectRatio,
      duration: ctx.duration,
      resolution: ctx.resolution,
      generate_audio: ctx.audio,
      keyframes,
    });
  },
};

const wan3: RouterModelDef = {
  id: "wan/wan3.0-video",
  routerId: "wan/wan3.0-video",
  engine: "router",
  kind: "video",
  name: "Wan 3.0",
  vendor: "Alibaba Wan",
  tagline: "Long takes up to 30s with audio and reference control",
  badges: ["NEW", "AUDIO"],
  features: { text: true, references: 4, startFrame: true, endFrame: true, audio: true, negativePrompt: true, seed: true },
  aspectRatios: ["16:9", "9:16", "1:1", "4:3", "3:4"],
  resolutions: [
    { value: "480P", label: "480p" },
    { value: "720P", label: "720p" },
    { value: "1080P", label: "1080p" },
  ],
  durations: [5, 10, 15, 30],
  maxCount: 4,
  defaults: { aspectRatio: "16:9", resolution: "720P", duration: 5, audio: true },
  typicalSeconds: 150,
  build: (ctx) => {
    const media: Record<string, unknown>[] = [];
    if (ctx.start) media.push({ type: "first_frame", url: ctx.start.dataUri });
    if (ctx.end) media.push({ type: "last_frame", url: ctx.end.dataUri });
    for (const r of ctx.refs) media.push({ type: "reference_image", url: r.dataUri });
    return {
      input: compact({
        prompt: ctx.prompt,
        negative_prompt: ctx.negative || undefined,
        media: media.length ? media : undefined,
      }),
      parameters: compact({
        resolution: ctx.resolution,
        ratio: ctx.start || ctx.end ? "adaptive" : ctx.aspectRatio,
        duration: ctx.duration,
        audio: ctx.audio,
        seed: ctx.seed,
        prompt_extend: true,
        watermark: false,
      }),
    };
  },
};

const grokVideo: RouterModelDef = {
  id: "xai/grok-imagine-video-1.5",
  routerId: "xai/grok-imagine-video-1.5",
  engine: "router",
  kind: "video",
  name: "Grok Imagine Video 1.5",
  vendor: "xAI",
  tagline: "Fun, fast clips from text or a single image",
  badges: ["FAST"],
  features: { text: true, references: 3, startFrame: true, endFrame: false, audio: false, negativePrompt: false, seed: false },
  aspectRatios: ["16:9", "9:16", "1:1", "4:3", "3:4", "3:2", "2:3"],
  resolutions: [],
  durations: [5, 8, 10, 15],
  maxCount: 4,
  defaults: { aspectRatio: "16:9", duration: 8 },
  typicalSeconds: 60,
  build: (ctx) =>
    compact({
      prompt: ctx.prompt,
      duration: ctx.duration,
      aspect_ratio: ctx.aspectRatio,
      image: ctx.start ? { type: "image_url", url: ctx.start.dataUri } : undefined,
      reference_images: !ctx.start && ctx.refs.length ? ctx.refs.map((r) => ({ url: r.dataUri })) : undefined,
    }),
};

/** Kling addresses reference images from the prompt as <<<image_N>>>. */
function withKlingRefs(prompt: string, count: number): string {
  if (!count || /<<<image_\d+>>>/.test(prompt)) return prompt;
  const tags = Array.from({ length: count }, (_, i) => `<<<image_${i + 1}>>>`).join(", ");
  return `${prompt} (References: ${tags})`;
}

export const ROUTER_MODELS: RouterModelDef[] = [
  // image
  nanoBananaPro,
  seedreamPro,
  flux3,
  gptImage2,
  nanoBanana21,
  seedreamFlash,
  qwenImage3,
  klingImageO1,
  grokImage,
  // video
  seedance25,
  klingOmni,
  veo31,
  minimaxH3,
  ltxPro,
  flux3Video,
  wan3,
  veo31Fast,
  ltxFast,
  grokVideo,
];
