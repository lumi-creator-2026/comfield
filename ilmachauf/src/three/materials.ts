import * as THREE from 'three'

export const COLORS = {
  black: '#0A0A0C',
  anthracite: '#2B2D31',
  copper: '#B87333',
  amber: '#FF8A3D',
  white: '#F5EFE6',
  water: '#3FBFA8',
  glacier: '#8FB8DE',
}

/** Texture « brossée » générée : stries fines horizontales → rugosité anisotrope crédible. */
let brushed: THREE.CanvasTexture | null = null
export function brushedTexture() {
  if (brushed) return brushed
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 64
  const g = c.getContext('2d')!
  g.fillStyle = '#7a7a7a'
  g.fillRect(0, 0, c.width, c.height)
  for (let i = 0; i < 900; i++) {
    const y = Math.random() * c.height
    const v = 90 + Math.random() * 90
    g.strokeStyle = `rgba(${v},${v},${v},${0.15 + Math.random() * 0.35})`
    g.lineWidth = Math.random() * 1.2
    g.beginPath()
    g.moveTo(0, y)
    g.lineTo(c.width, y + (Math.random() - 0.5) * 2)
    g.stroke()
  }
  brushed = new THREE.CanvasTexture(c)
  brushed.wrapS = brushed.wrapT = THREE.RepeatWrapping
  brushed.repeat.set(2, 6)
  brushed.colorSpace = THREE.NoColorSpace
  return brushed
}

export function makeCopper() {
  return new THREE.MeshPhysicalMaterial({
    color: COLORS.copper,
    metalness: 1,
    roughness: 0.38,
    roughnessMap: brushedTexture(),
    anisotropy: 0.7,
    clearcoat: 0.25,
    clearcoatRoughness: 0.3,
    envMapIntensity: 1.25,
  })
}

export function makeSteel() {
  return new THREE.MeshPhysicalMaterial({
    color: '#C9CCD1',
    metalness: 1,
    roughness: 0.28,
    roughnessMap: brushedTexture(),
    anisotropy: 0.5,
    envMapIntensity: 1.1,
  })
}

export function makeCasing() {
  return new THREE.MeshPhysicalMaterial({
    color: '#F3F0EB',
    metalness: 0,
    roughness: 0.32,
    clearcoat: 0.8,
    clearcoatRoughness: 0.18,
    sheen: 0.2,
    sheenColor: new THREE.Color('#ffffff'),
    transparent: true,
  })
}

export function makeAnthracite() {
  return new THREE.MeshPhysicalMaterial({ color: COLORS.anthracite, metalness: 0.35, roughness: 0.55, clearcoat: 0.2 })
}

export function makeSmokedGlass() {
  return new THREE.MeshPhysicalMaterial({
    color: '#0d0e10',
    metalness: 0.2,
    roughness: 0.06,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    reflectivity: 0.6,
  })
}

export function makeEmissive(color = COLORS.amber, intensity = 3) {
  return new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: intensity, toneMapped: false })
}
