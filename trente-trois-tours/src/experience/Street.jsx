import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MeshReflectorMaterial, Text, Sparkles } from '@react-three/drei'
import { mats } from './materials'
import * as T from './textures'
import { FONT_BLACK, FONT_SANS } from './Furniture'
import { DOOR } from './world'
import { useStore } from '../lib/store'

// Façade nocturne inspirée de la photo : enseigne lumineuse, store bleu nuit,
// vitrines rouges, trottoir mouillé.

const FW = 10.4 // largeur de la devanture
const GH = 3.05 // hauteur rez-de-chaussée

function Box({ args, position, material, ...p }) {
  return (
    <mesh position={position} material={material} {...p}>
      <boxGeometry args={args} />
    </mesh>
  )
}

// Mur percé : on assemble des blocs autour des ouvertures
function Shopfront() {
  const m = mats()
  const doorL = DOOR.x - DOOR.w / 2
  const doorR = DOOR.x + DOOR.w / 2
  const win = [
    [-2.95, -0.35],
    [0.35, 2.95],
  ]
  const rightDoor = [3.45, 4.55]
  const winY = [0.75, 2.6]
  const d = 0.22
  const z = -d / 2
  return (
    <group>
      {/* montants verticaux */}
      <Box material={m.black} args={[doorL + FW / 2, GH, d]} position={[(-FW / 2 + doorL) / 2, GH / 2, z]} />
      <Box material={m.black} args={[win[0][0] - doorR, GH, d]} position={[(doorR + win[0][0]) / 2, GH / 2, z]} />
      <Box material={m.black} args={[win[1][0] - win[0][1], GH, d]} position={[(win[0][1] + win[1][0]) / 2, GH / 2, z]} />
      <Box material={m.black} args={[rightDoor[0] - win[1][1], GH, d]} position={[(win[1][1] + rightDoor[0]) / 2, GH / 2, z]} />
      <Box material={m.black} args={[FW / 2 - rightDoor[1], GH, d]} position={[(rightDoor[1] + FW / 2) / 2, GH / 2, z]} />
      {/* allèges sous vitrines + linteaux */}
      {win.map(([a, b], i) => (
        <group key={i}>
          <Box material={m.black} args={[b - a, winY[0], d]} position={[(a + b) / 2, winY[0] / 2, z]} />
          <Box material={m.black} args={[b - a, GH - winY[1], d]} position={[(a + b) / 2, (GH + winY[1]) / 2, z]} />
          <mesh material={m.glass} position={[(a + b) / 2, (winY[0] + winY[1]) / 2, -0.05]}>
            <planeGeometry args={[b - a, winY[1] - winY[0]]} />
          </mesh>
          {/* reflet rouge des néons intérieurs, comme sur la photo */}
          <mesh position={[(a + b) / 2, (winY[0] + winY[1]) / 2, -0.12]}>
            <planeGeometry args={[b - a, winY[1] - winY[0]]} />
            <meshBasicMaterial map={T.glow('255,40,70')} transparent opacity={0.35} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </mesh>
          {/* pastille logo sur la vitre */}
          <mesh position={[(a + b) / 2 + (i ? 0.7 : -0.7), 1.1, -0.04]}>
            <circleGeometry args={[0.13, 32]} />
            <meshStandardMaterial color="#0a0a0c" roughness={0.6} />
          </mesh>
        </group>
      ))}
      {/* linteaux des portes */}
      <Box material={m.black} args={[DOOR.w, GH - 2.55, d]} position={[DOOR.x, (GH + 2.55) / 2, z]} />
      <Box material={m.black} args={[rightDoor[1] - rightDoor[0], GH - 2.55, d]} position={[(rightDoor[0] + rightDoor[1]) / 2, (GH + 2.55) / 2, z]} />
      {/* porte de droite (fermée) */}
      <mesh material={m.glass} position={[(rightDoor[0] + rightDoor[1]) / 2, 1.3, -0.06]}>
        <planeGeometry args={[rightDoor[1] - rightDoor[0], 2.5]} />
      </mesh>
      <Box material={m.black} args={[1.15, 0.08, 0.06]} position={[4, 0.06, 0.01]} />
      {/* marche */}
      <Box material={m.curb} args={[1.4, 0.08, 0.35]} position={[DOOR.x, 0.04, 0.17]} />
      <Box material={m.curb} args={[1.3, 0.08, 0.35]} position={[4, 0.04, 0.17]} />
    </group>
  )
}

// Porte d'entrée animée (charnière à gauche)
function EntranceDoor() {
  const m = mats()
  const ref = useRef()
  const doorOpen = useStore((s) => s.doorOpen)
  useFrame((_, dt) => {
    if (!ref.current) return
    const target = doorOpen ? -1.75 : 0
    ref.current.rotation.y = THREE.MathUtils.damp(ref.current.rotation.y, target, 2.2, dt)
  })
  return (
    <group ref={ref} position={[DOOR.x - DOOR.w / 2, 0, -0.06]}>
      <group position={[DOOR.w / 2, 1.275, 0]}>
        <mesh material={m.black}>
          <boxGeometry args={[DOOR.w, 2.55, 0.05]} />
        </mesh>
        <mesh material={m.glass} position={[0, 0.1, 0.03]}>
          <planeGeometry args={[DOOR.w - 0.18, 2.05]} />
        </mesh>
        <mesh position={[0, 0.1, 0.031]}>
          <planeGeometry args={[DOOR.w - 0.18, 2.05]} />
          <meshBasicMaterial map={T.glow('255,40,60')} transparent opacity={0.4} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
        <mesh material={m.chrome} position={[DOOR.w / 2 - 0.12, 0, 0.06]}>
          <cylinderGeometry args={[0.012, 0.012, 0.6, 8]} />
        </mesh>
        <Text font={FONT_SANS} fontSize={0.045} letterSpacing={0.3} color="#cfd9e6" position={[0, 0.75, 0.035]} anchorX="center">
          {'ENTRÉE'}
        </Text>
      </group>
    </group>
  )
}

function Awning() {
  const m = mats()
  const logo = useMemo(() => T.logoOval(), [])
  // panneau incliné : du mur (y=3.9) vers l'avant (y=3.05, z=1.0)
  const top = [0, 3.95, 0.02]
  const bot = [0, 3.0, 1.05]
  const len = Math.hypot(top[1] - bot[1], top[2] - bot[2])
  const ang = Math.atan2(bot[2] - top[2], top[1] - bot[1])
  return (
    <group>
      <group position={[0, (top[1] + bot[1]) / 2, (top[2] + bot[2]) / 2]} rotation={[ang, 0, 0]}>
        <mesh material={m.awning}>
          <planeGeometry args={[FW - 0.2, len, 1, 1]} />
        </mesh>
        <mesh position={[0.15, 0.02, 0.01]}>
          <planeGeometry args={[2.15, 1.34]} />
          <meshStandardMaterial map={logo} transparent roughness={0.7} emissive="#ffffff" emissiveMap={logo} emissiveIntensity={0.55} />
        </mesh>
      </group>
      {/* lambrequin */}
      <mesh material={m.awning} position={[0, 2.92, 1.06]}>
        <planeGeometry args={[FW - 0.2, 0.18]} />
      </mesh>
      {/* joues latérales */}
      {[-1, 1].map((s) => (
        <mesh key={s} material={m.awning} position={[s * (FW / 2 - 0.1), 3.45, 0.55]} rotation={[0, Math.PI / 2, 0]}>
          <shapeGeometry args={[awningSide()]} />
        </mesh>
      ))}
      {/* bandeau noir + petite enseigne sous le store */}
      <Box material={m.black} args={[FW, 0.32, 0.12]} position={[0, 2.95, 0.06]} />
      <Text font={FONT_BLACK} fontSize={0.14} letterSpacing={0.12} position={[3.5, 2.92, 0.13]} anchorX="center" anchorY="middle" material={m.signLetters}>
        TRENTE TROIS TOURS
      </Text>
    </group>
  )
}

function awningSide() {
  const s = new THREE.Shape()
  s.moveTo(0.55, 0.5)
  s.lineTo(-0.5, -0.45)
  s.lineTo(-0.5, -0.6)
  s.lineTo(0.55, -0.6)
  s.closePath()
  return s
}

// Enseigne principale : lettres lumineuses + spots bleus
function Sign({ quality }) {
  const m = mats()
  const letters = useRef()
  useFrame(({ clock }) => {
    // très léger scintillement des lettres
    const t = clock.elapsedTime
    const f = 2.2 + Math.sin(t * 2.1) * 0.05 + (Math.sin(t * 17.3) > 0.995 ? -0.6 : 0)
    m.signLetters.color.setRGB(0.874 * f, 0.94 * f, f)
  })
  return (
    <group position={[0, 4.42, 0]}>
      <Box material={m.blackGloss} args={[FW - 0.4, 0.95, 0.14]} position={[0, 0, 0.07]} />
      <Text ref={letters} font={FONT_BLACK} fontSize={0.6} letterSpacing={0.035} position={[0, -0.02, 0.17]} anchorX="center" anchorY="middle" material={m.signLetters}>
        TRENTE TROIS TOURS
      </Text>
      {/* projecteurs */}
      {[-3.2, -0.4, 2.6].map((x) => (
        <group key={x} position={[x, 0.62, 0.42]}>
          <mesh material={m.black} rotation={[0.9, 0, 0]}>
            <cylinderGeometry args={[0.05, 0.07, 0.16, 12]} />
          </mesh>
          <mesh material={m.neonBlue} position={[0, -0.06, 0.05]} rotation={[0.9 + Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.045, 12]} />
          </mesh>
          <mesh material={m.black} position={[0, 0, -0.22]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.01, 0.01, 0.42, 4]} />
          </mesh>
        </group>
      ))}
      <spotLight position={[0, 1.4, 1.6]} target-position={[0, -0.6, 0]} color="#3d7bff" intensity={quality === 'low' ? 60 : 90} angle={0.9} penumbra={0.9} distance={9} decay={1.6} />
    </group>
  )
}

// Caisson lumineux perpendiculaire à gauche + néon rouge vertical à droite
function BladeSignAndNeon() {
  const m = mats()
  const neon = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const on = Math.sin(t * 0.7) > -0.97 || Math.sin(t * 40) > 0
    neon.current.visible = on
  })
  return (
    <group>
      <group position={[-5.45, 3.6, 0.35]}>
        <Box material={m.black} args={[0.12, 0.9, 0.5]} position={[0, 0, 0]} />
        <mesh material={m.neonBlue} position={[0.065, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[0.4, 0.78]} />
        </mesh>
        <mesh material={m.neonBlue} position={[-0.065, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[0.4, 0.78]} />
        </mesh>
        <Text font={FONT_BLACK} fontSize={0.09} color="#0b1220" position={[0.07, 0, 0]} rotation={[0, Math.PI / 2, Math.PI / 2]} anchorX="center" anchorY="middle">
          33 TOURS
        </Text>
      </group>
      <group ref={neon} position={[5.32, 2.4, 0.18]}>
        <mesh material={m.neonRed}>
          <capsuleGeometry args={[0.035, 1.1, 4, 8]} />
        </mesh>
        <mesh material={m.neonRed} position={[0.14, 0, 0]}>
          <capsuleGeometry args={[0.035, 0.9, 4, 8]} />
        </mesh>
        <pointLight color="#ff2045" intensity={4} distance={5} decay={2} position={[0, 0, 0.4]} />
      </group>
    </group>
  )
}

function Building() {
  const m = mats()
  const upperWin = [-3.4, -1.6, 1.6, 3.4]
  return (
    <group>
      {/* étages */}
      <mesh material={m.facade} position={[0, 7.4, -0.15]}>
        <boxGeometry args={[FW + 0.6, 6.8, 0.3]} />
      </mesh>
      {upperWin.map((x, i) => (
        <group key={i} position={[x, 6.1, 0.01]}>
          <Box material={m.black} args={[1.3, 1.85, 0.06]} position={[0, 0, 0]} />
          <mesh material={m.glass} position={[0, 0, 0.04]}>
            <planeGeometry args={[1.12, 1.68]} />
          </mesh>
          <Box material={m.facade} args={[1.5, 0.08, 0.18]} position={[0, -0.98, 0.06]} />
          <Box material={m.black} args={[0.05, 1.7, 0.08]} position={[0, 0, 0.04]} />
        </group>
      ))}
      {/* câbles qui pendent, comme sur la photo */}
      <mesh material={m.black} position={[-3.8, 5.0, 0.04]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.35, 0.012, 4, 20, Math.PI]} />
      </mesh>
      {/* immeubles voisins */}
      <mesh material={m.neighbor} position={[-9.0, 5.5, 0.1]}>
        <boxGeometry args={[7, 11, 0.4]} />
      </mesh>
      <mesh material={m.neighbor} position={[9.0, 5.2, 0.1]}>
        <boxGeometry args={[7, 10.4, 0.4]} />
      </mesh>
      {/* volet roulant fermé à droite */}
      <mesh position={[7.6, 1.5, 0.32]}>
        <planeGeometry args={[3.2, 2.9]} />
        <meshStandardMaterial color="#1a1d23" roughness={0.6} metalness={0.5} />
      </mesh>
      {Array.from({ length: 24 }, (_, i) => (
        <Box key={i} material={m.black} args={[3.2, 0.015, 0.02]} position={[7.6, 0.1 + i * 0.12, 0.33]} />
      ))}
      {/* vitrine voisine à gauche, éteinte, avec affiches */}
      <mesh material={m.glass} position={[-8.2, 1.6, 0.31]}>
        <planeGeometry args={[3.6, 2.6]} />
      </mesh>
      <mesh position={[-8.2, 1.6, 0.29]}>
        <planeGeometry args={[3.6, 2.6]} />
        <meshStandardMaterial color="#0e1118" />
      </mesh>
      {/* pilier droit en pierre */}
      <Box material={m.curb} args={[0.45, 3.2, 0.5]} position={[5.55, 1.6, 0.1]} />
    </group>
  )
}

function HighTable({ x }) {
  const m = mats()
  return (
    <group position={[x, 0, 0.65]}>
      <Box material={m.metal} args={[0.6, 0.04, 0.6]} position={[0, 1.08, 0]} />
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b], i) => (
        <mesh key={i} material={m.black} position={[a * 0.24, 0.53, b * 0.24]} rotation={[-b * 0.06, 0, a * 0.06]}>
          <boxGeometry args={[0.035, 1.07, 0.035]} />
        </mesh>
      ))}
    </group>
  )
}

function Ground({ quality }) {
  const m = mats()
  const road = useStore((s) => ['loading', 'street', 'entering'].includes(s.phase))
  return (
    <group>
      {/* trottoir */}
      <mesh material={m.paving} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 2.2]} receiveShadow>
        <planeGeometry args={[30, 4.4]} />
      </mesh>
      {/* bordure */}
      <Box material={m.curb} args={[30, 0.14, 0.3]} position={[0, -0.05, 4.5]} />
      {/* chaussée mouillée */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.12, 13]} visible={road}>
        <planeGeometry args={[40, 17]} />
        {quality === 'high' ? (
          <MeshReflectorMaterial
            map={T.asphalt([10, 4])}
            roughnessMap={T.puddles([3, 2])}
            resolution={512}
            mixBlur={1.2}
            mixStrength={9}
            blur={[260, 80]}
            mirror={0.85}
            roughness={0.85}
            depthScale={0.6}
            minDepthThreshold={0.3}
            maxDepthThreshold={1.3}
            metalness={0.3}
            color="#7d8597"
          />
        ) : (
          <meshStandardMaterial map={T.asphalt([10, 4])} roughness={0.25} metalness={0.5} color="#8890a0" envMapIntensity={1.5} />
        )}
      </mesh>
      {/* flaque de lumière rouge sur la chaussée (photo) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.6, -0.1, 6.8]}>
        <planeGeometry args={[5.5, 1.8]} />
        <meshBasicMaterial map={T.glow('255,40,80')} transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      {/* reflet bleu de l'enseigne sur le trottoir */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 1.8]}>
        <planeGeometry args={[12, 3.2]} />
        <meshBasicMaterial map={T.glow('60,120,255')} transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      {/* bouche d'égout */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-2, 0.005, 2.4]}>
        <planeGeometry args={[0.6, 0.3]} />
        <meshStandardMaterial color="#090a0d" metalness={0.8} roughness={0.4} />
      </mesh>
    </group>
  )
}

export default function Street({ quality }) {
  return (
    <group>
      <Building />
      <Shopfront />
      <EntranceDoor />
      <Awning />
      <Sign quality={quality} />
      <BladeSignAndNeon />
      <HighTable x={-1.6} />
      <HighTable x={1.6} />
      <Ground quality={quality} />
      {/* lavis de lumière bleue sur la façade, au-dessus de l'enseigne (comme sur la photo) */}
      <mesh position={[0, 5.6, 0.02]}>
        <planeGeometry args={[12, 4]} />
        <meshBasicMaterial map={T.glow('70,130,255')} transparent opacity={0.32} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      {/* lumière bleue d'ambiance de rue */}
      <pointLight position={[0, 2.2, 3.2]} color="#2850c8" intensity={10} distance={10} decay={1.8} />
      <Sparkles count={quality === 'low' ? 20 : 50} scale={[10, 3, 3]} position={[0, 2.6, 1.8]} size={1.4} speed={0.15} opacity={0.35} color="#9cc0ff" />
    </group>
  )
}
