import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { makeCopper, makeAnthracite } from './materials'
import { stage } from '../lib/stage'

/** Tracés des raccords cuivre sous la chaudière (repère local de la chaudière). */
const PIPES = [-0.42, -0.14, 0.14, 0.42].map((x, i) => {
  const drop = i % 2 === 0 ? 0.62 : 0.5
  const p = new THREE.CurvePath<THREE.Vector3>()
  const a = new THREE.Vector3(x, -1.02, 0.08)
  const b = new THREE.Vector3(x, -1.02 - drop, 0.08)
  const c = new THREE.Vector3(x, -1.02 - drop - 0.16, -0.08)
  const ctrl = new THREE.Vector3(x, -1.02 - drop - 0.16, 0.08)
  const d = new THREE.Vector3(x, -1.02 - drop - 0.16, -0.55)
  p.add(new THREE.LineCurve3(a, b))
  p.add(new THREE.QuadraticBezierCurve3(b, ctrl.clone().setY(b.y - 0.16), c))
  p.add(new THREE.LineCurve3(c, d))
  return { curve: p, x, valveY: -1.3 - (i % 2) * 0.05 }
})

const RADIUS = 0.034

/** Rétrécit le tube vers sa fibre neutre : uThick=0 → fine ligne, 1 → tube plein. */
function patchThickness(mat: THREE.Material, uniforms: { uThick: { value: number } }) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uThick = uniforms.uThick
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uThick;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed -= normal * ${RADIUS.toFixed(3)} * (1.0 - uThick);`)
  }
}

const flowVert = /* glsl */ `
uniform float uThick;
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){
  vUv = uv;
  vec3 p = position - normal * ${RADIUS.toFixed(3)} * (1.0 - uThick) + normal * 0.004;
  vec4 mv = modelViewMatrix * vec4(p,1.0);
  vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`
const flowFrag = /* glsl */ `
uniform float uTime, uHeat, uDraw;
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){
  if (vUv.x > uDraw) discard;
  float pulse = 0.55 + 0.45 * sin(vUv.x * 26.0 - uTime * 5.0);
  float head = smoothstep(uDraw - 0.08, uDraw, vUv.x) * (1.0 - step(0.999, uDraw));
  float fres = pow(1.0 - abs(dot(vN, vV)), 1.6);
  vec3 amber = vec3(1.0, 0.54, 0.24);
  float a = uHeat * (0.25 + 0.75 * pulse) * (0.35 + 0.65 * fres) + head * 1.2;
  gl_FragColor = vec4(amber * (1.3 + head), a);
}`

export function Manifold() {
  const { items, copper, flowMats, valveMat } = useMemo(() => {
    const copper = makeCopper()
    const valveMat = makeAnthracite()
    const items = PIPES.map((p) => {
      const geo = new THREE.TubeGeometry(p.curve, 120, RADIUS, 16, false)
      const thick = { uThick: { value: 0 } }
      const mat = copper.clone()
      patchThickness(mat, thick)
      return { ...p, geo, mat, thick }
    })
    const flowMats = items.map(
      (it) =>
        new THREE.ShaderMaterial({
          vertexShader: flowVert,
          fragmentShader: flowFrag,
          uniforms: { uTime: { value: 0 }, uHeat: { value: 0 }, uDraw: { value: 0 }, uThick: it.thick.uThick },
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
    )
    return { items, copper, flowMats, valveMat }
  }, [])
  const valves = useRef<THREE.Group>(null)

  useFrame((s) => {
    const t = stage.intro
    items.forEach((it, i) => {
      const start = i * 0.12
      const draw = THREE.MathUtils.clamp((t - start) / 0.38, 0, 1)
      const eased = 1 - Math.pow(1 - draw, 3)
      const count = it.geo.index!.count
      it.geo.setDrawRange(0, Math.floor((count * eased) / 3) * 3)
      it.thick.uThick.value = 0.12 + 0.88 * THREE.MathUtils.smoothstep(t, 0.62, 0.82)
      const fm = flowMats[i]
      fm.uniforms.uDraw.value = eased
      fm.uniforms.uTime.value = s.clock.elapsedTime
      const heat = THREE.MathUtils.smoothstep(t, 0.74, 0.95)
      // Après l'intro, la lueur se stabilise à une braise discrète.
      fm.uniforms.uHeat.value = heat * (1 - 0.65 * stage.heroIn) * (1 - stage.explode * 0.5)
    })
    if (valves.current) {
      const v = THREE.MathUtils.smoothstep(t, 0.7, 0.9)
      valves.current.scale.setScalar(Math.max(v, 0.0001))
    }
  })

  return (
    <group>
      {items.map((it, i) => (
        <group key={i}>
          <mesh geometry={it.geo} material={it.mat} castShadow />
          <mesh geometry={it.geo} material={flowMats[i]} renderOrder={2} />
        </group>
      ))}
      <group ref={valves}>
        {items.map((it, i) => (
          <group key={i} position={[it.x, it.valveY, 0.08]}>
            <mesh material={copper}>
              <cylinderGeometry args={[RADIUS * 1.6, RADIUS * 1.6, 0.1, 20]} />
            </mesh>
            <mesh material={valveMat} position={[0, 0, 0.07]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.012, 0.012, 0.09, 10]} />
            </mesh>
            <mesh material={valveMat} position={[0.04, 0, 0.11]}>
              <boxGeometry args={[0.11, 0.022, 0.018]} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}
