import { Color, Vector3 } from 'three'

/** Uniforms shared by reference across every custom material. */
export const atmos = {
  uSunDir: { value: new Vector3(-0.34, 0.03, -0.94).normalize() },
  uLightDir: { value: new Vector3(-0.55, 0.3, -0.78).normalize() },
  uWarm: { value: 0 },
  uMist: { value: 1 },
  uTime: { value: 0 },
}

export const linear = (hex: string) => new Color(hex) // THREE.Color stores linear values
