import * as THREE from 'three'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text, Sparkles } from '@react-three/drei'
import { mats } from './materials'
import * as T from './textures'
import { Pendant, Stool, Plant, FONT_SERIF, FONT_SANS } from './Furniture'
import { ROOM, VERANDA } from './world'
import { TABLES } from '../data/tables'

function Box({ args, position, material, rotation }) {
  return (
    <mesh position={position} material={material} rotation={rotation}>
      <boxGeometry args={args} />
    </mesh>
  )
}

// ——— Coque de la salle ———
function Shell() {
  const m = mats()
  const w = ROOM.x1 - ROOM.x0
  const d = ROOM.z1 - ROOM.z0
  const cz = (ROOM.z0 + ROOM.z1) / 2
  return (
    <group>
      <mesh material={m.floor} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, cz]} receiveShadow>
        <planeGeometry args={[w, d]} />
      </mesh>
      <mesh material={m.ceiling} rotation={[Math.PI / 2, 0, 0]} position={[0, ROOM.h, cz]}>
        <planeGeometry args={[w, d]} />
      </mesh>
      {/* mur droit orange (cadres) */}
      <mesh material={m.plaster} rotation={[0, -Math.PI / 2, 0]} position={[ROOM.x1, ROOM.h / 2, cz]}>
        <planeGeometry args={[d, ROOM.h]} />
      </mesh>
      {/* mur gauche derrière le bar */}
      <mesh material={m.wallpaper} rotation={[0, Math.PI / 2, 0]} position={[ROOM.x0, ROOM.h / 2, cz]}>
        <planeGeometry args={[d, ROOM.h]} />
      </mesh>
      {/* mur du fond avec passage vers la véranda */}
      <Box material={m.wallpaper} args={[ROOM.x1 - 1.0, ROOM.h, 0.2]} position={[(1.0 + ROOM.x1) / 2, ROOM.h / 2, ROOM.z0 - 0.1]} />
      <Box material={m.wallpaper} args={[-1.0 - ROOM.x0, ROOM.h, 0.2]} position={[(ROOM.x0 - 1.0) / 2, ROOM.h / 2, ROOM.z0 - 0.1]} />
      <Box material={m.wallpaper} args={[2.0, ROOM.h - 2.45, 0.2]} position={[0, (ROOM.h + 2.45) / 2, ROOM.z0 - 0.1]} />
      {/* encadrement du passage */}
      <Box material={m.black} args={[2.1, 0.08, 0.3]} position={[0, 2.45, ROOM.z0 - 0.1]} />
      <Box material={m.black} args={[0.06, 2.45, 0.3]} position={[-1.02, 1.225, ROOM.z0 - 0.1]} />
      <Box material={m.black} args={[0.06, 2.45, 0.3]} position={[1.02, 1.225, ROOM.z0 - 0.1]} />
      <Text font={FONT_SANS} fontSize={0.07} letterSpacing={0.4} color="#ffcf9e" position={[0, 2.62, ROOM.z0 + 0.01]} anchorX="center">
        LA VÉRANDA
      </Text>
      {/* façade vue de l'intérieur : mur au-dessus des vitrines */}
      <Box material={m.wallpaper} args={[w, ROOM.h - 3.05, 0.1]} position={[0, (ROOM.h + 3.05) / 2, -0.3]} />
      {/* plinthes */}
      <Box material={m.black} args={[0.02, 0.12, d]} position={[ROOM.x1 - 0.01, 0.06, cz]} />
      {/* faux plafond technique avec rail de spots */}
      <Box material={m.black} args={[0.08, 0.05, d - 1]} position={[0.4, ROOM.h - 0.03, cz]} />
      {Array.from({ length: 7 }, (_, i) => (
        <group key={i} position={[0.4, ROOM.h - 0.14, -1.5 - i * 2]} rotation={[0.5, 0, 0]}>
          <mesh material={m.black}>
            <cylinderGeometry args={[0.05, 0.05, 0.18, 12]} />
          </mesh>
          <mesh material={m.bulb} position={[0, -0.091, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.035, 12]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

// ——— Le bar (côté gauche, comme sur la photo) ———
function Bar({ quality }) {
  const m = mats()
  const z0 = -12
  const z1 = -4
  const len = z1 - z0
  const cz = (z0 + z1) / 2
  const fx = -2.75 // façade du comptoir
  const neonRef = useRef()

  // Bouteilles + verres instanciés
  const bottles = useRef()
  const glasses = useRef()
  const labels = useRef()
  const nB = quality === 'low' ? 60 : 120
  const nG = quality === 'low' ? 40 : 90
  const bottleColors = useMemo(() => ['#2b5a2a', '#6b3510', '#8c6a2a', '#1f3b5c', '#c9c2b0', '#4a0e12', '#a47a1f'].map((c) => new THREE.Color(c)), [])

  useLayoutEffect(() => {
    const o = new THREE.Object3D()
    const shelves = [1.32, 1.78, 2.22]
    let i = 0
    for (const y of shelves) {
      for (let k = 0; k < nB / shelves.length; k++) {
        const z = z0 + 0.3 + (k / (nB / shelves.length)) * (len - 0.6) + (Math.random() - 0.5) * 0.05
        const s = 0.85 + Math.random() * 0.35
        o.position.set(-4.62 + Math.random() * 0.08, y, z)
        o.scale.set(1, s, 1)
        o.rotation.set(0, Math.random() * 6, 0)
        o.updateMatrix()
        bottles.current.setMatrixAt(i, o.matrix)
        bottles.current.setColorAt(i, bottleColors[(Math.random() * bottleColors.length) | 0])
        labels.current.setMatrixAt(i, o.matrix)
        i++
      }
    }
    bottles.current.instanceMatrix.needsUpdate = true
    bottles.current.instanceColor.needsUpdate = true
    labels.current.instanceMatrix.needsUpdate = true
    for (let j = 0; j < nG; j++) {
      const row = j % 2
      o.position.set(-4.35 + row * 0.13, 0.98 + 0.0, z0 + 0.3 + (j / nG) * (len - 0.6))
      o.scale.set(1, 1, 1)
      o.rotation.set(0, 0, 0)
      o.updateMatrix()
      glasses.current.setMatrixAt(j, o.matrix)
    }
    glasses.current.instanceMatrix.needsUpdate = true
  }, [nB, nG, bottleColors, len])

  const bottleGeo = useMemo(() => {
    const pts = [
      [0, 0], [0.038, 0], [0.04, 0.01], [0.04, 0.2], [0.03, 0.24], [0.013, 0.27], [0.013, 0.33], [0.016, 0.335], [0, 0.335],
    ].map(([x, y]) => new THREE.Vector2(x, y))
    return new THREE.LatheGeometry(pts, 14)
  }, [])
  const glassGeo = useMemo(() => {
    const pts = [[0, 0], [0.03, 0], [0.034, 0.1], [0.032, 0.1], [0.028, 0.004], [0, 0.004]].map(([x, y]) => new THREE.Vector2(x, y))
    return new THREE.LatheGeometry(pts, 14)
  }, [])

  useFrame(({ clock }) => {
    // respiration lente du néon rouge
    const t = clock.elapsedTime
    m.neonRed.color.setRGB(5 + Math.sin(t * 0.8) * 0.4, 0.82, 1.45)
  })

  return (
    <group>
      {/* corps du comptoir, lattes verticales */}
      <Box material={m.darkWood} args={[0.7, 1.05, len]} position={[fx - 0.35, 0.525, cz]} />
      {Array.from({ length: Math.floor(len / 0.09) }, (_, i) => (
        <Box key={i} material={m.chairWood} args={[0.03, 0.95, 0.07]} position={[fx + 0.01, 0.5, z0 + 0.05 + i * 0.09]} />
      ))}
      {/* extrémité arrondie */}
      <mesh material={m.darkWood} position={[fx - 0.35, 0.525, z1]}>
        <cylinderGeometry args={[0.35, 0.35, 1.05, 24, 1, false, 0, Math.PI]} />
      </mesh>
      {/* plan de travail brillant */}
      <Box material={m.barTop} args={[0.95, 0.06, len + 0.2]} position={[fx - 0.3, 1.08, cz]} />
      <mesh material={m.barTop} position={[fx - 0.3, 1.08, z1 + 0.1]}>
        <cylinderGeometry args={[0.475, 0.475, 0.06, 28, 1, false, 0, Math.PI]} />
      </mesh>
      {/* repose-pieds laiton */}
      <mesh material={m.brass} position={[fx + 0.12, 0.22, cz]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.02, 0.02, len, 8]} />
      </mesh>
      {/* tireuses */}
      {[-6.6, -6.9, -7.2, -7.5].map((z) => (
        <group key={z} position={[fx - 0.55, 1.11, z]}>
          <mesh material={m.chrome} position={[0, 0.2, 0]}>
            <cylinderGeometry args={[0.025, 0.03, 0.4, 10]} />
          </mesh>
          <mesh material={m.chrome} position={[0.06, 0.38, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.012, 0.012, 0.14, 6]} />
          </mesh>
          <mesh material={m.black} position={[0.12, 0.47, 0]}>
            <boxGeometry args={[0.03, 0.16, 0.04]} />
          </mesh>
        </group>
      ))}
      {/* étagères rétro-éclairées */}
      {[1.3, 1.76, 2.2].map((y) => (
        <group key={y}>
          <Box material={m.glassInterior} args={[0.3, 0.02, len]} position={[-4.62, y - 0.01, cz]} />
          <Box material={m.backlight} args={[0.02, 0.012, len]} position={[-4.5, y - 0.03, cz]} />
        </group>
      ))}
      {/* fond miroir */}
      <mesh position={[ROOM.x0 + 0.02, 1.75, cz]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[len, 1.3]} />
        <meshStandardMaterial color="#3a2618" metalness={1} roughness={0.12} envMapIntensity={1.2} />
      </mesh>
      {/* meuble bas arrière */}
      <Box material={m.darkWood} args={[0.55, 0.95, len]} position={[-4.52, 0.475, cz]} />
      <instancedMesh ref={bottles} args={[bottleGeo, m.bottleGlass, nB]} frustumCulled={false} />
      <instancedMesh ref={labels} args={[null, null, nB]} frustumCulled={false}>
        <cylinderGeometry args={[0.0405, 0.0405, 0.08, 14, 1, true]} />
        <meshStandardMaterial map={T.bottleLabel(3)} roughness={0.7} />
      </instancedMesh>
      <instancedMesh ref={glasses} args={[glassGeo, m.drinkGlass, nG]} frustumCulled={false} />
      {/* soffite au-dessus du bar avec néon rouge */}
      <Box material={m.black} args={[2.5, 0.55, len + 2]} position={[-3.6, ROOM.h - 0.275, cz]} />
      <mesh ref={neonRef} material={m.neonRed} position={[-2.33, ROOM.h - 0.54, cz]} rotation={[Math.PI / 2, 0, 0]}>
        <capsuleGeometry args={[0.02, len + 1.8, 4, 8]} />
      </mesh>
      {/* ampoules encastrées */}
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={i} material={m.bulb} position={[-3.4, ROOM.h - 0.57, z0 - 0.5 + i * 1.4]}>
          <sphereGeometry args={[0.04, 10, 8]} />
        </mesh>
      ))}
      {/* tabourets */}
      {Array.from({ length: 7 }, (_, i) => (
        <Stool key={i} position={[-2.25, 0, z0 + 0.6 + i * 1.12]} />
      ))}
      <Text font={FONT_SERIF} fontSize={0.2} color="#ffd9b0" position={[-4.75, 2.75, cz]} rotation={[0, Math.PI / 2, 0]} anchorX="center">
        le bar
      </Text>
      <pointLight color="#ff2e55" position={[-2.6, 2.4, cz]} intensity={14} distance={8} decay={2} />
      <pointLight color="#ffab5c" position={[-4.0, 2.3, cz]} intensity={8} distance={6} decay={2} />
    </group>
  )
}

// ——— Mur de cadres ———
function Frames() {
  const m = mats()
  const frames = useMemo(() => {
    const out = []
    let s = 1
    for (let z = -2.6; z > -14.4; z -= 0.62) {
      const rows = 2 + ((s * 7) % 3 === 0 ? 1 : 0)
      for (let r = 0; r < rows; r++) {
        s++
        const w = 0.32 + ((s * 13) % 5) * 0.05
        const h = 0.38 + ((s * 7) % 4) * 0.06
        out.push({ z: z + (((s * 3) % 5) - 2) * 0.04, y: 1.65 + r * 0.55 + (((s * 11) % 3) - 1) * 0.05, w, h, seed: s })
      }
    }
    return out
  }, [])
  return (
    <group>
      {frames.map((f, i) => (
        <group key={i} position={[ROOM.x1 - 0.03, f.y, f.z]} rotation={[0, -Math.PI / 2, 0]}>
          <mesh material={i % 4 === 0 ? m.brass : m.darkWood}>
            <boxGeometry args={[f.w + 0.05, f.h + 0.05, 0.03]} />
          </mesh>
          <mesh position={[0, 0, 0.017]}>
            <planeGeometry args={[f.w, f.h]} />
            <meshStandardMaterial map={T.sketch(f.seed % 12)} roughness={0.8} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function Banquette() {
  const m = mats()
  const z0 = -14
  const z1 = -3
  const cz = (z0 + z1) / 2
  return (
    <group>
      <Box material={m.black} args={[0.55, 0.42, z1 - z0]} position={[ROOM.x1 - 0.33, 0.21, cz]} />
      <Box material={m.leather} args={[0.55, 0.08, z1 - z0]} position={[ROOM.x1 - 0.33, 0.46, cz]} />
      {Array.from({ length: 11 }, (_, i) => (
        <Box key={i} material={m.leather} args={[0.12, 0.58, 0.96]} position={[ROOM.x1 - 0.1, 0.8, z0 + 0.5 + i * 1.0]} rotation={[0, 0, 0.08]} />
      ))}
    </group>
  )
}

// Suspensions orange au-dessus des tables + leurs lumières (en nombre limité)
function Lighting({ quality }) {
  const salle = TABLES.filter((t) => t.zone === 'salle')
  const lightsAt = quality === 'low' ? [salle[1], salle[3]] : [salle[0], salle[2], salle[4]]
  return (
    <group>
      {salle.map((t) => (
        <Pendant key={t.id} position={[t.x - 0.2, 2.2, t.z]} drop={1.05} />
      ))}
      {/* cônes de lumière très légers sous les suspensions (lumière volumétrique simulée) */}
      {salle.map((t) => (
        <mesh key={'c' + t.id} position={[t.x - 0.2, 1.45, t.z]}>
          <coneGeometry args={[0.85, 1.5, 28, 1, true]} />
          <meshBasicMaterial map={T.beam()} color="#ff9f55" transparent opacity={0.07} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
      {TABLES.filter((t) => t.zone === 'vitrine').map((t) => (
        <Pendant key={t.id} position={[t.x, 2.35, t.z]} drop={0.9} scale={0.85} />
      ))}
      {lightsAt.map((t) => (
        <pointLight key={t.id} color="#ff9a45" position={[t.x - 0.3, 1.9, t.z]} intensity={16} distance={8} decay={2} />
      ))}
      {/* lumière rose-rouge près des vitrines (visible depuis la rue) */}
      <pointLight color="#ff2950" position={[0.6, 2.4, -1.4]} intensity={10} distance={7} decay={2} />
      <hemisphereLight args={['#ffb27a', '#2a120a', 0.75]} />
    </group>
  )
}

// ——— Véranda : verrière, guirlande guinguette, briques ———
function Veranda({ quality }) {
  const m = mats()
  const w = VERANDA.x1 - VERANDA.x0
  const d = VERANDA.z1 - VERANDA.z0
  const cz = (VERANDA.z0 + VERANDA.z1) / 2
  const bulbsRef = useRef()
  const bulbs = useMemo(() => {
    const out = []
    const strands = [-3, -1, 1, 3]
    strands.forEach((x, si) => {
      for (let i = 0; i <= 14; i++) {
        const t = i / 14
        const z = VERANDA.z1 - 0.4 - t * (d - 0.8)
        const y = 3.0 - Math.sin(t * Math.PI) * 0.35 + (si % 2) * 0.05
        out.push({ p: [x + Math.sin(t * Math.PI * 3) * 0.1, y, z], c: (i + si) % 3 })
      }
    })
    return out
  }, [d])
  useFrame(({ clock }) => {
    if (!bulbsRef.current) return
    const t = clock.elapsedTime
    bulbsRef.current.children.forEach((b, i) => b.scale.setScalar(1 + Math.sin(t * 1.5 + i * 1.7) * 0.05))
  })

  return (
    <group>
      <mesh material={m.deck} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, cz]}>
        <planeGeometry args={[w, d]} />
      </mesh>
      {/* mur de briques à droite + cadres */}
      <mesh material={m.brick} rotation={[0, -Math.PI / 2, 0]} position={[VERANDA.x1, VERANDA.h / 2, cz]}>
        <planeGeometry args={[d, VERANDA.h]} />
      </mesh>
      {[-17, -18.4, -19.6, -21.2, -22.7].map((z, i) => (
        <group key={z} position={[VERANDA.x1 - 0.03, 1.7 + (i % 2) * 0.35, z]} rotation={[0, -Math.PI / 2, 0]}>
          <mesh material={m.black}>
            <boxGeometry args={[0.5, 0.42, 0.03]} />
          </mesh>
          <mesh position={[0, 0, 0.017]}>
            <planeGeometry args={[0.44, 0.36]} />
            <meshStandardMaterial map={T.sketch(20 + i)} roughness={0.8} />
          </mesh>
        </group>
      ))}
      {/* panneau néon rond (clin d'œil enseigne) */}
      <group position={[VERANDA.x1 - 0.05, 2.5, -20.3]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh material={m.neonRed}>
          <torusGeometry args={[0.28, 0.015, 8, 40]} />
        </mesh>
        <Text font={FONT_SERIF} fontSize={0.16} color="#ff8a9a" position={[0, 0, 0.01]} anchorX="center" anchorY="middle">
          33
        </Text>
      </group>
      {/* baies vitrées à gauche donnant sur le jardin */}
      <mesh material={m.glass} rotation={[0, Math.PI / 2, 0]} position={[VERANDA.x0, VERANDA.h / 2, cz]}>
        <planeGeometry args={[d, VERANDA.h]} />
      </mesh>
      {Array.from({ length: 7 }, (_, i) => (
        <Box key={i} material={m.black} args={[0.06, VERANDA.h, 0.06]} position={[VERANDA.x0, VERANDA.h / 2, VERANDA.z1 - i * (d / 6)]} />
      ))}
      {/* fond vitré */}
      <mesh material={m.glass} position={[0, VERANDA.h / 2, VERANDA.z0]}>
        <planeGeometry args={[w, VERANDA.h]} />
      </mesh>
      {/* jardin sombre derrière les vitres */}
      {Array.from({ length: 12 }, (_, i) => (
        <mesh key={i} material={m.plant} position={[VERANDA.x0 - 1.2 - (i % 3) * 0.8, 1 + (i % 4) * 0.5, VERANDA.z1 - (i / 12) * d]}>
          <sphereGeometry args={[0.9 + (i % 3) * 0.3, 10, 8]} />
        </mesh>
      ))}
      {Array.from({ length: 6 }, (_, i) => (
        <mesh key={'b' + i} material={m.plant} position={[-2.5 + i, 1.2 + (i % 2) * 0.6, VERANDA.z0 - 1.5]}>
          <sphereGeometry args={[1, 10, 8]} />
        </mesh>
      ))}
      {/* verrière */}
      <mesh material={m.glass} rotation={[Math.PI / 2 + 0.08, 0, 0]} position={[0, VERANDA.h + 0.15, cz]}>
        <planeGeometry args={[w, d + 0.2]} />
      </mesh>
      {Array.from({ length: 9 }, (_, i) => (
        <Box key={i} material={m.paper} args={[w, 0.08, 0.1]} position={[0, VERANDA.h + 0.2 - i * 0.09, VERANDA.z1 - i * (d / 8)]} />
      ))}
      {[-2.3, 0, 2.3].map((x) => (
        <Box key={x} material={m.paper} args={[0.08, 0.08, d]} position={[x, VERANDA.h - 0.1, cz]} rotation={[0.08, 0, 0]} />
      ))}
      {/* guirlande guinguette */}
      <group ref={bulbsRef}>
        {bulbs.map((b, i) => (
          <mesh key={i} position={b.p} material={b.c === 0 ? m.bulbRed : b.c === 1 ? m.bulbYellow : m.bulb}>
            <sphereGeometry args={[0.045, 10, 8]} />
          </mesh>
        ))}
      </group>
      {[-3, -1, 1, 3].map((x) => (
        <mesh key={x} material={m.black} position={[x, 2.9, cz]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.004, 0.004, d - 0.8, 3]} />
        </mesh>
      ))}
      <Plant position={[3.8, 0, -16]} scale={1.6} />
      <Plant position={[-3.9, 0, -24.2]} scale={1.8} />
      <Plant position={[3.9, 0, -24.2]} scale={1.4} />
      {/* bar haut près de l'entrée de véranda */}
      <group position={[3.2, 0, -16.2]}>
        <mesh material={m.darkWood} position={[0, 1.05, 0]}>
          <cylinderGeometry args={[0.35, 0.35, 0.04, 24]} />
        </mesh>
        <mesh material={m.black} position={[0, 0.52, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 1.04, 8]} />
        </mesh>
      </group>
      <pointLight color="#ffc070" position={[0, 2.6, -17.8]} intensity={quality === 'low' ? 10 : 7} distance={8} decay={2} />
      {quality !== 'low' && <pointLight color="#ff7050" position={[0, 2.6, -22.2]} intensity={7} distance={8} decay={2} />}
      <Text font={FONT_SANS} fontSize={0.06} letterSpacing={0.35} color="#e9d7bf" position={[0, 2.2, VERANDA.z0 + 0.05]} anchorX="center">
        JARDIN D'HIVER
      </Text>
    </group>
  )
}

export default function Interior({ quality }) {
  return (
    <group>
      <Shell />
      <Bar quality={quality} />
      <Frames />
      <Banquette />
      <Lighting quality={quality} />
      <Veranda quality={quality} />
      <Plant position={[-4.3, 0, -1.0]} scale={1.3} />
      <Plant position={[4.3, 0, -1.2]} scale={1.5} />
      <Plant position={[-4.2, 0, -14.4]} scale={1.4} />
      {/* poussière dans la lumière */}
      <Sparkles count={quality === 'low' ? 30 : 80} scale={[8, 2.6, 13]} position={[0, 1.7, -7.5]} size={1.2} speed={0.12} opacity={0.4} color="#ffcf9e" />
      {/* platine vinyle sur le bar — clin d'œil au nom « 33 tours » */}
      <Turntable position={[-3.05, 1.11, -10.9]} />
    </group>
  )
}

function Turntable({ position }) {
  const m = mats()
  const disc = useRef()
  // 33 tours par minute, évidemment
  useFrame((_, dt) => disc.current && (disc.current.rotation.y -= dt * ((33.33 / 60) * Math.PI * 2)))
  const label = useMemo(() => T.sketch(0), [])
  return (
    <group position={position}>
      <mesh material={m.darkWood} position={[0, 0.04, 0]}>
        <boxGeometry args={[0.45, 0.08, 0.36]} />
      </mesh>
      <group ref={disc} position={[-0.04, 0.085, 0]}>
        <mesh material={m.blackGloss}>
          <cylinderGeometry args={[0.15, 0.15, 0.005, 40]} />
        </mesh>
        <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.05, 24]} />
          <meshStandardMaterial map={label} color="#ff4a3a" />
        </mesh>
      </group>
      <mesh material={m.chrome} position={[0.15, 0.1, -0.03]} rotation={[0, 0.5, Math.PI / 2]}>
        <cylinderGeometry args={[0.006, 0.006, 0.2, 6]} />
      </mesh>
    </group>
  )
}
