import * as THREE from 'three';

/**
 * Textures dessinées au canvas (étiquettes, médaillons, ombres douces).
 * Mises en cache par clé : un même flacon dans la galerie et dans le panier
 * partage ses textures.
 */

const cache = new Map<string, THREE.Texture>();

function cssFont(variable: string, fallback: string) {
  if (typeof window === 'undefined') return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  return v ? `${v}, ${fallback}` : fallback;
}
export const serif = () => cssFont('--font-serif', 'Georgia, serif');
export const sans = () => cssFont('--font-sans', 'Helvetica, Arial, sans-serif');

function canvasTexture(key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true) {
  const hit = cache.get(key);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16; // three.js plafonne au maximum du GPU
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  cache.set(key, tex);
  return tex;
}

function spaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number) {
  // letter-spacing manuel (centré)
  const chars = [...text];
  const widths = chars.map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
  let cx = x - total / 2;
  const align = ctx.textAlign;
  ctx.textAlign = 'left';
  chars.forEach((c, i) => {
    ctx.fillText(c, cx, y);
    cx += widths[i] + spacing;
  });
  ctx.textAlign = align;
}

function goldGradient(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, '#9c7a2e');
  g.addColorStop(0.3, '#f1d98f');
  g.addColorStop(0.55, '#c9a24b');
  g.addColorStop(0.8, '#f3df9c');
  g.addColorStop(1, '#a5822f');
  return g;
}

/**
 * Oman Luxury : nom imprimé directement sur le verre (fond transparent).
 * 150 ml : capitales dorées ; 100 ml : capitales noires + fenêtre gravée.
 */
export function omanPrint(name: string, style: 'gold' | 'black') {
  return canvasTexture(`oman-print-${name}-${style}`, 1024, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${style === 'gold' ? 600 : 700} ${style === 'gold' ? 120 : 110}px ${sans()}`;
    ctx.fillStyle = style === 'gold' ? goldGradient(ctx, w * 0.3, 0, w * 0.7, h) : '#121010';
    spaced(ctx, name.toUpperCase(), w / 2, h / 2, style === 'gold' ? 14 : 12);
  });
}

/** « OMAN LUXURY » gravé (dépoli) à la base du flacon. */
export function omanEngraving(tone: 'frost' | 'gold') {
  return canvasTexture(`oman-engrave-${tone}`, 1024, 160, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `500 92px ${serif()}`;
    ctx.fillStyle = tone === 'gold' ? 'rgba(236, 214, 170, 0.92)' : 'rgba(255,255,255,0.62)';
    spaced(ctx, 'OMAN LUXURY', w / 2, h / 2 + 4, 10);
  });
}

/** Fenêtre arrondie en creux sur la face avant des 100 ml (reflet gravé). */
export function omanWindow() {
  return canvasTexture('oman-window', 512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const r = 70;
    const path = () => {
      ctx.beginPath();
      ctx.roundRect(24, 24, w - 48, h - 48, r);
    };
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    path();
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.roundRect(34, 34, w - 68, h - 68, r - 8);
    ctx.stroke();
  });
}

/** Étiquette blanche Matière Première. */
export function radicalRoseLabel() {
  return canvasTexture('radical-rose', 512, 440, (ctx, w, h) => {
    ctx.fillStyle = '#fbfaf6';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#141210';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${58}px ${sans()}`;
    spaced(ctx, 'RADICAL', w / 2, h * 0.36, 6);
    spaced(ctx, 'ROSE', w / 2, h * 0.52, 6);
    ctx.fillRect(w * 0.18, h * 0.72, w * 0.64, 1.5);
    ctx.font = `600 ${22}px ${sans()}`;
    spaced(ctx, 'MATIÈRE PREMIÈRE', w / 2, h * 0.8, 4);
  });
}

/** Étiquette crème Rosendo Mateu Nº 5. */
export function rosendoLabel() {
  return canvasTexture('rosendo-n5', 512, 560, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#f6ecd6');
    bg.addColorStop(1, '#ead9b6');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = goldGradient(ctx, 0, 0, w, h);
    ctx.lineWidth = 6;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.fillStyle = '#3b2b17';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 ${30}px ${sans()}`;
    spaced(ctx, 'ROSENDO MATEU', w / 2, h * 0.16, 5);
    ctx.font = `400 ${15}px ${sans()}`;
    spaced(ctx, 'OLFACTIVE EXPRESSIONS', w / 2, h * 0.23, 4);
    ctx.font = `500 ${170}px ${serif()}`;
    ctx.fillText('Nº 5', w / 2, h * 0.5);
    ctx.font = `500 ${20}px ${sans()}`;
    spaced(ctx, 'BARCELONA', w / 2, h * 0.76, 6);
    spaced(ctx, 'BARCELONA', w / 2, h * 0.83, 6);
  });
}

/**
 * Médaillon ovale Sospiro : or poli, monogramme, « SOSPIRO COLLECTION EAU DE
 * PARFUM » en arc supérieur et le nom du parfum en arc inférieur.
 * Dessiné sur un canvas carré : l'ovale est obtenu par l'échelle du mesh.
 */
export function sospiroMedallion(name: string, ink: string) {
  const draw = (gold: boolean) => (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const cx = w / 2;
    const cy = h / 2;
    const r = w / 2;
    if (gold) {
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, '#b8913c');
      g.addColorStop(0.3, '#f6e3a4');
      g.addColorStop(0.5, '#fff4cf');
      g.addColorStop(0.7, '#e9cf86');
      g.addColorStop(1, '#a98432');
      ctx.fillStyle = g;
    } else ctx.fillStyle = '#7a7a7a';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = gold ? 'rgba(120,88,30,0.6)' : '#ffffff';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.93, 0, Math.PI * 2);
    ctx.stroke();
    // monogramme
    ctx.fillStyle = gold ? 'rgba(140,104,40,0.55)' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `italic 500 ${Math.round(r * 0.62)}px ${serif()}`;
    ctx.fillText('S', cx, cy - r * 0.08);
    // arcs de texte
    const arc = (text: string, radius: number, size: number, top: boolean, color: string, weight = 600) => {
      ctx.save();
      ctx.font = `${weight} ${size}px ${serif()}`;
      ctx.fillStyle = color;
      const chars = [...text];
      const widths = chars.map((c) => ctx.measureText(c).width + size * 0.06);
      const total = widths.reduce((a, b) => a + b, 0);
      let a = (top ? -Math.PI / 2 : Math.PI / 2) + (top ? -1 : 1) * (total / radius) / 2;
      chars.forEach((c, i) => {
        const half = widths[i] / 2 / radius;
        a += (top ? 1 : -1) * half;
        ctx.save();
        ctx.translate(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
        ctx.rotate(a + (top ? Math.PI / 2 : -Math.PI / 2));
        ctx.fillText(c, 0, 0);
        ctx.restore();
        a += (top ? 1 : -1) * half;
      });
      ctx.restore();
    };
    arc('SOSPIRO COLLECTION EAU DE PARFUM', r * 0.78, Math.round(r * 0.1), true, gold ? 'rgba(120,88,30,0.75)' : '#ffffff', 500);
    arc(name.toUpperCase(), r * 0.66, Math.round(r * 0.19), false, gold ? ink : '#ffffff', 700);
  };
  return {
    map: canvasTexture(`sospiro-medal-${name}`, 1024, 1024, draw(true)),
    bump: canvasTexture(`sospiro-medal-bump-${name}`, 1024, 1024, draw(false), false),
  };
}

/** Bague du col Sospiro, gravée « SOSPIRO ». */
export function sospiroCollar() {
  return canvasTexture('sospiro-collar', 1024, 128, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#f3dd98');
    g.addColorStop(0.5, '#d4af37');
    g.addColorStop(1, '#b38d36');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(110,80,25,0.65)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 70px ${serif()}`;
    // gravé deux fois (avant / arrière)
    spaced(ctx, 'SOSPIRO', w * 0.25, h / 2 + 4, 8);
    spaced(ctx, 'SOSPIRO', w * 0.75, h / 2 + 4, 8);
  });
}

/** Plaque dorée Xerjoff avec le « X » serif gravé. */
export function naxosPlaque() {
  const draw = (gold: boolean) => (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    if (gold) {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#e8cf8a');
      g.addColorStop(0.45, '#fbecc0');
      g.addColorStop(1, '#c09a45');
      ctx.fillStyle = g;
    } else ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = gold ? 'rgba(130,95,35,0.55)' : '#ffffff';
    ctx.lineWidth = 10;
    ctx.strokeRect(26, 26, w - 52, h - 52);
    ctx.fillStyle = gold ? 'rgba(150,112,40,0.85)' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `300 ${Math.round(h * 0.62)}px ${serif()}`;
    ctx.fillText('X', w / 2, h / 2 + h * 0.03);
  };
  return {
    map: canvasTexture('naxos-plaque', 384, 512, draw(true)),
    bump: canvasTexture('naxos-plaque-bump', 384, 512, draw(false), false),
  };
}

/** Écusson « 1861 NAXOS » (fond transparent). */
export function naxosMark() {
  return canvasTexture('naxos-mark-2', 512, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // drapeau stylisé
    const cols = ['#2e7d4f', '#f4f1ea', '#c8323a'];
    cols.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.ellipse(w / 2, h * 0.42 + i * 10, w * 0.22 - i * 6, 7, 0, Math.PI * 0.05, Math.PI * 0.95);
      ctx.fill();
    });
    ctx.fillStyle = '#b08a35';
    ctx.font = `600 34px ${serif()}`;
    ctx.fillText('1861', w / 2, h * 0.22);
    ctx.font = `600 52px ${serif()}`;
    spaced(ctx, 'NAXOS', w / 2, h * 0.78, 10);
  });
}

/** Ombre de contact douce (dégradé radial). */
export function softShadow() {
  return canvasTexture(
    'soft-shadow',
    256,
    256,
    (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(40,26,10,0.62)');
      g.addColorStop(0.35, 'rgba(40,26,10,0.32)');
      g.addColorStop(0.7, 'rgba(40,26,10,0.08)');
      g.addColorStop(1, 'rgba(40,26,10,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    false,
  );
}

/** Flaque de lumière colorée projetée par le jus (caustique douce). */
export function lightPool() {
  return canvasTexture(
    'light-pool',
    256,
    256,
    (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,255,255,0.9)');
      g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // filaments de caustique
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 14; i++) {
        ctx.strokeStyle = `rgba(255,255,255,${0.08 + Math.random() * 0.12})`;
        ctx.lineWidth = 1 + Math.random() * 2.5;
        ctx.beginPath();
        const y = h * (0.3 + Math.random() * 0.4);
        ctx.moveTo(w * 0.25, y);
        ctx.bezierCurveTo(w * 0.4, y - 20 + Math.random() * 40, w * 0.6, y - 20 + Math.random() * 40, w * 0.75, y + Math.random() * 10);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'destination-in';
      const m = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      m.addColorStop(0, 'rgba(0,0,0,1)');
      m.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = m;
      ctx.fillRect(0, 0, w, h);
    },
    false,
  );
}

/** Rai de lumière (dégradé vertical doux) pour les faux volumes lumineux. */
export function lightShaft() {
  return canvasTexture('light-shaft', 64, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,226,168,0)');
    g.addColorStop(0.25, 'rgba(255,226,168,0.55)');
    g.addColorStop(1, 'rgba(255,226,168,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const s = ctx.createLinearGradient(0, 0, w, 0);
    s.addColorStop(0, 'rgba(0,0,0,1)');
    s.addColorStop(0.5, 'rgba(0,0,0,0)');
    s.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = s;
    ctx.fillRect(0, 0, w, h);
  });
}

export function clearTextureCache() {
  cache.forEach((t) => t.dispose());
  cache.clear();
}
