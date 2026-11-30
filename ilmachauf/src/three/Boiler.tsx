import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { makeAnthracite, makeCasing, makeCopper, makeEmissive, makeSmokedGlass, makeSteel, COLORS } from './materials'
import { stage } from '../lib/stage'
import { Manifold } from './Manifold'
import type { Dict } from '../i18n/dict'

export const BOILER = { w: 1.3, h: 2.1, d: 0.9 }
type PartKey = keyof Dict['anatomy']['parts']

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)

/** Composant interne qui se déplace vers `offset` quand la vue éclatée progresse. */
function Part({
  base,
  offset,
  window: [a, b] = [0.12, 0.7],
  label,
  labelSide = 'right',
  parts,
  children,
}: {
  base: [number, number, number]
  offset: [number, number, number]
  window?: [number, number]
  label?: PartKey
  labelSide?: 'left' | 'right'
  parts?: Dict['anatomy']['parts']
  children: ReactNode
}) {
  const g = useRef<THREE.Group>(null)
  const tag = useRef<HTMLDivElement>(null)
  useFrame(() => {
    const e = ease(THREE.MathUtils.clamp((stage.explode - a) / (b - a), 0, 1))
    if (g.current) {
      g.current.position.set(base[0] + offset[0] * e, base[1] + offset[1] * e, base[2] + offset[2] * e)
      g.current.visible = stage.explode > 0.02
    }
    if (tag.current) {
      const o = THREE.MathUtils.clamp((stage.explode - b + 0.05) / 0.15, 0, 1) * (1 - THREE.MathUtils.clamp((stage.explode - 0.93) / 0.07, 0, 1))
      tag.current.style.opacity = String(o)
      tag.current.style.transform = `translate3d(${labelSide === 'right' ? 0 : -100}%, -50%, 0) translateX(${(1 - o) * (labelSide === 'right' ? 12 : -12)}px)`
    }
  })
  return (
    <group ref={g} position={base}>
      {children}
      {label && parts && (
        <Html center={false} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <div ref={tag} className={`part-tag part-tag--${labelSide}`} style={{ opacity: 0 }}>
            <span className="part-tag__rule" />
            <span className="part-tag__body">
              <strong>{parts[label][0]}</strong>
              <em>{parts[label][1]}</em>
            </span>
          </div>
        </Html>
      )}
    </group>
  )
}

function useMats() {
  return useMemo(
    () => ({
      casing: makeCasing(),
      front: makeCasing(),
      copper: makeCopper(),
      steel: makeSteel(),
      anth: makeAnthracite(),
      glass: makeSmokedGlass(),
      glow: makeEmissive(COLORS.amber, 4),
      glowSoft: makeEmissive(COLORS.amber, 1.4),
      led: makeEmissive(COLORS.water, 2.5),
      edges: new THREE.LineBasicMaterial({ color: COLORS.copper, transparent: true, opacity: 0, depthWrite: false }),
    }),
    [],
  )
}

export function Boiler({ parts, showLabels = true }: { parts?: Dict['anatomy']['parts']; showLabels?: boolean }) {
  const m = useMats()
  const front = useRef<THREE.Group>(null)
  const shell = useRef<THREE.Group>(null)
  const burnerGlow = useRef<THREE.PointLight>(null)
  const { w, h, d } = BOILER

  const edgeGeo = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), [w, h, d])
  const coil = useMemo(() => {
    const pts: THREE.Vector3[] = []
    const turns = 6.5
    for (let i = 0; i <= 400; i++) {
      const t = i / 400
      const ang = t * turns * Math.PI * 2
      pts.push(new THREE.Vector3(Math.cos(ang) * 0.3, -0.34 + t * 0.68, Math.sin(ang) * 0.3))
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 600, 0.032, 10, false)
  }, [])

  useFrame((s) => {
    const hi = stage.heroIn
    const e = ease(THREE.MathUtils.clamp(stage.explode / 0.4, 0, 1))
    // Capot : apparaît pendant l'intro, puis s'ouvre et s'efface dans la vue éclatée.
    const shellFade = ease(THREE.MathUtils.clamp((stage.explode - 0.05) / 0.35, 0, 1))
    m.front.opacity = hi * (1 - ease(THREE.MathUtils.clamp(stage.explode / 0.28, 0, 1)))
    m.casing.opacity = hi * (1 - shellFade)
    // Le capot laisse place à un tracé filaire cuivre : lecture « plan technique ».
    m.edges.opacity = shellFade * 0.45 * (1 - THREE.MathUtils.clamp((stage.explode - 0.9) / 0.1, 0, 1))
    m.front.depthWrite = m.front.opacity > 0.95
    m.casing.depthWrite = m.casing.opacity > 0.95
    if (front.current) {
      front.current.position.set(0, e * 0.2, d / 2 - 0.03 + e * 1.2)
      front.current.rotation.x = -e * 0.35
      front.current.visible = m.front.opacity > 0.01
    }
    if (shell.current) shell.current.visible = m.casing.opacity > 0.01
    const flick = 0.85 + Math.sin(s.clock.elapsedTime * 13) * 0.05 + Math.sin(s.clock.elapsedTime * 5.3) * 0.1
    m.glow.emissiveIntensity = 3.2 * flick
    if (burnerGlow.current) burnerGlow.current.intensity = stage.explode > 0.02 ? 2.2 * flick : 0
    m.glowSoft.emissiveIntensity = 0.6 + hi * 1.2
  })

  const P = showLabels ? parts : undefined

  return (
    <group>
      {/* Coque arrière */}
      <group ref={shell}>
        <RoundedBox args={[w, h, d - 0.06]} radius={0.07} smoothness={5} position={[0, 0, -0.03]} material={m.casing} castShadow receiveShadow />
      </group>
      <lineSegments geometry={edgeGeo} material={m.edges} />
      {/* Façade */}
      <group ref={front} position={[0, 0, d / 2 - 0.03]}>
        <RoundedBox args={[w - 0.004, h - 0.004, 0.06]} radius={0.028} smoothness={4} material={m.front} />
        {/* Bandeau de commande en verre fumé */}
        <RoundedBox args={[w * 0.58, 0.16, 0.012]} radius={0.006} smoothness={2} position={[0, -h / 2 + 0.24, 0.035]} material={m.glass} />
        <mesh position={[-0.12, -h / 2 + 0.24, 0.043]} material={m.glowSoft}>
          <planeGeometry args={[0.26, 0.006]} />
        </mesh>
        <mesh position={[0.2, -h / 2 + 0.24, 0.043]} material={m.led}>
          <circleGeometry args={[0.009, 20]} />
        </mesh>
        {/* Fine rainure horizontale */}
        <mesh position={[0, h / 2 - 0.3, 0.031]} material={m.anth}>
          <boxGeometry args={[w * 0.82, 0.004, 0.002]} />
        </mesh>
      </group>
      {/* Ventouse concentrique */}
      <group position={[0, h / 2, -0.05]}>
        <mesh material={m.casing} position={[0, 0.06, 0]}>
          <cylinderGeometry args={[0.17, 0.17, 0.12, 40]} />
        </mesh>
        <mesh material={m.casing} position={[0, 0.42, 0]}>
          <cylinderGeometry args={[0.125, 0.125, 0.62, 40]} />
        </mesh>
      </group>

      {/* Internes — visibles en vue éclatée */}
      <Part base={[0, 0.3, 0]} offset={[-1.25, 0.55, 0.3]} label="exchanger" labelSide="left" parts={P}>
        <mesh geometry={coil} material={m.steel} castShadow />
        <mesh material={m.anth}>
          <cylinderGeometry args={[0.36, 0.36, 0.04, 40]} />
        </mesh>
      </Part>
      <Part base={[0, 0.3, 0]} offset={[0.05, 0.1, 1.1]} window={[0.2, 0.72]} label="burner" labelSide="right" parts={P}>
        <mesh material={m.steel} rotation={[0, 0, 0]}>
          <cylinderGeometry args={[0.14, 0.14, 0.42, 36, 1, true]} />
        </mesh>
        <mesh material={m.glow} scale={0.985}>
          <cylinderGeometry args={[0.14, 0.14, 0.4, 36, 1, true]} />
        </mesh>
        <mesh material={m.anth} position={[0, 0.23, 0]}>
          <cylinderGeometry args={[0.2, 0.2, 0.05, 36]} />
        </mesh>
        <pointLight ref={burnerGlow} color={COLORS.amber} distance={2.4} decay={2} intensity={0} />
      </Part>
      <Part base={[0.1, 0.78, 0.05]} offset={[1.15, 0.65, 0.2]} window={[0.15, 0.68]} label="fan" labelSide="right" parts={P}>
        <mesh material={m.anth} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.17, 0.17, 0.14, 40]} />
        </mesh>
        <mesh material={m.copper} position={[0, 0, 0.075]}>
          <torusGeometry args={[0.1, 0.012, 12, 40]} />
        </mesh>
      </Part>
      <Part base={[0, 0, -0.3]} offset={[0, 0.15, -1.1]} window={[0.1, 0.62]} label="vessel" labelSide="left" parts={P}>
        <mesh material={m.anth} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 1]}>
          <cylinderGeometry args={[0.38, 0.38, 0.12, 48]} />
        </mesh>
        <mesh material={m.steel} position={[0, 0, 0.065]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 0.02, 20]} />
        </mesh>
      </Part>
      <Part base={[-0.3, -0.55, 0.05]} offset={[-1.2, -0.25, 0.55]} window={[0.25, 0.75]} label="pump" labelSide="left" parts={P}>
        <mesh material={m.anth} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.1, 0.1, 0.22, 32]} />
        </mesh>
        <RoundedBox args={[0.16, 0.16, 0.12]} radius={0.02} position={[0, 0, 0.12]} material={m.anth} />
        <mesh material={m.led} position={[0.04, 0.04, 0.181]}>
          <circleGeometry args={[0.01, 16]} />
        </mesh>
        <mesh material={m.copper} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.04, 0.04, 0.42, 20]} />
        </mesh>
      </Part>
      <Part base={[0.28, -0.6, 0.05]} offset={[1.2, -0.3, 0.45]} window={[0.3, 0.8]} label="fittings" labelSide="right" parts={P}>
        <mesh material={m.copper}>
          <boxGeometry args={[0.2, 0.14, 0.14]} />
        </mesh>
        {[-0.06, 0.06].map((x) => (
          <mesh key={x} material={m.copper} position={[x, -0.15, 0]}>
            <cylinderGeometry args={[0.03, 0.03, 0.2, 18]} />
          </mesh>
        ))}
        <mesh material={m.copper} position={[0, 0.12, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.09, 0.028, 12, 30, Math.PI]} />
        </mesh>
      </Part>
      <Part base={[0, -0.82, 0.25]} offset={[0, -0.55, 0.9]} window={[0.35, 0.85]} label="control" labelSide="right" parts={P}>
        <RoundedBox args={[0.7, 0.2, 0.12]} radius={0.02} material={m.anth} />
        <RoundedBox args={[0.42, 0.11, 0.01]} radius={0.005} position={[0, 0, 0.065]} material={m.glass} />
        <mesh position={[-0.05, 0, 0.072]} material={m.glowSoft}>
          <planeGeometry args={[0.22, 0.008]} />
        </mesh>
      </Part>

      {/* Raccords cuivre : le collecteur de l'intro */}
      <Manifold />
    </group>
  )
}
