import { useMemo } from 'react'
import { BufferAttribute, BufferGeometry, ShaderMaterial } from 'three'
import { atmos } from './atmos'
import { atmosphere, noise, shore } from './shaders/common'
import { heightAt } from './terrain'
import { quality } from '../lib/device'

const vert = /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormal;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`

const frag = /* glsl */ `
${noise}
${shore}
${atmosphere}
varying vec3 vWorld;
varying vec3 vNormal;
void main(){
  vec3 N = normalize(vNormal);
  float d = vWorld.x - shoreX(vWorld.z);
  vec3 sandC = srgb(vec3(0.913, 0.882, 0.827));
  float n = fbm3(vWorld.xz * 0.12);
  float n2 = vnoise(vWorld.xz * 1.7);
  vec3 albedo = sandC * (0.46 + 0.18 * n + 0.06 * n2);
  // wind ripples on the dunes
  float rip = sin(dot(vWorld.xz, vec2(0.9, 0.35)) * 3.4 + n * 7.0) * 0.5 + 0.5;
  albedo *= 0.95 + 0.08 * rip * smoothstep(10.0, 28.0, d);
  // marram patches
  float veg = smoothstep(0.5, 0.72, fbm3(vWorld.xz * 0.05 + 7.0)) * smoothstep(12.0, 24.0, d);
  albedo = mix(albedo, srgb(vec3(0.42, 0.42, 0.30)) * 0.75, veg * 0.45);
  // inland: low dark garden ground
  float inland = smoothstep(56.0, 74.0, d);
  albedo = mix(albedo, srgb(vec3(0.26, 0.30, 0.24)) * 0.6, inland * 0.85);
  // wet sand
  float wet = 1.0 - smoothstep(0.0, 9.0, d);
  albedo = mix(albedo, albedo * 0.32, wet * wet);

  float ndl = max(dot(N, uLightDir), 0.0);
  vec3 sun = sunColor() * 1.7;
  vec3 amb = mix(srgb(vec3(0.24, 0.36, 0.39)), srgb(vec3(0.36, 0.22, 0.16)), uWarm) * (0.5 + 0.5 * N.y) * 0.8;
  vec3 col = albedo * (sun * ndl + amb);

  vec3 V = normalize(cameraPosition - vWorld);
  vec3 R = reflect(-V, N);
  col += wet * skyColor(R) * 0.55 * pow(1.0 - max(dot(N, V), 0.0), 2.0);

  // swash: a thin film of water sliding up the sand, mirroring the sky
  float swash = 1.5 + 3.0 * (0.5 + 0.5 * sin(uTime * 0.42 + vWorld.z * 0.035 + n * 2.0));
  float film = 1.0 - smoothstep(swash - 1.2, swash, d);
  vec3 mirror = skyColor(reflect(-V, normalize(vec3(N.x * 0.15, 1.0, N.z * 0.15))));
  col = mix(col, mirror * 0.85 + albedo * 0.05, film * 0.8);
  float lip = smoothstep(swash - 0.7, swash - 0.15, d) * (1.0 - smoothstep(swash - 0.15, swash + 0.25, d));
  col = mix(col, srgb(vec3(0.82, 0.85, 0.84)) * 0.6, lip * smoothstep(0.3, 0.6, fbm3(vWorld.xz * 0.6 + uTime * 0.1)) * 0.8);

  col = applyFog(col, vWorld, cameraPosition);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

function buildGeometry() {
  const hi = quality === 'high'
  const NX = hi ? 240 : 130
  const NZ = hi ? 420 : 220
  const X0 = -30, X1 = 240
  const pos = new Float32Array(NX * NZ * 3)
  for (let j = 0; j < NZ; j++) {
    const u = j / (NZ - 1)
    const z = 90 - 990 * Math.pow(u, 1.5)
    for (let i = 0; i < NX; i++) {
      const x = X0 + ((X1 - X0) * i) / (NX - 1)
      const k = (j * NX + i) * 3
      pos[k] = x
      pos[k + 1] = heightAt(x, z)
      pos[k + 2] = z
    }
  }
  const idx = new Uint32Array((NX - 1) * (NZ - 1) * 6)
  let o = 0
  for (let j = 0; j < NZ - 1; j++)
    for (let i = 0; i < NX - 1; i++) {
      const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1
      idx[o++] = a; idx[o++] = b; idx[o++] = c
      idx[o++] = b; idx[o++] = d; idx[o++] = c
    }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(pos, 3))
  g.setIndex(new BufferAttribute(idx, 1))
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

export function Terrain() {
  const geo = useMemo(buildGeometry, [])
  const mat = useMemo(
    () => new ShaderMaterial({ uniforms: { ...atmos }, vertexShader: vert, fragmentShader: frag }),
    [],
  )
  return <mesh geometry={geo} material={mat} />
}
