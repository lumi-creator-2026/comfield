/** Shared GLSL chunks — hand written. */

export const noise = /* glsl */ `
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(hash12(i), hash12(i+vec2(1.0,0.0)), u.x), mix(hash12(i+vec2(0.0,1.0)), hash12(i+vec2(1.0,1.0)), u.x), u.y);
}
const mat2 FBM_M = mat2(1.6, 1.2, -1.2, 1.6);
float fbm3(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<3;i++){ v+=a*vnoise(p); p=FBM_M*p; a*=0.5; } return v; }
float fbm5(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<5;i++){ v+=a*vnoise(p); p=FBM_M*p; a*=0.5; } return v; }
`

/** Shoreline — must match shore() in terrain.ts */
export const shore = /* glsl */ `
float shoreX(float z){ return -6.0 + sin(z*0.012)*4.0 + sin(z*0.031+1.3)*1.5; }
`

/**
 * Atmosphere: sky colour as a function of direction, plus fog / ground mist.
 * Uniforms are shared by reference between every custom material.
 */
export const atmosphere = /* glsl */ `
uniform vec3 uSunDir;     // visual sun (very low, on the horizon)
uniform vec3 uLightDir;   // shading light (a bit higher, for relief)
uniform float uWarm;      // 0 cold dusk → 1 ember
uniform float uMist;      // ground mist strength
uniform float uTime;

vec3 srgb(vec3 c){ return pow(c, vec3(2.2)); }

vec3 sunColor(){ return mix(vec3(1.0, 0.52, 0.28), vec3(1.0, 0.34, 0.15), uWarm); }

vec3 skyColor(vec3 dir){
  dir = normalize(dir);
  float y = dir.y;
  float s = max(dot(dir, uSunDir), 0.0);
  vec3 zenith  = mix(srgb(vec3(0.045,0.095,0.108)), srgb(vec3(0.10,0.05,0.04)), uWarm*0.8);
  vec3 upper   = mix(srgb(vec3(0.16,0.26,0.285)),  srgb(vec3(0.30,0.15,0.10)), uWarm*0.8);
  vec3 hzCool  = srgb(vec3(0.50,0.56,0.57));
  vec3 hzWarm  = mix(srgb(vec3(0.95,0.64,0.45)), srgb(vec3(0.84,0.42,0.24)), uWarm);
  float az = pow(s, 7.0);
  vec3 horizon = mix(hzCool, hzWarm, clamp(az*1.2 + uWarm*0.5, 0.0, 1.0));
  float yy = max(y, 0.0);
  vec3 col = mix(horizon, upper, smoothstep(0.0, 0.22, yy));
  col = mix(col, zenith, smoothstep(0.18, 0.85, yy));
  // sun: disc + halo + broad glow
  vec3 sc = sunColor();
  float disc = smoothstep(0.99965, 0.99985, s);
  col += sc * (disc * 6.0 + pow(s, 900.0) * 2.5 + pow(s, 60.0) * 0.4 + pow(s, 10.0) * 0.1);
  return col;
}

vec3 applyFog(vec3 col, vec3 wpos, vec3 cam){
  vec3 v = wpos - cam;
  float dist = length(v);
  vec3 dir = v / dist;
  float fogAmt = 1.0 - exp(-dist * 0.0026);
  vec3 fc = skyColor(vec3(dir.x, max(dir.y, 0.0) * 0.25 + 0.002, dir.z));
  col = mix(col, fc, clamp(fogAmt, 0.0, 1.0));
  // ground hugging mist — the "brume"
  float h = exp(-max(wpos.y - 0.2, 0.0) * 0.45);
  float m = h * (1.0 - exp(-dist * 0.018)) * uMist;
  vec3 mistCol = mix(srgb(vec3(0.58,0.64,0.65)) * 0.5, srgb(vec3(0.85,0.55,0.40)) * 0.6, uWarm);
  col = mix(col, mistCol, clamp(m * 0.45, 0.0, 0.8));
  return col;
}
`
