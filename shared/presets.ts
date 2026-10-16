// Creative presets: camera motions (video), visual styles and shot settings.
// Presets compile down to prompt language every modern model understands; some
// models additionally get a native camera control (see server/src/models).

import type { ShotSettings } from "./types";

export interface MotionPreset {
  id: string;
  name: string;
  group: "Push & pull" | "Orbit" | "Vertical" | "Lateral" | "Signature" | "Basic";
  /** Appended to the user prompt. */
  prompt: string;
  /** CSS animation name used for the live preview tile (web/src/styles/motions.css). */
  anim: string;
  /** Native Veo cameraControl, when one matches (Veo requires a start frame for it). */
  veo?: string;
  /** Native Kling camera_control (text-to-video only). */
  kling?: { type: string; config?: Record<string, number> };
}

export const MOTIONS: MotionPreset[] = [
  { id: "static", name: "Locked Off", group: "Basic", anim: "m-static", prompt: "Static locked-off camera on a tripod, no camera movement.", veo: "fixed" },
  { id: "handheld", name: "Handheld", group: "Basic", anim: "m-handheld", prompt: "Handheld documentary camera with subtle natural shake and breathing." },
  { id: "dolly-in", name: "Dolly In", group: "Push & pull", anim: "m-dolly-in", prompt: "Smooth slow dolly-in pushing toward the subject.", veo: "push_in", kling: { type: "simple", config: { zoom: 5 } } },
  { id: "dolly-out", name: "Dolly Out", group: "Push & pull", anim: "m-dolly-out", prompt: "Smooth dolly-out pulling away from the subject to reveal the surroundings.", veo: "pull_out", kling: { type: "simple", config: { zoom: -5 } } },
  { id: "crash-zoom-in", name: "Crash Zoom In", group: "Push & pull", anim: "m-crash-in", prompt: "Sudden fast crash zoom straight into the subject's face, energetic and dramatic." },
  { id: "crash-zoom-out", name: "Crash Zoom Out", group: "Push & pull", anim: "m-crash-out", prompt: "Sudden fast crash zoom out from a close-up to a wide shot." },
  { id: "dolly-zoom", name: "Dolly Zoom", group: "Signature", anim: "m-dolly-zoom", prompt: "Vertigo dolly zoom: the camera dollies in while zooming out, the background stretches while the subject stays the same size." },
  { id: "super-dolly", name: "Super Dolly", group: "Push & pull", anim: "m-super-dolly", prompt: "Long continuous fast dolly-in from a wide establishing shot to an extreme close-up." },
  { id: "orbit-left", name: "Orbit Left", group: "Orbit", anim: "m-orbit-left", prompt: "Camera orbits smoothly around the subject to the left, keeping it centered in frame." },
  { id: "orbit-right", name: "Orbit Right", group: "Orbit", anim: "m-orbit-right", prompt: "Camera orbits smoothly around the subject to the right, keeping it centered in frame." },
  { id: "orbit-360", name: "360 Orbit", group: "Orbit", anim: "m-orbit-360", prompt: "Full 360-degree orbit around the subject, continuous circular camera move." },
  { id: "bullet-time", name: "Bullet Time", group: "Signature", anim: "m-bullet-time", prompt: "Bullet time: the action freezes in mid-air while the camera sweeps in an arc around the subject." },
  { id: "crane-up", name: "Crane Up", group: "Vertical", anim: "m-crane-up", prompt: "Camera cranes up and rises above the subject, revealing the scene from above.", veo: "pedestal_up", kling: { type: "simple", config: { vertical: 5 } } },
  { id: "crane-down", name: "Crane Down", group: "Vertical", anim: "m-crane-down", prompt: "Camera cranes down from above, descending to the subject's eye level.", veo: "pedestal_down", kling: { type: "simple", config: { vertical: -5 } } },
  { id: "tilt-up", name: "Tilt Up", group: "Vertical", anim: "m-tilt-up", prompt: "Camera tilts up slowly from the ground to the sky.", veo: "tilt_up", kling: { type: "simple", config: { pan: 5 } } },
  { id: "tilt-down", name: "Tilt Down", group: "Vertical", anim: "m-tilt-down", prompt: "Camera tilts down slowly from the sky to the subject.", veo: "tilt_down", kling: { type: "simple", config: { pan: -5 } } },
  { id: "pan-left", name: "Pan Left", group: "Lateral", anim: "m-pan-left", prompt: "Camera pans slowly to the left across the scene.", veo: "pan_left", kling: { type: "simple", config: { tilt: -5 } } },
  { id: "pan-right", name: "Pan Right", group: "Lateral", anim: "m-pan-right", prompt: "Camera pans slowly to the right across the scene.", veo: "pan_right", kling: { type: "simple", config: { tilt: 5 } } },
  { id: "truck-left", name: "Truck Left", group: "Lateral", anim: "m-truck-left", prompt: "Camera trucks sideways to the left, tracking parallel to the subject.", veo: "truck_left", kling: { type: "simple", config: { horizontal: -5 } } },
  { id: "truck-right", name: "Truck Right", group: "Lateral", anim: "m-truck-right", prompt: "Camera trucks sideways to the right, tracking parallel to the subject.", veo: "truck_right", kling: { type: "simple", config: { horizontal: 5 } } },
  { id: "whip-pan", name: "Whip Pan", group: "Signature", anim: "m-whip-pan", prompt: "Fast whip pan with strong motion blur snapping to the subject." },
  { id: "fpv-drone", name: "FPV Drone", group: "Signature", anim: "m-fpv", prompt: "Fast FPV drone flight swooping low and banking through the scene, immersive first-person perspective." },
  { id: "aerial-reveal", name: "Aerial Reveal", group: "Signature", anim: "m-aerial", prompt: "Drone rises and tilts down to reveal a vast aerial view of the location.", kling: { type: "forward_up" } },
  { id: "snorricam", name: "Snorricam", group: "Signature", anim: "m-snorricam", prompt: "Body-mounted snorricam shot: the subject stays fixed in the center of frame while the world moves around them." },
  { id: "through-object", name: "Through Object", group: "Signature", anim: "m-through", prompt: "Camera pushes forward through a foreground object and emerges into the scene." },
  { id: "rack-focus", name: "Rack Focus", group: "Basic", anim: "m-rack-focus", prompt: "Rack focus shifting from the foreground to the subject in the background, shallow depth of field." },
  { id: "roll", name: "Barrel Roll", group: "Signature", anim: "m-roll", prompt: "Camera performs a slow barrel roll, rotating around the lens axis.", kling: { type: "simple", config: { roll: 5 } } },
];

export interface StylePreset {
  id: string;
  name: string;
  prompt: string;
  /** Two colors for the preview swatch gradient. */
  swatch: [string, string];
}

export const STYLES: StylePreset[] = [
  { id: "cinematic", name: "Cinematic", prompt: "cinematic film still, anamorphic lens, dramatic lighting, rich color grading, film grain", swatch: ["#1b2a49", "#e0a458"] },
  { id: "photoreal", name: "Photoreal", prompt: "ultra-realistic photograph, natural light, sharp detail, true-to-life skin and materials", swatch: ["#56635a", "#d9d2c3"] },
  { id: "editorial", name: "Editorial", prompt: "high-fashion editorial photography, studio strobe lighting, magazine cover quality", swatch: ["#2d2d2d", "#f2e8dc"] },
  { id: "analog", name: "Analog 35mm", prompt: "shot on 35mm film, Kodak Portra tones, soft halation, visible grain, candid", swatch: ["#7a4b2a", "#f3c98b"] },
  { id: "neon-noir", name: "Neon Noir", prompt: "neon noir, rain-soaked streets, magenta and cyan neon reflections, moody night atmosphere", swatch: ["#3a0ca3", "#f72585"] },
  { id: "golden-hour", name: "Golden Hour", prompt: "golden hour sunlight, warm backlight, long soft shadows, lens flare", swatch: ["#f4a259", "#5b8e7d"] },
  { id: "product", name: "Product Shot", prompt: "premium product photography, seamless backdrop, soft box lighting, crisp reflections, commercial", swatch: ["#e9ecef", "#adb5bd"] },
  { id: "anime", name: "Anime", prompt: "anime illustration, clean cel shading, expressive linework, vibrant palette", swatch: ["#ff8fab", "#7bdff2"] },
  { id: "3d-toon", name: "3D Toon", prompt: "stylized 3D animated feature look, soft global illumination, appealing character design", swatch: ["#ffb703", "#219ebc"] },
  { id: "claymation", name: "Claymation", prompt: "handmade claymation, plasticine textures, stop-motion charm, miniature set", swatch: ["#e76f51", "#2a9d8f"] },
  { id: "watercolor", name: "Watercolor", prompt: "loose watercolor painting, soft bleeding pigments, textured paper", swatch: ["#a8dadc", "#e5989b"] },
  { id: "ink", name: "Comic Ink", prompt: "bold comic book inking, halftone shading, dynamic composition", swatch: ["#111111", "#f1c40f"] },
  { id: "vaporwave", name: "Vaporwave", prompt: "vaporwave aesthetic, pastel gradients, retro 80s chrome, dreamy haze", swatch: ["#ff71ce", "#01cdfe"] },
  { id: "dark-fantasy", name: "Dark Fantasy", prompt: "dark fantasy concept art, volumetric fog, ominous atmosphere, painterly detail", swatch: ["#22223b", "#9a8c98"] },
];

export const SHOT_OPTIONS: Record<keyof ShotSettings, { label: string; options: { id: string; name: string; prompt: string }[] }> = {
  size: {
    label: "Shot size",
    options: [
      { id: "ecu", name: "Extreme close-up", prompt: "extreme close-up shot" },
      { id: "cu", name: "Close-up", prompt: "close-up shot" },
      { id: "mcu", name: "Medium close-up", prompt: "medium close-up shot" },
      { id: "ms", name: "Medium", prompt: "medium shot" },
      { id: "ws", name: "Wide", prompt: "wide shot" },
      { id: "ews", name: "Extreme wide", prompt: "extreme wide establishing shot" },
    ],
  },
  angle: {
    label: "Angle",
    options: [
      { id: "eye", name: "Eye level", prompt: "eye-level angle" },
      { id: "low", name: "Low angle", prompt: "low-angle hero shot looking up" },
      { id: "high", name: "High angle", prompt: "high-angle shot looking down" },
      { id: "overhead", name: "Overhead", prompt: "top-down overhead shot" },
      { id: "dutch", name: "Dutch tilt", prompt: "dutch angle, tilted horizon" },
      { id: "ots", name: "Over the shoulder", prompt: "over-the-shoulder shot" },
    ],
  },
  lens: {
    label: "Lens",
    options: [
      { id: "14", name: "14mm ultra-wide", prompt: "14mm ultra-wide lens with strong perspective" },
      { id: "24", name: "24mm wide", prompt: "24mm wide-angle lens" },
      { id: "35", name: "35mm", prompt: "35mm lens" },
      { id: "50", name: "50mm", prompt: "50mm standard lens" },
      { id: "85", name: "85mm portrait", prompt: "85mm portrait lens with flattering compression" },
      { id: "135", name: "135mm tele", prompt: "135mm telephoto lens, compressed background" },
      { id: "macro", name: "Macro", prompt: "macro lens, extreme detail" },
      { id: "fisheye", name: "Fisheye", prompt: "fisheye lens distortion" },
    ],
  },
  aperture: {
    label: "Depth of field",
    options: [
      { id: "f1.4", name: "f/1.4 dreamy", prompt: "shot at f/1.4, very shallow depth of field, creamy bokeh" },
      { id: "f2.8", name: "f/2.8 soft", prompt: "shot at f/2.8, shallow depth of field" },
      { id: "f8", name: "f/8 sharp", prompt: "shot at f/8, deep focus" },
      { id: "f16", name: "f/16 deep", prompt: "shot at f/16, everything in sharp focus" },
    ],
  },
  lighting: {
    label: "Lighting",
    options: [
      { id: "soft", name: "Soft daylight", prompt: "soft diffused daylight" },
      { id: "golden", name: "Golden hour", prompt: "warm golden hour light" },
      { id: "blue", name: "Blue hour", prompt: "cool blue hour twilight" },
      { id: "hard", name: "Hard sun", prompt: "hard midday sun with crisp shadows" },
      { id: "neon", name: "Neon", prompt: "colorful neon lighting" },
      { id: "rembrandt", name: "Rembrandt", prompt: "Rembrandt lighting, dramatic chiaroscuro" },
      { id: "silhouette", name: "Silhouette", prompt: "strong backlight, silhouette" },
      { id: "studio", name: "Studio", prompt: "three-point studio lighting" },
    ],
  },
};

/** Builds the prompt actually sent to the model from the user prompt plus presets. */
export function composePrompt(input: {
  prompt: string;
  style?: string;
  motion?: string;
  shot?: ShotSettings;
}): string {
  const base = input.prompt.trim();
  const parts: string[] = [base && !/[.!?…"')\]]$/.test(base) ? `${base}.` : base];
  const shotBits: string[] = [];
  if (input.shot) {
    for (const key of Object.keys(SHOT_OPTIONS) as (keyof ShotSettings)[]) {
      const id = input.shot[key];
      if (!id) continue;
      const opt = SHOT_OPTIONS[key].options.find((o) => o.id === id);
      if (opt) shotBits.push(opt.prompt);
    }
  }
  if (shotBits.length) parts.push(capitalize(shotBits.join(", ")) + ".");
  const motion = MOTIONS.find((m) => m.id === input.motion);
  if (motion) parts.push(motion.prompt);
  const style = STYLES.find((s) => s.id === input.style);
  if (style) parts.push(`Style: ${style.prompt}.`);
  return parts.filter(Boolean).join(" ");
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export const PROMPT_IDEAS: { image: string[]; video: string[] } = {
  image: [
    "A lone astronaut tending a glowing greenhouse on Mars, dust storm outside the glass",
    "Portrait of an elderly jazz musician in a smoky club, saxophone catching the stage light",
    "A tiny dragon curled around a steaming cup of coffee on a rainy windowsill",
    "Brutalist concrete villa on a cliff over a turquoise sea, minimalist architecture photo",
    "Streetwear model in a neon-lit greenhouse full of monstera leaves, low angle",
    "A cozy bookstore inside a hollow giant tree, warm lanterns, autumn evening",
  ],
  video: [
    "A paper boat sails down a flooded city street at night, neon reflections rippling",
    "A surfer carves through a massive turquoise wave at sunrise, spray glittering",
    "A chef flambés a pan in a busy kitchen, flames leap toward the camera",
    "A red fox trots through fresh snow in a silent pine forest, breath steaming",
    "A dancer spins in a field of tall golden grass as the wind picks up",
    "Hot air balloons drift over misty canyons at dawn",
  ],
};
