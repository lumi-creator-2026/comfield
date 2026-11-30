/**
 * Studio de rendu (dev uniquement, ?render=<shot>).
 * Produit les visuels 3D qui remplacent une photo manquante — jamais d'image de banque.
 * `npm run renders` capture chaque plan avec Playwright puis les convertit en WebP.
 */
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import Scene from '../Scene'
import { Boiler } from '../Boiler'
import { Lighting } from '../Lighting'
import { stage } from '../../lib/stage'
import { COLORS, makeAnthracite, makeCasing, makeCopper, makeEmissive, makeSmokedGlass, makeSteel } from '../materials'

declare global {
  interface Window {
    __renderReady?: boolean
  }
}

/* ---------- Textures procédurales ---------- */

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat: [number, number] = [1, 1]) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(...repeat)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

const rnd = (() => {
  let s = 7
  return () => ((s = (s * 16807) % 2147483647) / 2147483647)
})()

function brickTex(paint = '#b9b2a7') {
  return canvasTex(1024, 1024, (g) => {
    g.fillStyle = '#6f6a63'
    g.fillRect(0, 0, 1024, 1024)
    const bh = 42
    const bw = 128
    for (let y = 0; y < 1024; y += bh) {
      const off = (y / bh) % 2 ? bw / 2 : 0
      for (let x = -bw; x < 1024 + bw; x += bw) {
        const v = 0.85 + rnd() * 0.2
        const c = new THREE.Color(paint).multiplyScalar(v)
        g.fillStyle = `#${c.getHexString()}`
        g.fillRect(x + off + 3, y + 3, bw - 6, bh - 6)
      }
    }
    for (let i = 0; i < 2200; i++) {
      g.fillStyle = `rgba(40,35,30,${rnd() * 0.08})`
      g.fillRect(rnd() * 1024, rnd() * 1024, rnd() * 18, rnd() * 18)
    }
  }, [3, 2])
}

function concreteTex(tone = '#4a4744') {
  return canvasTex(1024, 1024, (g) => {
    g.fillStyle = tone
    g.fillRect(0, 0, 1024, 1024)
    for (let i = 0; i < 9000; i++) {
      const v = rnd()
      g.fillStyle = `rgba(${v > 0.5 ? 255 : 0},${v > 0.5 ? 250 : 0},${v > 0.5 ? 240 : 0},${rnd() * 0.05})`
      const r = rnd() * 6
      g.fillRect(rnd() * 1024, rnd() * 1024, r, r)
    }
    for (let i = 0; i < 6; i++) {
      g.fillStyle = 'rgba(20,16,12,0.08)'
      g.beginPath()
      g.ellipse(rnd() * 1024, rnd() * 1024, 80 + rnd() * 160, 40 + rnd() * 90, rnd() * 3, 0, Math.PI * 2)
      g.fill()
    }
  }, [3, 3])
}

function tileTex() {
  return canvasTex(512, 512, (g) => {
    g.fillStyle = '#3a2a24'
    g.fillRect(0, 0, 512, 512)
    for (let y = 0; y < 512; y += 32) {
      const off = (y / 32) % 2 ? 24 : 0
      for (let x = -48; x < 560; x += 48) {
        const c = new THREE.Color('#6b3b2c').multiplyScalar(0.7 + rnd() * 0.5)
        g.fillStyle = `#${c.getHexString()}`
        g.fillRect(x + off + 1, y + 1, 46, 29)
        g.fillStyle = 'rgba(0,0,0,0.35)'
        g.fillRect(x + off + 1, y + 26, 46, 4)
      }
    }
  }, [6, 6])
}

/* ---------- Objets ---------- */

function OilBoiler() {
  const m = useMemo(
    () => ({
      shell: new THREE.MeshPhysicalMaterial({ color: '#c2561c', roughness: 0.55, metalness: 0.15, clearcoat: 0.3 }),
      dark: new THREE.MeshStandardMaterial({ color: '#1e1c1a', roughness: 0.7, metalness: 0.4 }),
      steel: makeSteel(),
      rust: new THREE.MeshStandardMaterial({ color: '#5b3a22', roughness: 0.9, metalness: 0.3 }),
      grey: new THREE.MeshStandardMaterial({ color: '#7d7b76', roughness: 0.6, metalness: 0.5 }),
      copper: makeCopper(),
    }),
    [],
  )
  return (
    <group position={[0, 0, 0]}>
      <RoundedBox args={[1.05, 1.25, 1.0]} radius={0.04} position={[0, 0.72, 0]} material={m.shell} castShadow receiveShadow />
      <mesh position={[0, 1.36, 0]} material={m.dark}>
        <boxGeometry args={[1.07, 0.04, 1.02]} />
      </mesh>
      {/* Brûleur fioul en saillie */}
      <group position={[0, 0.62, 0.56]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={m.grey} castShadow>
          <cylinderGeometry args={[0.15, 0.17, 0.2, 32]} />
        </mesh>
        <RoundedBox args={[0.3, 0.34, 0.28]} radius={0.03} position={[0, 0.02, 0.22]} material={m.shell} castShadow />
        <mesh position={[0.2, -0.08, 0.22]} material={m.dark}>
          <boxGeometry args={[0.1, 0.14, 0.18]} />
        </mesh>
      </group>
      {/* Plaque et thermomètre */}
      <mesh position={[0, 1.12, 0.505]} material={m.dark}>
        <boxGeometry args={[0.7, 0.18, 0.01]} />
      </mesh>
      <mesh position={[0.25, 1.12, 0.512]} rotation={[Math.PI / 2, 0, 0]} material={m.steel}>
        <cylinderGeometry args={[0.06, 0.06, 0.01, 30]} />
      </mesh>
      {/* Socle */}
      <mesh position={[0, 0.05, 0]} material={m.rust} receiveShadow>
        <boxGeometry args={[1.0, 0.1, 0.95]} />
      </mesh>
      {/* Conduit de fumée vers la cheminée */}
      <mesh position={[0, 1.65, -0.25]} material={m.grey}>
        <cylinderGeometry args={[0.1, 0.1, 0.6, 24]} />
      </mesh>
      <mesh position={[0, 1.95, -0.6]} rotation={[Math.PI / 2, 0, 0]} material={m.grey}>
        <cylinderGeometry args={[0.1, 0.1, 0.7, 24]} />
      </mesh>
      {/* Conduites */}
      {[-0.3, 0.3].map((x) => (
        <mesh key={x} position={[x, 1.6, -0.35]} material={m.rust}>
          <cylinderGeometry args={[0.035, 0.035, 0.5, 16]} />
        </mesh>
      ))}
      <mesh position={[0.62, 0.3, 0.2]} rotation={[0, 0, Math.PI / 2]} material={m.copper}>
        <cylinderGeometry args={[0.008, 0.008, 0.3, 8]} />
      </mesh>
    </group>
  )
}

function WaterTank() {
  const casing = useMemo(makeCasing, [])
  const anth = useMemo(makeAnthracite, [])
  casing.opacity = 1
  casing.transparent = false
  return (
    <group>
      <mesh position={[0, 0.85, 0]} material={casing} castShadow receiveShadow>
        <cylinderGeometry args={[0.3, 0.3, 1.5, 48]} />
      </mesh>
      <mesh position={[0, 1.61, 0]} material={anth}>
        <cylinderGeometry args={[0.3, 0.3, 0.03, 48]} />
      </mesh>
      <mesh position={[0, 0.06, 0]} material={anth}>
        <cylinderGeometry args={[0.28, 0.3, 0.12, 48]} />
      </mesh>
    </group>
  )
}

function Analyzer() {
  const m = useMemo(
    () => ({ body: makeAnthracite(), glass: makeSmokedGlass(), amber: makeEmissive(COLORS.amber, 2.2), water: makeEmissive(COLORS.water, 2), hose: new THREE.MeshStandardMaterial({ color: '#16171a', roughness: 0.5 }) }),
    [],
  )
  const hose = useMemo(() => {
    const c = new THREE.CatmullRomCurve3([v(0, 0.22, 0), v(0.05, 0.55, 0.05), v(-0.15, 0.95, 0.15), v(-0.45, 1.2, 0.05), v(-0.65, 1.28, -0.2)])
    return new THREE.TubeGeometry(c, 80, 0.012, 10, false)
  }, [])
  return (
    <group>
      <RoundedBox args={[0.2, 0.42, 0.06]} radius={0.025} material={m.body} castShadow />
      <RoundedBox args={[0.16, 0.18, 0.01]} radius={0.008} position={[0, 0.08, 0.032]} material={m.glass} />
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[-0.035 + (i % 2) * 0.0, 0.14 - i * 0.035, 0.0385]} material={i === 3 ? m.water : m.amber}>
          <planeGeometry args={[0.05 + ((i * 37) % 5) * 0.012, 0.008]} />
        </mesh>
      ))}
      {[-0.05, 0, 0.05].map((x) => (
        <mesh key={x} position={[x, -0.1, 0.032]} rotation={[Math.PI / 2, 0, 0]} material={m.glass}>
          <cylinderGeometry args={[0.018, 0.018, 0.008, 20]} />
        </mesh>
      ))}
      <mesh geometry={hose} material={m.hose} />
    </group>
  )
}

function Van({ color = COLORS.anthracite }: { color?: string }) {
  const m = useMemo(
    () => ({
      body: new THREE.MeshPhysicalMaterial({ color, metalness: 0.5, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 }),
      glass: makeSmokedGlass(),
      tyre: new THREE.MeshStandardMaterial({ color: '#0c0c0d', roughness: 0.85 }),
      rim: makeSteel(),
      copper: makeCopper(),
      light: makeEmissive('#fff1e0', 3),
      tail: makeEmissive('#ff3b1f', 2),
      water: new THREE.MeshPhysicalMaterial({ color: COLORS.water, roughness: 0.4, metalness: 0.2 }),
    }),
    [color],
  )
  const wheels: [number, number][] = [
    [1.25, 0.86],
    [1.25, -0.86],
    [-1.35, 0.86],
    [-1.35, -0.86],
  ]
  return (
    <group>
      <RoundedBox args={[3.4, 1.6, 1.8]} radius={0.12} smoothness={4} position={[-0.35, 1.25, 0]} material={m.body} castShadow receiveShadow />
      <RoundedBox args={[1.2, 0.85, 1.76]} radius={0.12} smoothness={4} position={[1.75, 0.85, 0]} material={m.body} castShadow />
      <mesh position={[1.62, 1.55, 0]} rotation={[0, 0, -0.55]} material={m.body}>
        <boxGeometry args={[0.95, 0.08, 1.74]} />
      </mesh>
      <mesh position={[1.67, 1.52, 0]} rotation={[0, 0, -0.55]} material={m.glass}>
        <boxGeometry args={[0.85, 0.02, 1.6]} />
      </mesh>
      {[0.91, -0.91].map((z) => (
        <group key={z}>
          <mesh position={[1.2, 1.5, z]} material={m.glass}>
            <boxGeometry args={[0.6, 0.45, 0.02]} />
          </mesh>
          {/* bande cuivre + filet vert d'eau */}
          <mesh position={[-0.4, 1.0, z]} material={m.copper}>
            <boxGeometry args={[3.2, 0.06, 0.012]} />
          </mesh>
          <mesh position={[-0.4, 0.93, z]} material={m.water}>
            <boxGeometry args={[3.2, 0.015, 0.012]} />
          </mesh>
        </group>
      ))}
      {[0.55, -0.55].map((z) => (
        <mesh key={z} position={[2.36, 0.88, z]} material={m.light}>
          <boxGeometry args={[0.02, 0.1, 0.28]} />
        </mesh>
      ))}
      {[0.75, -0.75].map((z) => (
        <mesh key={z} position={[-2.06, 1.0, z]} material={m.tail}>
          <boxGeometry args={[0.02, 0.4, 0.1]} />
        </mesh>
      ))}
      {wheels.map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, 0.38, z]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh material={m.tyre} castShadow>
            <cylinderGeometry args={[0.38, 0.38, 0.26, 36]} />
          </mesh>
          <mesh material={m.rim} position={[0, z > 0 ? 0.131 : -0.131, 0]}>
            <cylinderGeometry args={[0.22, 0.22, 0.01, 30]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function Shelving({ seed = 1 }: { seed?: number }) {
  const m = useMemo(
    () => ({
      frame: new THREE.MeshStandardMaterial({ color: '#2f5f8a', roughness: 0.5, metalness: 0.6 }),
      beam: new THREE.MeshStandardMaterial({ color: COLORS.amber, roughness: 0.5, metalness: 0.4 }),
      deck: makeSteel(),
      card: new THREE.MeshStandardMaterial({ color: '#9c7a55', roughness: 0.9 }),
      white: new THREE.MeshStandardMaterial({ color: '#efebe4', roughness: 0.6 }),
      anth: makeAnthracite(),
    }),
    [],
  )
  const boxes = useMemo(() => {
    let s = seed * 9301
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    const out: { p: [number, number, number]; s: [number, number, number]; k: 'card' | 'white' | 'anth' }[] = []
    ;[0.12, 1.12, 2.12, 3.12].forEach((y) => {
      let x = -1.9
      while (x < 1.8) {
        const w = 0.35 + r() * 0.5
        const h = 0.3 + r() * 0.5
        const k = r() < 0.45 ? 'white' : r() < 0.8 ? 'card' : 'anth'
        if (r() > 0.12) out.push({ p: [x + w / 2, y + h / 2 + 0.03, 0], s: [w - 0.04, h, 0.55 + r() * 0.2], k })
        x += w
      }
    })
    return out
  }, [seed])
  return (
    <group>
      {[-2, 0, 2].map((x) => (
        <group key={x}>
          {[0.42, -0.42].map((z) => (
            <mesh key={z} position={[x, 2, z]} material={m.frame} castShadow>
              <boxGeometry args={[0.07, 4, 0.07]} />
            </mesh>
          ))}
        </group>
      ))}
      {[0.1, 1.1, 2.1, 3.1].map((y) => (
        <group key={y}>
          <mesh position={[0, y, 0]} material={m.deck} receiveShadow>
            <boxGeometry args={[4, 0.03, 0.85]} />
          </mesh>
          {[0.42, -0.42].map((z) => (
            <mesh key={z} position={[0, y - 0.05, z]} material={m.beam}>
              <boxGeometry args={[4, 0.1, 0.05]} />
            </mesh>
          ))}
        </group>
      ))}
      {boxes.map((b, i) => (
        <mesh key={i} position={b.p} material={m[b.k]} castShadow receiveShadow>
          <boxGeometry args={b.s} />
        </mesh>
      ))}
    </group>
  )
}

function HeatPump() {
  const m = useMemo(
    () => ({
      body: new THREE.MeshPhysicalMaterial({ color: '#e9e6e1', roughness: 0.35, clearcoat: 0.6 }),
      grill: makeAnthracite(),
      steel: makeSteel(),
      copper: makeCopper(),
    }),
    [],
  )
  return (
    <group>
      <RoundedBox args={[1.3, 1.0, 0.5]} radius={0.04} position={[0, 0.7, 0]} material={m.body} castShadow receiveShadow />
      <mesh position={[-0.18, 0.7, 0.252]} material={m.grill}>
        <circleGeometry args={[0.4, 48]} />
      </mesh>
      {[0.12, 0.22, 0.32, 0.4].map((r) => (
        <mesh key={r} position={[-0.18, 0.7, 0.262]} material={m.steel}>
          <torusGeometry args={[r, 0.006, 6, 60]} />
        </mesh>
      ))}
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[-0.18, 0.7, 0.257]} rotation={[0, 0, (i * Math.PI * 2) / 3 + 0.3]} material={m.steel}>
          <boxGeometry args={[0.36, 0.08, 0.004]} />
        </mesh>
      ))}
      {[0.1, 0.0, -0.1].map((y) => (
        <mesh key={y} position={[0.45, 0.75 + y, 0.252]} material={m.grill}>
          <boxGeometry args={[0.24, 0.01, 0.003]} />
        </mesh>
      ))}
      {[-0.5, 0.5].map((x) => (
        <mesh key={x} position={[x, 0.1, 0]} material={m.grill}>
          <boxGeometry args={[0.1, 0.2, 0.6]} />
        </mesh>
      ))}
      {[0.05, -0.05].map((z) => (
        <mesh key={z} position={[0.75, 0.45, z]} material={m.copper}>
          <cylinderGeometry args={[0.022, 0.022, 0.5, 14]} />
        </mesh>
      ))}
    </group>
  )
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/* ---------- Mise en scène ---------- */

function Cam({ pos, look, fov = 35 }: { pos: [number, number, number]; look: [number, number, number]; fov?: number }) {
  const { camera } = useThree()
  useEffect(() => {
    camera.position.set(...pos)
    ;(camera as THREE.PerspectiveCamera).fov = fov
    ;(camera as THREE.PerspectiveCamera).updateProjectionMatrix()
    camera.lookAt(...look)
  }, [camera, pos, look, fov])
  return null
}

function Ready() {
  const n = useRef(0)
  useFrame(() => {
    n.current++
    if (n.current === 40) window.__renderReady = true
  })
  return null
}

function Room({ wall, floor, warm }: { wall: THREE.Texture; floor: THREE.Texture; warm: boolean }) {
  return (
    <group>
      <mesh position={[0, 2, -0.62]} receiveShadow>
        <planeGeometry args={[12, 6]} />
        <meshStandardMaterial map={wall} roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[12, 12]} />
        <meshStandardMaterial map={floor} roughness={0.85} />
      </mesh>
      <mesh position={[-3.2, 2, 2]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[8, 6]} />
        <meshStandardMaterial map={wall} roughness={0.95} />
      </mesh>
      <mesh position={[0, 3.6, 2]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[12, 8]} />
        <meshStandardMaterial color={warm ? '#2a2420' : '#1d1f22'} roughness={1} />
      </mesh>
    </group>
  )
}

function Shot({ shot }: { shot: string }) {
  const tex = useMemo(() => ({ brick: brickTex(), brickOld: brickTex('#77736d'), concrete: concreteTex(), concreteOld: concreteTex('#3b3936'), tiles: tileTex(), floorShop: concreteTex('#2a2a2c') }), [])
  stage.intro = 1
  stage.heroIn = 1
  stage.explode = 0

  const cold = (
    <>
      <ambientLight intensity={0.2} color={COLORS.glacier} />
      <pointLight position={[0.8, 3.2, 1.4]} intensity={9} distance={9} color="#cfe2ff" castShadow />
      <directionalLight position={[-3, 3, 4]} intensity={0.5} color={COLORS.glacier} />
    </>
  )
  const warm = (
    <>
      <ambientLight intensity={0.25} color="#ffd9b8" />
      <spotLight position={[1.4, 3.4, 2.4]} angle={0.6} penumbra={0.8} intensity={60} distance={10} color="#ffcf9e" castShadow />
      <pointLight position={[-1.6, 1.6, 1.8]} intensity={3} distance={6} color={COLORS.amber} />
    </>
  )

  switch (shot) {
    case 'avant':
      return (
        <>
          <Cam pos={[1.1, 1.45, 4.2]} look={[0, 1.05, 0]} />
          <color attach="background" args={['#0b0d10']} />
          {cold}
          <Room wall={tex.brickOld} floor={tex.concreteOld} warm={false} />
          <group position={[0, 0, 0]}>
            <OilBoiler />
          </group>
          <Lighting envOnly />
        </>
      )
    case 'apres':
      return (
        <>
          <Cam pos={[1.1, 1.45, 4.2]} look={[0, 1.05, 0]} />
          <color attach="background" args={['#120d0a']} />
          {warm}
          <Room wall={tex.brick} floor={tex.concrete} warm />
          <group position={[0, 1.62, -0.15]} scale={0.62}>
            <Boiler />
          </group>
          <group position={[1.05, 0, -0.2]}>
            <WaterTank />
          </group>
          <Lighting envOnly />
        </>
      )
    case 'analyse-combustion':
      return (
        <>
          <Cam pos={[1.0, 0.4, 3.5]} look={[0.1, 0.2, 0]} fov={34} />
          <color attach="background" args={['#0d0b0a']} />
          {warm}
          <mesh position={[0, 0, -0.5]} receiveShadow>
            <planeGeometry args={[10, 8]} />
            <meshStandardMaterial map={tex.brick} roughness={0.95} />
          </mesh>
          <group position={[-0.25, 0.2, 0]} scale={0.75}>
            <Boiler />
          </group>
          <group position={[0.55, -0.15, 0.55]} rotation={[0, -0.35, 0.08]}>
            <Analyzer />
          </group>
          <Lighting envOnly />
        </>
      )
    case 'equipe':
    case 'coulisses-camionnette':
      return (
        <>
          <Cam pos={shot === 'equipe' ? [0.5, 1.5, 9.2] : [5.2, 1.3, 5.2]} look={shot === 'equipe' ? [0, 1.0, 0] : [0.2, 1.0, 0]} fov={shot === 'equipe' ? 38 : 34} />
          <color attach="background" args={['#0c0c0e']} />
          <hemisphereLight args={['#ffe6cc', '#202024', 0.9]} />
          <spotLight position={[3, 6, 7]} angle={0.8} penumbra={0.9} intensity={260} distance={26} color="#ffd6ad" castShadow />
          <pointLight position={[0, 3, 6]} intensity={30} distance={16} color="#fff0e0" />
          <pointLight position={[-4, 2, 3]} intensity={6} distance={12} color={COLORS.glacier} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[40, 40]} />
            <meshStandardMaterial map={tex.floorShop} roughness={0.55} metalness={0.2} />
          </mesh>
          {shot === 'equipe' ? (
            [-4.2, 0, 4.2].map((x) => (
              <group key={x} position={[x, 0, -0.6 - Math.abs(x) * 0.15]} rotation={[0, -0.55, 0]} scale={0.8}>
                <Van />
              </group>
            ))
          ) : (
            <group rotation={[0, 0.35, 0]}>
              <Van />
            </group>
          )}
          <Lighting envOnly />
        </>
      )
    case 'entrepot-techniciens':
    case 'coulisses-entrepot':
      return (
        <>
          <Cam pos={shot === 'coulisses-entrepot' ? [0, 2.0, 6.5] : [3.2, 1.7, 5]} look={shot === 'coulisses-entrepot' ? [0, 1.8, -2] : [0, 1.5, -1]} fov={44} />
          <color attach="background" args={['#0b0b0d']} />
          <ambientLight intensity={0.3} color="#fff1e2" />
          {[-2, 2].map((x) => (
            <pointLight key={x} position={[x, 4.4, 1]} intensity={14} distance={10} color="#ffe6cc" castShadow />
          ))}
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[40, 40]} />
            <meshStandardMaterial map={tex.floorShop} roughness={0.5} metalness={0.15} />
          </mesh>
          <group position={[0, 0, -1.2]}>
            <Shelving seed={2} />
          </group>
          <group position={[-3.4, 0, 1]} rotation={[0, Math.PI / 2, 0]}>
            <Shelving seed={5} />
          </group>
          <group position={[3.4, 0, 1]} rotation={[0, -Math.PI / 2, 0]}>
            <Shelving seed={9} />
          </group>
          <Lighting envOnly />
        </>
      )
    case 'coulisses-showroom':
      return (
        <>
          <Cam pos={[0, 1.6, 6.2]} look={[0, 1.6, 0]} fov={36} />
          <color attach="background" args={['#0a0a0c']} />
          <ambientLight intensity={0.15} />
          {[-1.8, 0, 1.8].map((x) => (
            <pointLight key={x} position={[x, 3.4, 1.2]} intensity={9} distance={4} decay={2} color="#ffe2c4" />
          ))}
          <mesh position={[0, 2, -0.6]} receiveShadow>
            <planeGeometry args={[14, 6]} />
            <meshStandardMaterial color={COLORS.anthracite} roughness={0.8} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[14, 10]} />
            <meshStandardMaterial color="#141416" roughness={0.3} metalness={0.4} />
          </mesh>
          {[-1.8, 0, 1.8].map((x) => (
            <group key={x} position={[x, 1.9, -0.15]} scale={0.55}>
              <Boiler />
            </group>
          ))}
          <Lighting envOnly />
        </>
      )
    case 'coulisses-pompe-toit':
      return (
        <>
          <Cam pos={[2.6, 2.2, 4.2]} look={[0, 0.9, 0]} fov={38} />
          <color attach="background" args={['#2a2f3a']} />
          <fog attach="fog" args={['#3b3434', 8, 22]} />
          <hemisphereLight args={['#ffcf9e', '#1a1c22', 0.7]} />
          <directionalLight position={[-6, 3, -4]} intensity={2.2} color="#ffb070" castShadow />
          <directionalLight position={[4, 6, 6]} intensity={0.6} color={COLORS.glacier} />
          {/* toit plat goudronné + versants en tuiles autour */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[8, 8]} />
            <meshStandardMaterial color="#232326" roughness={0.95} />
          </mesh>
          <mesh position={[0, 0.25, -4]} receiveShadow>
            <boxGeometry args={[8, 0.5, 0.25]} />
            <meshStandardMaterial map={tex.brick} roughness={0.95} />
          </mesh>
          {[-6, 6].map((x) => (
            <mesh key={x} position={[x, 1.2, -1]} rotation={[0, 0, x < 0 ? -0.75 : 0.75]} receiveShadow>
              <boxGeometry args={[4.5, 0.1, 9]} />
              <meshStandardMaterial map={tex.tiles} roughness={0.8} />
            </mesh>
          ))}
          <mesh position={[-2.4, 1.2, -3.2]} castShadow>
            <boxGeometry args={[0.6, 2.4, 0.5]} />
            <meshStandardMaterial map={tex.brickOld} roughness={0.95} />
          </mesh>
          <group position={[0, 0, 0]} rotation={[0, -0.2, 0]}>
            <HeatPump />
          </group>
          <Lighting envOnly />
        </>
      )
    default:
      return null
  }
}

function Frame({ children }: { children: ReactNode }) {
  return (
    <Canvas
      shadows
      dpr={1}
      gl={{ preserveDrawingBuffer: true, antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.0 }}
      camera={{ fov: 35, near: 0.05, far: 60 }}
      style={{ position: 'fixed', inset: 0 }}
    >
      {children}
      <Ready />
    </Canvas>
  )
}

export default function RenderStudio({ shot }: { shot: string }) {
  if (shot === 'hero-boiler' || shot === 'anatomy') {
    stage.intro = 1
    stage.heroIn = 1
    stage.explode = shot === 'anatomy' ? 0.82 : 0
    stage.pointer.x = 0
    stage.pointer.y = 0
    setTimeout(() => (window.__renderReady = true), 2500)
    return (
      <div style={{ position: 'fixed', inset: 0, background: COLORS.black }}>
        <Scene tier="high" reduced preserve parts={undefined} />
      </div>
    )
  }
  return (
    <Frame>
      <Shot shot={shot} />
    </Frame>
  )
}
