import { useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useFBO } from '@react-three/drei'
import * as THREE from 'three'
import { stage } from '../lib/stage'

/**
 * Passe plein écran « heat haze » : la scène est rendue dans un FBO puis
 * déformée par un bruit qui monte, plus fort au-dessus des sources de chaleur.
 */
const frag = /* glsl */ `
uniform sampler2D tScene;
uniform float uTime, uStrength;
uniform vec2 uCenter;
varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
void main(){
  vec2 uv = vUv;
  float column = exp(-pow((uv.x - uCenter.x) * 3.2, 2.0));
  float rise = smoothstep(uCenter.y - 0.45, uCenter.y + 0.1, uv.y) * (1.0 - smoothstep(uCenter.y + 0.2, 1.0, uv.y));
  float mask = column * (0.35 + rise);
  vec2 q = vec2(uv.x * 9.0, uv.y * 5.0 - uTime * 1.6);
  vec2 off = vec2(n(q) - 0.5, n(q + 17.3) - 0.5);
  uv += off * 0.012 * uStrength * mask;
  gl_FragColor = texture2D(tScene, uv);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export function HeatHaze() {
  const { size, viewport } = useThree()
  const fbo = useFBO(size.width * viewport.dpr, size.height * viewport.dpr, { samples: 4 })
  const { quad, ortho } = useMemo(() => {
    const mat = new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: frag,
      uniforms: { tScene: { value: null }, uTime: { value: 0 }, uStrength: { value: 0 }, uCenter: { value: new THREE.Vector2(0.5, 0.3) } },
      depthTest: false,
      depthWrite: false,
    })
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)
    quad.frustumCulled = false
    return { quad, ortho: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) }
  }, [])

  useFrame(({ gl, scene, camera, clock }) => {
    const mat = quad.material as THREE.ShaderMaterial
    const introHeat = THREE.MathUtils.smoothstep(stage.intro, 0.72, 0.95) * (1 - stage.heroIn)
    mat.uniforms.uStrength.value = (introHeat * 1.6 + stage.heroIn * 0.6) * (1 - stage.explode)
    mat.uniforms.uTime.value = clock.elapsedTime
    mat.uniforms.tScene.value = fbo.texture
    const c = (scene.userData.hazeCenter as THREE.Vector2 | undefined) ?? new THREE.Vector2(0.5, 0.3)
    mat.uniforms.uCenter.value.copy(c)
    gl.setRenderTarget(fbo)
    gl.render(scene, camera)
    gl.setRenderTarget(null)
    gl.render(quad, ortho)
  }, 1)
  return null
}
