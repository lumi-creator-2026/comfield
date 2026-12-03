import { useMemo } from 'react'
import { ShaderMaterial } from 'three'
import { atmos } from './atmos'
import { atmosphere, noise, shore } from './shaders/common'

const vert = /* glsl */ `
varying vec3 vWorld;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`

const frag = /* glsl */ `
${noise}
${shore}
${atmosphere}
varying vec3 vWorld;

void main(){
  vec2 p = vWorld.xz;
  float t = uTime;
  float dist = length(vWorld - cameraPosition);
  float detail = 1.0 / (1.0 + dist * 0.012);

  // long North Sea swell + chop, as analytic slopes
  vec2 g = vec2(0.0);
  vec2 d1 = normalize(vec2(1.0, 0.25));  g += d1 * cos(dot(d1, p) * 0.16 - t * 0.65) * 0.05;
  vec2 d2 = normalize(vec2(0.8, -0.6));  g += d2 * cos(dot(d2, p) * 0.37 - t * 1.05) * 0.035;
  vec2 d3 = normalize(vec2(0.25, 1.0));  g += d3 * cos(dot(d3, p) * 0.81 - t * 1.6) * 0.03 * detail;
  vec2 q = p * 0.8 + vec2(t * 0.32, t * 0.1);
  float e = 0.2;
  float n0 = vnoise(q), nx = vnoise(q + vec2(e, 0.0)), nz = vnoise(q + vec2(0.0, e));
  g += vec2(nx - n0, nz - n0) / e * 0.06 * detail;
  vec2 q2 = p * 2.3 - vec2(t * 0.5, -t * 0.2);
  float m0 = vnoise(q2), mx = vnoise(q2 + vec2(e, 0.0)), mz = vnoise(q2 + vec2(0.0, e));
  g += vec2(mx - m0, mz - m0) / e * 0.03 * detail * detail;

  vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 V = normalize(cameraPosition - vWorld);
  float ndv = max(dot(N, V), 0.0);
  float fres = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
  vec3 R = reflect(-V, N);
  R.y = abs(R.y);
  vec3 refl = skyColor(R);

  vec3 body = mix(srgb(vec3(0.05, 0.10, 0.11)), srgb(vec3(0.16, 0.25, 0.26)), 0.35);
  body *= 0.7 + 0.3 * smoothstep(-0.2, 0.4, dot(N, uLightDir));

  // shallows near the beach
  float d = vWorld.x - shoreX(vWorld.z);
  float shallow = smoothstep(-10.0, 0.0, d);
  body = mix(body, srgb(vec3(0.62, 0.58, 0.50)) * 0.28, shallow * 0.8);

  vec3 col = mix(body, refl, clamp(fres, 0.0, 1.0));

  // glitter path of the low sun
  float sd = max(dot(R, uSunDir), 0.0);
  col += sunColor() * (pow(sd, 700.0) * 14.0 + pow(sd, 70.0) * 0.6 + pow(sd, 10.0) * 0.06);

  // foam: waves rolling in, and the white edge of the shore
  if (d > -22.0) {
    float wave = sin(d * 0.85 + t * 1.2 + fbm3(p * 0.08) * 6.0);
    float lines = smoothstep(0.82, 1.0, wave) * smoothstep(-22.0, -3.0, d);
    float edge = smoothstep(-2.2, -0.2, d);
    float breakup = fbm3(p * 0.55 + vec2(t * 0.18, t * 0.05));
    float foam = clamp((lines * 0.8 + edge) * smoothstep(0.35, 0.65, breakup), 0.0, 1.0);
    col = mix(col, srgb(vec3(0.80, 0.84, 0.83)) * 0.55, foam * 0.75);
  }

  col = applyFog(col, vWorld, cameraPosition);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export function Sea() {
  const mat = useMemo(
    () => new ShaderMaterial({ uniforms: { ...atmos }, vertexShader: vert, fragmentShader: frag }),
    [],
  )
  return (
    <mesh material={mat} rotation-x={-Math.PI / 2} position={[-1800, 0, -1800]} renderOrder={-5}>
      <planeGeometry args={[7000, 7000, 1, 1]} />
    </mesh>
  )
}
