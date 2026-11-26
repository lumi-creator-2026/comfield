import * as THREE from 'three'

// Textures procédurales (canvas) : aucun fichier lourd à télécharger,
// et des matériaux PBR (couleur + rugosité) générés une seule fois puis mis en cache.

const cache = new Map()
let anisotropy = 8
export const setAnisotropy = (a) => (anisotropy = a)

function make(key, w, h, draw, { repeat = [1, 1], color = true } = {}) {
  const k = key + repeat.join('x')
  if (cache.has(k)) return cache.get(k)
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  draw(g, w, h)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(...repeat)
  t.anisotropy = anisotropy
  if (color) t.colorSpace = THREE.SRGBColorSpace
  cache.set(k, t)
  return t
}

// Bruit déterministe
function rng(seed = 1) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
}

function speckle(g, w, h, n, colors, size = [0.5, 2], seed = 3) {
  const r = rng(seed)
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[(r() * colors.length) | 0]
    const s = size[0] + r() * (size[1] - size[0])
    g.globalAlpha = 0.05 + r() * 0.2
    g.fillRect(r() * w, r() * h, s, s)
  }
  g.globalAlpha = 1
}

function stains(g, w, h, n, color, seed = 9, maxR = 80) {
  const r = rng(seed)
  for (let i = 0; i < n; i++) {
    const x = r() * w
    const y = r() * h
    const rad = 10 + r() * maxR
    const gr = g.createRadialGradient(x, y, 0, x, y, rad)
    gr.addColorStop(0, color)
    gr.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = gr
    g.globalAlpha = 0.15 + r() * 0.25
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }
  g.globalAlpha = 1
}

// ——— Parquet bois sombre ———
export function woodFloor(repeat = [3, 8], rough = false) {
  return make('wood' + rough, 1024, 1024, (g, w, h) => {
    const r = rng(7)
    const plankW = w / 6
    for (let i = 0; i < 6; i++) {
      let y = -r() * 400
      while (y < h) {
        const len = 260 + r() * 340
        const base = rough ? 120 + r() * 70 : 0
        if (rough) g.fillStyle = `rgb(${base},${base},${base})`
        else {
          const l = 14 + r() * 10
          g.fillStyle = `hsl(${18 + r() * 8}, ${45 + r() * 15}%, ${l}%)`
        }
        g.fillRect(i * plankW, y, plankW, len)
        // veinage
        for (let k = 0; k < 26; k++) {
          g.strokeStyle = rough ? 'rgba(255,255,255,0.15)' : `rgba(${r() > 0.5 ? '0,0,0' : '255,190,140'},${0.05 + r() * 0.08})`
          g.lineWidth = 0.6 + r() * 1.6
          g.beginPath()
          const x0 = i * plankW + r() * plankW
          g.moveTo(x0, y)
          g.bezierCurveTo(x0 + (r() - 0.5) * 14, y + len / 3, x0 + (r() - 0.5) * 14, y + (2 * len) / 3, x0 + (r() - 0.5) * 6, y + len)
          g.stroke()
        }
        g.fillStyle = rough ? '#fff' : 'rgba(0,0,0,0.55)'
        g.fillRect(i * plankW, y + len - 2, plankW, 2)
        y += len
      }
      g.fillStyle = rough ? '#fff' : 'rgba(0,0,0,0.6)'
      g.fillRect(i * plankW, 0, 2, h)
    }
    if (!rough) stains(g, w, h, 14, 'rgba(0,0,0,0.6)', 4, 160)
  }, { repeat, color: !rough })
}

// ——— Pavés du trottoir ———
export function paving(repeat = [10, 3]) {
  return make('paving', 1024, 512, (g, w, h) => {
    const r = rng(11)
    g.fillStyle = '#1b1f27'
    g.fillRect(0, 0, w, h)
    const pw = 64
    const ph = 32
    for (let y = 0; y < h; y += ph) {
      const off = (y / ph) % 2 ? pw / 2 : 0
      for (let x = -pw; x < w + pw; x += pw) {
        const l = 30 + r() * 14
        g.fillStyle = `hsl(220, ${6 + r() * 6}%, ${l}%)`
        g.fillRect(x + off + 2, y + 2, pw - 4, ph - 4)
      }
    }
    speckle(g, w, h, 6000, ['#000', '#9ab'], [1, 3])
    stains(g, w, h, 20, 'rgba(0,0,0,0.9)', 5, 90)
  }, { repeat })
}

export function asphalt(repeat = [8, 3]) {
  return make('asphalt', 512, 512, (g, w, h) => {
    g.fillStyle = '#0d0f14'
    g.fillRect(0, 0, w, h)
    speckle(g, w, h, 18000, ['#2a2f3a', '#000', '#454b58'], [1, 2.5], 21)
    stains(g, w, h, 18, 'rgba(0,0,0,0.9)', 22, 120)
  }, { repeat })
}

// Rugosité de la chaussée mouillée : flaques plus lisses
export function puddles(repeat = [2, 1]) {
  return make('puddles', 512, 512, (g, w, h) => {
    g.fillStyle = '#9a9a9a'
    g.fillRect(0, 0, w, h)
    const r = rng(31)
    for (let i = 0; i < 26; i++) {
      const x = r() * w
      const y = r() * h
      const rad = 30 + r() * 110
      const gr = g.createRadialGradient(x, y, 0, x, y, rad)
      gr.addColorStop(0, '#101010')
      gr.addColorStop(0.7, '#202020')
      gr.addColorStop(1, 'rgba(154,154,154,0)')
      g.fillStyle = gr
      g.beginPath()
      g.ellipse(x, y, rad * 1.6, rad * 0.6, 0, 0, Math.PI * 2)
      g.fill()
    }
    speckle(g, w, h, 8000, ['#fff', '#000'], [1, 2], 33)
  }, { repeat, color: false })
}

// ——— Murs ———
export function plaster(hue = 24, sat = 60, light = 26, key = 'orange', repeat = [3, 1]) {
  return make('plaster' + key, 1024, 512, (g, w, h) => {
    g.fillStyle = `hsl(${hue}, ${sat}%, ${light}%)`
    g.fillRect(0, 0, w, h)
    stains(g, w, h, 60, `hsla(${hue - 8}, ${sat}%, ${light - 14}%, 1)`, 41, 140)
    stains(g, w, h, 40, `hsla(${hue + 6}, ${sat}%, ${light + 12}%, 1)`, 42, 110)
    speckle(g, w, h, 9000, ['#000', '#fff'], [1, 2], 43)
  }, { repeat })
}

export function facadePlaster(repeat = [2, 1]) {
  return make('facade', 1024, 512, (g, w, h) => {
    g.fillStyle = '#8e939b'
    g.fillRect(0, 0, w, h)
    stains(g, w, h, 70, 'rgba(40,44,52,1)', 51, 120)
    stains(g, w, h, 30, 'rgba(200,205,212,1)', 52, 80)
    // coulures
    const r = rng(53)
    for (let i = 0; i < 40; i++) {
      g.fillStyle = 'rgba(20,24,30,0.18)'
      const x = r() * w
      g.fillRect(x, r() * h * 0.3, 1 + r() * 3, 40 + r() * 200)
    }
    speckle(g, w, h, 9000, ['#000', '#fff'], [1, 2], 54)
  }, { repeat })
}

export function ceiling(repeat = [3, 6]) {
  return make('ceiling', 512, 512, (g, w, h) => {
    g.fillStyle = '#1b1a18'
    g.fillRect(0, 0, w, h)
    speckle(g, w, h, 30000, ['#000', '#3a3630', '#55504a'], [1, 3], 61)
    g.strokeStyle = 'rgba(0,0,0,0.6)'
    g.lineWidth = 2
    for (let i = 0; i <= 4; i++) {
      g.beginPath()
      g.moveTo((i * w) / 4, 0)
      g.lineTo((i * w) / 4, h)
      g.moveTo(0, (i * h) / 4)
      g.lineTo(w, (i * h) / 4)
      g.stroke()
    }
  }, { repeat })
}

export function brick(repeat = [4, 2]) {
  return make('brick', 1024, 512, (g, w, h) => {
    const r = rng(71)
    g.fillStyle = '#2a2420'
    g.fillRect(0, 0, w, h)
    const bw = 96
    const bh = 32
    for (let y = 0; y < h; y += bh) {
      const off = (y / bh) % 2 ? bw / 2 : 0
      for (let x = -bw; x < w + bw; x += bw) {
        g.fillStyle = `hsl(${12 + r() * 14}, ${25 + r() * 25}%, ${18 + r() * 16}%)`
        g.fillRect(x + off + 3, y + 3, bw - 6, bh - 6)
      }
    }
    speckle(g, w, h, 8000, ['#000', '#c9b8a4'], [1, 3], 72)
    stains(g, w, h, 30, 'rgba(0,0,0,1)', 73, 100)
  }, { repeat })
}

// Toile de store bleu nuit
export function awningFabric() {
  return make('awning', 1024, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h)
    gr.addColorStop(0, '#1d2d4f')
    gr.addColorStop(1, '#0c1428')
    g.fillStyle = gr
    g.fillRect(0, 0, w, h)
    for (let x = 0; x < w; x += 128) {
      g.fillStyle = 'rgba(0,0,0,0.35)'
      g.fillRect(x, 0, 3, h)
      g.fillStyle = 'rgba(255,255,255,0.04)'
      g.fillRect(x + 3, 0, 2, h)
    }
    for (let y = 0; y < h; y += 2) {
      g.fillStyle = `rgba(255,255,255,${y % 4 ? 0.015 : 0.03})`
      g.fillRect(0, y, w, 1)
    }
  })
}

// Logo ovale sur le store (comme sur la façade)
export function logoOval() {
  return make('logo', 1024, 640, (g, w, h) => {
    g.clearRect(0, 0, w, h)
    const gr = g.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w / 2)
    gr.addColorStop(0, '#f4f8ff')
    gr.addColorStop(0.75, '#dfe9f7')
    gr.addColorStop(1, '#b9cbe6')
    g.fillStyle = gr
    g.beginPath()
    g.ellipse(w / 2, h / 2, w / 2 - 8, h / 2 - 8, 0, 0, Math.PI * 2)
    g.fill()
    // silhouettes d'arbres floues, en clin d'œil à la photo
    g.save()
    g.clip()
    g.filter = 'blur(10px)'
    g.fillStyle = 'rgba(80,120,150,0.35)'
    for (let i = 0; i < 9; i++) g.fillRect(140 + i * 85, h * 0.55, 30, h * 0.5)
    g.filter = 'none'
    g.restore()
    g.fillStyle = '#0e1626'
    g.textAlign = 'center'
    g.textBaseline = 'alphabetic'
    const lines = ['TRENTE', 'TROIS', 'TOURS']
    const offs = [-70, 0, 70]
    lines.forEach((l, i) => {
      g.font = '150px "Archivo Black"'
      g.save()
      g.translate(w / 2 + offs[i], 205 + i * 140)
      g.scale(1, 1.05)
      g.fillText(l, 0, 0)
      g.restore()
    })
    g.font = '600 20px Manrope'
    g.fillStyle = 'rgba(14,22,38,0.75)'
    g.fillText('BRASSERIE · RESTAURANT · BAR', w / 2 + 40, 530)
  })
}

// Halo radial (flaques de lumière, auras)
export function glow(color = '255,170,90') {
  return make('glow' + color, 256, 256, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
    gr.addColorStop(0, `rgba(${color},1)`)
    gr.addColorStop(0.35, `rgba(${color},0.45)`)
    gr.addColorStop(1, `rgba(${color},0)`)
    g.fillStyle = gr
    g.fillRect(0, 0, w, h)
  })
}

// Faisceau (cône volumétrique)
export function beam() {
  return make('beam', 128, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h)
    gr.addColorStop(0, 'rgba(255,255,255,0.9)')
    gr.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, w, h)
    const gx = g.createLinearGradient(0, 0, w, 0)
    gx.addColorStop(0, 'rgba(0,0,0,1)')
    gx.addColorStop(0.5, 'rgba(0,0,0,0)')
    gx.addColorStop(1, 'rgba(0,0,0,1)')
    g.globalCompositeOperation = 'destination-out'
    g.fillStyle = gx
    g.fillRect(0, 0, w, h)
  })
}

export function gingham(repeat = [6, 6]) {
  return make('gingham', 256, 256, (g, w, h) => {
    g.fillStyle = '#f2ece4'
    g.fillRect(0, 0, w, h)
    const s = w / 8
    g.fillStyle = 'rgba(200,30,30,0.55)'
    for (let i = 0; i < 8; i += 2) {
      g.fillRect(i * s, 0, s, h)
      g.fillRect(0, i * s, w, s)
    }
    g.fillStyle = 'rgba(160,10,15,0.45)'
    for (let i = 0; i < 8; i += 2) for (let j = 0; j < 8; j += 2) g.fillRect(i * s, j * s, s, s)
  }, { repeat })
}

// Dessins encadrés (style croquis à l'encre sur papier crème)
export function sketch(seed) {
  return make('sketch' + seed, 256, 320, (g, w, h) => {
    const r = rng(seed * 97 + 13)
    g.fillStyle = `hsl(${36 + r() * 10}, 40%, ${74 + r() * 8}%)`
    g.fillRect(0, 0, w, h)
    stains(g, w, h, 8, 'rgba(120,80,30,1)', seed, 60)
    g.strokeStyle = 'rgba(30,20,15,0.75)'
    g.lineCap = 'round'
    const kind = seed % 4
    g.lineWidth = 2
    if (kind === 0) {
      // vinyle
      for (let i = 0; i < 14; i++) {
        g.beginPath()
        g.arc(w / 2, h / 2, 20 + i * 6.5, 0, Math.PI * 2)
        g.stroke()
      }
      g.fillStyle = 'rgba(180,40,30,0.8)'
      g.beginPath()
      g.arc(w / 2, h / 2, 18, 0, Math.PI * 2)
      g.fill()
    } else if (kind === 1) {
      // bouteille et verre
      g.beginPath()
      g.moveTo(90, 270)
      g.lineTo(90, 140)
      g.quadraticCurveTo(90, 110, 110, 100)
      g.lineTo(110, 50)
      g.lineTo(126, 50)
      g.lineTo(126, 100)
      g.quadraticCurveTo(146, 110, 146, 140)
      g.lineTo(146, 270)
      g.closePath()
      g.stroke()
      g.beginPath()
      g.moveTo(165, 200)
      g.quadraticCurveTo(185, 250, 205, 200)
      g.moveTo(185, 238)
      g.lineTo(185, 270)
      g.moveTo(170, 270)
      g.lineTo(200, 270)
      g.stroke()
    } else if (kind === 2) {
      // visage griffonné
      g.beginPath()
      g.ellipse(w / 2, h / 2 - 10, 70, 90, 0, 0, Math.PI * 2)
      g.stroke()
      for (let i = 0; i < 40; i++) {
        g.beginPath()
        g.moveTo(60 + r() * 140, 60 + r() * 200)
        g.lineTo(60 + r() * 140, 60 + r() * 200)
        g.globalAlpha = 0.25
        g.stroke()
      }
      g.globalAlpha = 1
    } else {
      // gribouillis typographique
      g.font = 'italic 42px "Cormorant Garamond", serif'
      g.fillStyle = 'rgba(30,20,15,0.85)'
      g.textAlign = 'center'
      const words = ['33', 'tours', 'face A', 'minuit', 'jazz', 'live']
      g.fillText(words[(r() * words.length) | 0], w / 2, h / 2)
      g.font = '18px Manrope'
      g.fillText('— ' + (1960 + ((r() * 60) | 0)) + ' —', w / 2, h / 2 + 40)
    }
  })
}

// Étiquettes de bouteilles
export function bottleLabel(seed) {
  return make('label' + seed, 128, 128, (g, w, h) => {
    const r = rng(seed * 31 + 5)
    const hues = [0, 30, 45, 200, 140, 280]
    g.fillStyle = `hsl(${hues[seed % hues.length]}, ${30 + r() * 40}%, ${20 + r() * 60}%)`
    g.fillRect(0, 0, w, h)
    g.fillStyle = r() > 0.5 ? '#f1e6d0' : '#111'
    g.fillRect(10, 40, w - 20, 40)
    g.fillStyle = 'rgba(0,0,0,0.6)'
    g.fillRect(20, 52, w - 40, 6)
    g.fillRect(30, 64, w - 60, 4)
  })
}
