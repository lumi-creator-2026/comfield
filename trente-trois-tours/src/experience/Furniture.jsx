import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { mats } from './materials'
import { glow } from './textures'
import { pad } from '../data/tables'

export const FONT_SERIF = '/fonts/cormorant-italic.woff'
export const FONT_SANS = '/fonts/manrope-600.woff'
export const FONT_BLACK = '/fonts/archivo-black.woff'

// Chaise bistrot en bois courbé
export function Chair({ position, rotation = 0, folding = false }) {
  const m = mats()
  const wood = folding ? m.metal : m.chairWood
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh material={folding ? m.metal : m.leather} position={[0, 0.46, 0]} castShadow>
        <cylinderGeometry args={[0.21, 0.2, 0.05, 20]} />
      </mesh>
      {[[-0.15, -0.15], [0.15, -0.15], [-0.14, 0.15], [0.14, 0.15]].map(([x, z], i) => (
        <mesh key={i} material={wood} position={[x, 0.23, z]} rotation={[z * 0.25, 0, -x * 0.25]}>
          <cylinderGeometry args={[0.016, 0.014, 0.47, 6]} />
        </mesh>
      ))}
      {/* dossier courbé */}
      <mesh material={wood} position={[0, 0.78, -0.17]} rotation={[0.08, 0, 0]}>
        <torusGeometry args={[0.18, 0.018, 6, 18, Math.PI]} />
      </mesh>
      <mesh material={wood} position={[0, 0.66, -0.18]} rotation={[0.08, 0, 0]}>
        <boxGeometry args={[0.34, 0.06, 0.02]} />
      </mesh>
      {[-0.17, 0.17].map((x) => (
        <mesh key={x} material={wood} position={[x, 0.66, -0.18]} rotation={[0.08, 0, 0]}>
          <cylinderGeometry args={[0.017, 0.017, 0.42, 6]} />
        </mesh>
      ))}
    </group>
  )
}

export function Stool({ position, height = 0.78 }) {
  const m = mats()
  return (
    <group position={position}>
      <mesh material={m.chairWood} position={[0, height, 0]}>
        <cylinderGeometry args={[0.19, 0.17, 0.05, 18]} />
      </mesh>
      {[0, 1, 2, 3].map((i) => {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4
        return (
          <mesh key={i} material={m.chairWood} position={[Math.cos(a) * 0.13, height / 2, Math.sin(a) * 0.13]} rotation={[Math.sin(a) * 0.09, 0, -Math.cos(a) * 0.09]}>
            <cylinderGeometry args={[0.016, 0.02, height, 6]} />
          </mesh>
        )
      })}
      <mesh material={m.chairWood} position={[0, height * 0.35, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.15, 0.012, 6, 20]} />
      </mesh>
    </group>
  )
}

// Suspension en dôme orange (comme dans la salle)
export function Pendant({ position, drop = 0.9, scale = 1 }) {
  const m = mats()
  return (
    <group position={position} scale={scale}>
      <mesh material={m.black} position={[0, drop / 2, 0]}>
        <cylinderGeometry args={[0.006, 0.006, drop, 4]} />
      </mesh>
      <mesh material={m.shadeOuter}>
        <sphereGeometry args={[0.26, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <mesh material={m.shadeInner}>
        <sphereGeometry args={[0.255, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <mesh material={m.bulb} position={[0, 0.06, 0]}>
        <sphereGeometry args={[0.05, 12, 8]} />
      </mesh>
    </group>
  )
}

// Petite lampe de table sans fil
export function TableLamp({ position, on = 1 }) {
  const m = mats()
  return (
    <group position={position}>
      <mesh material={m.black} position={[0, 0.003, 0]}>
        <cylinderGeometry args={[0.055, 0.06, 0.006, 16]} />
      </mesh>
      <mesh material={m.black} position={[0, 0.13, 0]}>
        <cylinderGeometry args={[0.009, 0.009, 0.26, 6]} />
      </mesh>
      <mesh material={m.black} position={[0, 0.28, 0]}>
        <cylinderGeometry args={[0.05, 0.075, 0.07, 18, 1, true]} />
      </mesh>
      {on > 0 && (
        <mesh material={m.bulb} position={[0, 0.25, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.07, 16]} />
        </mesh>
      )}
    </group>
  )
}

export function Plant({ position, scale = 1 }) {
  const m = mats()
  const leaves = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => {
        const a = i * 2.39
        const r = 0.08 + (i % 4) * 0.04
        return { p: [Math.cos(a) * r, 0.35 + (i % 5) * 0.09, Math.sin(a) * r], rz: Math.cos(a) * 0.9, rx: Math.sin(a) * 0.9 }
      }),
    []
  )
  return (
    <group position={position} scale={scale}>
      <mesh material={m.pot} position={[0, 0.16, 0]}>
        <cylinderGeometry args={[0.17, 0.13, 0.32, 16]} />
      </mesh>
      {leaves.map((l, i) => (
        <mesh key={i} material={m.plant} position={l.p} rotation={[l.rx, i, l.rz]} scale={[1, 1.8, 0.25]}>
          <sphereGeometry args={[0.07, 8, 6]} />
        </mesh>
      ))}
    </group>
  )
}

export function Bouquet({ position }) {
  const m = mats()
  const white = useMemo(() => new THREE.MeshStandardMaterial({ color: '#fff7ee', emissive: '#ffe4c8', emissiveIntensity: 0.15, roughness: 0.6 }), [])
  return (
    <group position={position}>
      <mesh material={m.black} position={[0, 0.1, 0]}>
        <cylinderGeometry args={[0.06, 0.05, 0.2, 12]} />
      </mesh>
      {Array.from({ length: 6 }, (_, i) => {
        const a = i * 1.1
        return (
          <group key={i} position={[Math.cos(a) * 0.08, 0.32 + (i % 3) * 0.05, Math.sin(a) * 0.08]} rotation={[Math.sin(a) * 0.6, 0, Math.cos(a) * 0.6]}>
            <mesh material={white}>
              <coneGeometry args={[0.055, 0.1, 6, 1, true]} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

function PlaceSetting({ position, rotation = 0 }) {
  const m = mats()
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh material={m.plate} position={[0, 0.006, 0]}>
        <cylinderGeometry args={[0.13, 0.11, 0.012, 28]} />
      </mesh>
      <mesh material={m.chrome} position={[0.17, 0.004, 0]}>
        <boxGeometry args={[0.018, 0.004, 0.19]} />
      </mesh>
      <mesh material={m.chrome} position={[-0.17, 0.004, 0]}>
        <boxGeometry args={[0.018, 0.004, 0.19]} />
      </mesh>
      {/* verre à vin */}
      <group position={[0.16, 0, -0.17]}>
        <mesh material={m.drinkGlass} position={[0, 0.16, 0]}>
          <sphereGeometry args={[0.042, 14, 10, 0, Math.PI * 2, Math.PI * 0.25, Math.PI * 0.75]} />
        </mesh>
        <mesh material={m.drinkGlass} position={[0, 0.06, 0]}>
          <cylinderGeometry args={[0.004, 0.004, 0.11, 6]} />
        </mesh>
        <mesh material={m.drinkGlass} position={[0, 0.003, 0]}>
          <cylinderGeometry args={[0.032, 0.032, 0.004, 14]} />
        </mesh>
      </group>
    </group>
  )
}

// ——— Table interactive ———
const _c = new THREE.Color()
export function DiningTable({ t, booked, hovered, selected, onOver, onOut, onClick }) {
  const m = mats()
  const pool = useRef()
  const ring = useRef()
  const glowTex = useMemo(() => glow('255,176,104'), [])
  const ringTex = useMemo(() => glow('255,214,170'), [])
  const topY = 0.75

  // Intensités visées selon l'état : disponible (lumière douce), survolée, sélectionnée, réservée (éteinte)
  useFrame((st, dt) => {
    const time = st.clock.elapsedTime
    const target = booked ? 0.12 : selected ? 0.8 : hovered ? 0.9 : 0.5 + Math.sin(time * 1.3 + t.id) * 0.05
    if (pool.current) {
      const mat = pool.current.material
      mat.opacity = THREE.MathUtils.damp(mat.opacity, target, 6, dt)
      mat.color.lerp(_c.set(selected ? '#ffd2a0' : '#ffb26a'), 0.1)
    }
    if (ring.current) {
      const mat = ring.current.material
      mat.opacity = THREE.MathUtils.damp(mat.opacity, hovered || selected ? (booked ? 0.12 : 0.4) : 0, 8, dt)
    }
  })

  const chairs = useMemo(() => {
    if (t.shape === 'rect') return [[-0.62, 0.33, Math.PI / 2], [-0.62, -0.33, Math.PI / 2]]
    if (t.shape === 'long') {
      const out = []
      for (let i = 0; i < 6; i++) {
        const z = -2.2 + i * 0.88
        out.push([-0.72, z, Math.PI / 2], [0.72, z, -Math.PI / 2])
      }
      return out
    }
    const n = t.max >= 4 ? 4 : 2
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + (n === 2 ? Math.PI / 2 : Math.PI / 4)
      const d = t.r + 0.32
      return [Math.cos(a) * d, Math.sin(a) * d, -a - Math.PI / 2]
    })
  }, [t])

  const settings = useMemo(() => {
    if (t.shape === 'rect') return [[-0.2, 0.32, Math.PI / 2], [-0.2, -0.32, Math.PI / 2], [0.22, 0.32, -Math.PI / 2], [0.22, -0.32, -Math.PI / 2]]
    if (t.shape === 'long') return Array.from({ length: 6 }, (_, i) => [i % 2 ? 0.28 : -0.28, -2.2 + i * 0.88, i % 2 ? -Math.PI / 2 : Math.PI / 2])
    return chairs.map(([x, z, r]) => [x * 0.52, z * 0.52, r])
  }, [t, chairs])

  const footprint = t.shape === 'rect' ? [t.w, t.d] : t.shape === 'long' ? [t.w, t.d] : [t.r * 2, t.r * 2]
  const hit = t.shape === 'rect' ? [1.7, 1.6, 1.5] : t.shape === 'long' ? [2.2, 1.6, 5.8] : [t.r * 2 + 0.9, 1.6, t.r * 2 + 0.9]
  const hitX = t.shape === 'rect' ? -0.25 : 0

  return (
    <group position={[t.x, 0, t.z]}>
      {/* plateau */}
      {t.shape === 'round' ? (
        <>
          <mesh material={t.zone === 'veranda' ? m.gingham : m.tableTop} position={[0, topY - 0.02, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[t.r, t.r, 0.04, 40]} />
          </mesh>
          <mesh material={m.black} position={[0, topY / 2, 0]}>
            <cylinderGeometry args={[0.035, 0.035, topY, 10]} />
          </mesh>
          <mesh material={m.black} position={[0, 0.015, 0]}>
            <cylinderGeometry args={[0.26, 0.28, 0.03, 20]} />
          </mesh>
        </>
      ) : (
        <>
          <mesh material={t.zone === 'veranda' ? m.gingham : m.tableTop} position={[0, topY - 0.02, 0]} castShadow receiveShadow>
            <boxGeometry args={[t.w, 0.04, t.d]} />
          </mesh>
          <mesh material={m.darkWood} position={[0, topY - 0.06, 0]}>
            <boxGeometry args={[t.w - 0.04, 0.06, t.d - 0.04]} />
          </mesh>
          {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz], i) => (
            <mesh key={i} material={m.darkWood} position={[sx * (t.w / 2 - 0.06), (topY - 0.06) / 2, sz * (t.d / 2 - 0.06)]}>
              <boxGeometry args={[0.045, topY - 0.06, 0.045]} />
            </mesh>
          ))}
        </>
      )}

      {chairs.map(([x, z, r], i) => (
        <Chair key={i} position={[x, 0, z]} rotation={r} folding={t.zone === 'veranda'} />
      ))}

      <group position={[0, topY, 0]}>
        {settings.map(([x, z, r], i) => (
          <PlaceSetting key={i} position={[x, 0, z]} rotation={r} />
        ))}
        <TableLamp position={t.shape === 'rect' ? [0.22, 0, 0] : [0, 0, 0]} on={booked ? 0 : 1} />

        {/* halo lumineux sur le plateau */}
        <mesh ref={pool} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014, 0]}>
          <planeGeometry args={[footprint[0] * 1.5, footprint[1] * 1.25]} />
          <meshBasicMaterial map={glowTex} transparent opacity={0.5} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>

        {/* numéro de table gravé sur une plaque laiton */}
        <group position={t.shape === 'rect' ? [-t.w / 2 + 0.07, 0.012, 0] : t.shape === 'long' ? [t.w / 2 - 0.08, 0.012, 2.4] : [0, 0.012, t.r - 0.1]} rotation={[-Math.PI / 2, 0, t.shape === 'rect' ? -Math.PI / 2 : t.shape === 'long' ? Math.PI / 2 : 0]}>
          <mesh material={m.brass}>
            <planeGeometry args={[0.13, 0.07]} />
          </mesh>
          <Text font={FONT_SERIF} fontSize={0.05} position={[0, 0, 0.002]} color="#1a0f06" anchorX="center" anchorY="middle">
            {pad(t.id)}
          </Text>
        </group>

        {booked && (
          <group position={t.shape === 'rect' ? [0.05, 0, -0.1] : [0.1, 0, 0.1]} rotation={[0, t.shape === 'rect' ? -Math.PI / 2 : 0.3, 0]}>
            <mesh material={m.paper} position={[0, 0.045, 0.012]} rotation={[-0.3, 0, 0]}>
              <planeGeometry args={[0.16, 0.1]} />
            </mesh>
            <mesh material={m.paper} position={[0, 0.045, -0.012]} rotation={[0.3, Math.PI, 0]}>
              <planeGeometry args={[0.16, 0.1]} />
            </mesh>
            <Text font={FONT_SERIF} fontSize={0.032} color="#2a1a10" position={[0, 0.047, 0.028]} rotation={[-0.3, 0, 0]} anchorX="center" anchorY="middle">
              Réservé
            </Text>
          </group>
        )}
      </group>

      {/* anneau de lumière au sol au survol */}
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[t.shape === 'rect' ? -0.3 : 0, 0.012, 0]}>
        <planeGeometry args={[hit[0] * 1.3, hit[2] * 1.2]} />
        <meshBasicMaterial map={ringTex} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>

      {/* zone cliquable invisible */}
      <mesh
        position={[hitX, 0.8, 0]}
        onPointerOver={(e) => (e.stopPropagation(), onOver?.(t.id))}
        onPointerOut={() => onOut?.(t.id)}
        onClick={(e) => {
          if (e.delta > 8) return
          e.stopPropagation()
          onClick?.(t.id)
        }}
      >
        <boxGeometry args={hit} />
        <meshBasicMaterial visible={false} />
      </mesh>
    </group>
  )
}
