/**
 * LA LUMIÈRE DANS LA BRUME — des rayons de soleil volumétriques.
 *
 * Le soleil bas de l'aube passe entre les épicéas et au ras des crêtes : dans
 * l'air humide, ses faisceaux deviennent visibles. Pour le savoir, on calcule
 * une fois une « hauteur d'ombre » pour chaque point du paysage : au-dessous,
 * l'air est dans l'ombre (d'une crête ou d'un arbre), au-dessus il est au
 * soleil. Chaque pixel parcourt ensuite l'air entre l'œil et ce qu'il voit et
 * additionne la lumière diffusée là où l'air est éclairé (plus forte quand on
 * regarde vers le soleil). La brume dérive : les rayons respirent.
 *
 * S'y ajoutent des poussières en suspension, juste devant la caméra, qui
 * scintillent quand elles traversent un rayon.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  ClampToEdgeWrapping,
  DataTexture,
  DynamicDrawUsage,
  FramebufferTexture,
  LinearFilter,
  Matrix4,
  Mesh,
  OrthographicCamera,
  Points,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderTarget,
} from 'three';
import { GLSL_NOISE } from './nature.js';
import { sunDir, SUN_AZ, LOW_EL, HIGH_EL } from './sky.js';

const MAXH = 64; // hauteur d'ombre maximale codée (unités 3D)

/** Le calcul des rayons, à inclure dans un shader de fragment (uShMix, uSunCol, uSunInt, uSkySun, uTime déclarés ailleurs). */
export const glslShafts = (steps, size) => /* glsl */ `
uniform sampler2D uShadowH;
uniform float uVol;
float shadowHeight(vec2 xz) {
  vec2 s = texture2D(uShadowH, xz / ${size.toFixed(1)} + 0.5).rg;
  return mix(s.r, s.g, uShMix) * ${MAXH.toFixed(1)};
}
// lumière du soleil diffusée par l'air éclairé, entre l'œil et le point W
vec3 shafts(vec3 W, float dist) {
  ${
    steps > 0
      ? `
  if (uVol <= 0.001) return vec3(0.0);
  vec3 ro = cameraPosition;
  vec3 rd = (W - ro) / dist;
  float L = min(dist, 230.0);
  // décalage propre à chaque pixel (bruit à gradient entrelacé) : pas de marches visibles
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float acc = 0.0;
  float wsum = 0.0;
  for (int i = 0; i < ${steps}; i++) {
    // échantillons serrés près de l'œil (là où les rayons sont fins et nets), espacés au loin
    float u = (float(i) + j) / ${steps.toFixed(1)};
    float t = L * u * u;
    // la brume éteint la lumière diffusée au loin : les rayons proches dominent (et se détachent)
    float w = 2.0 * u * exp(-t * 0.02);
    vec3 p = ro + rd * t;
    float lit = smoothstep(-0.45, 0.45, p.y - shadowHeight(p.xz));
    // brume : plus dense près du sol, en nappes qui dérivent lentement
    float mist = 0.55 + vnoise(p.xz * 0.045 + uTime * vec2(0.035, 0.012)) * 0.9 + vnoise(p.xz * 0.13 - uTime * vec2(0.02, 0.05)) * 0.45;
    float dens = (0.18 + exp(-0.11 * max(p.y, 0.0))) * max(mist, 0.05);
    acc += lit * dens * w;
    wsum += w;
  }
  acc /= max(wsum, 1e-3);
  float depth = 1.0 - exp(-L * 0.02);
  float c = dot(rd, uSkySun);
  float g = 0.76;
  float phase = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5) / 12.566;
  return uSunCol * uSunInt * acc * depth * (phase * 0.36 + 0.018) * uVol;`
      : 'return vec3(0.0);'
  }
}
`;

/**
 * Calcule la carte des hauteurs d'ombre (soleil bas, soleil haut) à partir du
 * relief et des couronnes d'arbres. Un seul balayage dans le sens du soleil.
 */
export async function makeLight({ land, trees, size, isMobile, uniforms: TU }) {
  const M = 256;
  const cell = size / M;
  const half = size / 2;
  const data = new Uint8Array(M * M * 4);
  const tex = new DataTexture(data, M, M, RGBAFormat);
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearFilter;
  tex.wrapS = tex.wrapT = ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  TU.uShadowH.value = tex;
  const enabled = !isMobile;
  TU.uVol.value = 0;
  let sh = null;

  if (enabled) {
    const breathe = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
    // relief + couronnes des arbres (des cônes)
    const H = new Float32Array(M * M);
    for (let j = 0; j < M; j++) {
      for (let i = 0; i < M; i++) H[j * M + i] = land.ground(-half + (i + 0.5) * cell, -half + (j + 0.5) * cell);
    }
    await breathe();
    for (const t of trees) {
      const i0 = Math.max(0, Math.floor((t.x - t.r + half) / cell));
      const i1 = Math.min(M - 1, Math.ceil((t.x + t.r + half) / cell));
      const j0 = Math.max(0, Math.floor((t.z - t.r + half) / cell));
      const j1 = Math.min(M - 1, Math.ceil((t.z + t.r + half) / cell));
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const d = Math.hypot(-half + (i + 0.5) * cell - t.x, -half + (j + 0.5) * cell - t.z);
          if (d > t.r) continue;
          const top = t.y + t.h - t.h * 0.88 * (d / t.r);
          if (top > H[j * M + i]) H[j * M + i] = top;
        }
      }
    }
    await breathe();
    // balayage : du côté du soleil vers l'autre ; l'ombre d'un point = max(son relief, l'ombre de l'amont − pente du soleil)
    const d0 = sunDir(SUN_AZ, 0);
    const dl = Math.hypot(d0[0], d0[2]);
    const dx = d0[0] / dl;
    const dz = d0[2] / dl;
    const order = new Uint32Array(M * M);
    const key = new Float32Array(M * M);
    for (let k = 0; k < M * M; k++) {
      order[k] = k;
      key[k] = -((k % M) * dx + Math.floor(k / M) * dz);
    }
    order.sort((a, b) => key[a] - key[b]);
    const step = 1.5;
    const ui = Math.round(dx * step);
    const uj = Math.round(dz * step);
    const uLen = Math.hypot(ui, uj) * cell;
    const sets = [LOW_EL, HIGH_EL].map((el) => Math.tan((el * Math.PI) / 180));
    sh = sets.map(() => new Float32Array(M * M));
    sets.forEach((tanEl, s) => {
      const out = sh[s];
      for (let n = 0; n < M * M; n++) {
        const k = order[n];
        const i = k % M;
        const j = (k - i) / M;
        const ii = i + ui;
        const jj = j + uj;
        let v = H[k];
        if (ii >= 0 && jj >= 0 && ii < M && jj < M) v = Math.max(v, out[jj * M + ii] - uLen * tanEl);
        out[k] = v;
      }
    });
    for (let k = 0; k < M * M; k++) {
      data[k * 4] = Math.min(255, Math.max(0, Math.round((sh[0][k] / MAXH) * 255)));
      data[k * 4 + 1] = Math.min(255, Math.max(0, Math.round((sh[1][k] / MAXH) * 255)));
      data[k * 4 + 3] = 255;
    }
    tex.needsUpdate = true;
  }
  const shadowAt = (x, z, mix) => {
    if (!sh) return -1;
    const i = Math.min(M - 1, Math.max(0, Math.floor((x + half) / cell)));
    const j = Math.min(M - 1, Math.max(0, Math.floor((z + half) / cell)));
    return sh[0][j * M + i] * (1 - mix) + sh[1][j * M + i] * mix;
  };

  /* ── Le ciel : des rayons aussi devant le ciel peint (un triangle plein écran, derrière tout) ── */
  const projInv = { value: new Matrix4() };
  const camWorld = { value: new Matrix4() };
  const skyGeo = new BufferGeometry();
  skyGeo.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const sky = new Mesh(
    skyGeo,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      premultipliedAlpha: true,
      toneMapped: false,
      uniforms: {
        uShadowH: TU.uShadowH,
        uVol: TU.uVol,
        uShMix: TU.uShMix,
        uSunCol: TU.uSunCol,
        uSunInt: TU.uSunInt,
        uSkySun: TU.uSkySun,
        uTime: TU.uTime,
        uProjInv: projInv,
        uCamWorld: camWorld,
      },
      vertexShader: /* glsl */ `
        varying vec2 vNdc;
        void main() {
          vNdc = position.xy;
          gl_Position = vec4(position.xy, 1.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uShMix;
        uniform vec3 uSunCol;
        uniform float uSunInt;
        uniform vec3 uSkySun;
        uniform float uTime;
        uniform mat4 uProjInv;
        uniform mat4 uCamWorld;
        varying vec2 vNdc;
        ${GLSL_NOISE}
        ${glslShafts(enabled ? 16 : 0, size)}
        void main() {
          vec4 v = uProjInv * vec4(vNdc, 1.0, 1.0);
          vec3 rd = normalize((uCamWorld * vec4(v.xyz / v.w, 0.0)).xyz);
          vec3 s = shafts(cameraPosition + rd * 230.0, 230.0);
          float a = clamp(dot(s, vec3(0.2126, 0.7152, 0.0722)) * 0.6, 0.0, 0.6);
          gl_FragColor = vec4(s, a);
          #include <colorspace_fragment>
        }`,
    })
  );
  sky.frustumCulled = false;
  sky.renderOrder = 20;
  sky.visible = enabled;

  /* ── Poussières en suspension devant la caméra ── */
  const P = enabled ? 280 : 0;
  const pos = new Float32Array(Math.max(P, 1) * 3);
  const glow = new Float32Array(Math.max(P, 1));
  const seed = new Float32Array(Math.max(P, 1));
  for (let i = 0; i < P; i++) seed[i] = Math.random();
  const mGeo = new BufferGeometry();
  const posAttr = new BufferAttribute(pos, 3).setUsage(DynamicDrawUsage);
  const glowAttr = new BufferAttribute(glow, 1).setUsage(DynamicDrawUsage);
  mGeo.setAttribute('position', posAttr);
  mGeo.setAttribute('aGlow', glowAttr);
  mGeo.setAttribute('aSeed', new BufferAttribute(seed, 1));
  const moteUniforms = { uDpr: { value: 1 }, uSunCol: TU.uSunCol };
  const motes = new Points(
    mGeo,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      premultipliedAlpha: true, // (alpha 0 : ajout pur, ONE + ONE)
      toneMapped: false,
      uniforms: moteUniforms,
      vertexShader: /* glsl */ `
        attribute float aGlow;
        attribute float aSeed;
        uniform float uDpr;
        varying float vA;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vA = aGlow;
          gl_PointSize = (1.2 + 2.2 * aSeed) * uDpr * clamp(9.0 / -mv.z, 0.5, 2.5);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunCol;
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(uSunCol * exp(-d * d * 4.0) * vA, 0.0);
        }`,
    })
  );
  motes.frustumCulled = false;
  motes.visible = P > 0;

  /* ── Les rayons « de cinéma » : depuis le soleil, ils passent derrière les silhouettes ── */
  // l'image rendue est recopiée ; chaque pixel remonte vers le soleil et compte le ciel libre sur son chemin
  const tri = new BufferGeometry();
  tri.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const ortho = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const rt = new WebGLRenderTarget(4, 4, { depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter });
  let copy = null;
  const sunUv = new Vector2();
  const bufSize = new Vector2();
  const IGN = 'fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))';
  const raysMat = new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { uScene: { value: null }, uSun: { value: sunUv }, uAspect: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uScene;
      uniform vec2 uSun;
      uniform float uAspect;
      varying vec2 vUv;
      void main() {
        vec2 stepv = (uSun - vUv) / 44.0;
        vec2 uv = vUv + stepv * ${IGN};
        float acc = 0.0;
        float ws = 0.0;
        float w = 1.0;
        for (int i = 0; i < 44; i++) {
          bool out_ = uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0;
          // hors de l'image, on suppose le ciel libre (le soleil est souvent juste hors champ)
          float sky = out_ ? 1.0 : 1.0 - texture2D(uScene, uv).a;
          float r = length((uv - uSun) * vec2(uAspect, 1.0));
          acc += sky * exp(-r * 5.5) * w;
          ws += w;
          w *= 0.975;
          uv += stepv;
        }
        gl_FragColor = vec4(vec3(acc / ws), 1.0);
      }`,
  });
  const compMat = new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    transparent: true,
    premultipliedAlpha: true,
    blending: AdditiveBlending,
    toneMapped: false,
    uniforms: { uRays: { value: rt.texture }, uScene: { value: null }, uSunCol: TU.uSunCol, uInt: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uRays;
      uniform sampler2D uScene;
      uniform vec3 uSunCol;
      uniform float uInt;
      varying vec2 vUv;
      void main() {
        float r = texture2D(uRays, vUv).r;
        float cover = texture2D(uScene, vUv).a;
        // sur le ciel peint, qui a déjà son halo, les rayons restent discrets
        vec3 c = uSunCol * r * uInt * 0.85 * mix(0.18, 1.0, cover);
        c += (${IGN} - 0.5) / 255.0;
        gl_FragColor = vec4(max(c, 0.0), dot(c, vec3(0.2126, 0.7152, 0.0722)) * 0.3);
        #include <colorspace_fragment>
      }`,
  });
  const raysScene = new Scene();
  raysScene.add(new Mesh(tri, raysMat));
  const compScene = new Scene();
  compScene.add(new Mesh(tri, compMat));
  raysScene.children[0].frustumCulled = false;
  compScene.children[0].frustumCulled = false;
  let raysInt = 0;
  const sunP = new Vector3();

  const tmp = new Vector3();
  const fwd = new Vector3();
  const sunV = new Vector3();
  const spawn = (i, camera, far) => {
    // dans le champ, entre 3 et 26 m devant la caméra
    const z = far ? 14 + Math.random() * 12 : 3 + Math.random() * 23;
    const x = (Math.random() - 0.5) * z * 1.3;
    const y = (Math.random() - 0.5) * z * 0.8;
    tmp.set(x, y, -z).applyMatrix4(camera.matrixWorld);
    pos[i * 3] = tmp.x;
    pos[i * 3 + 1] = Math.max(tmp.y, land.ground(tmp.x, tmp.z) + 0.3);
    pos[i * 3 + 2] = tmp.z;
  };
  let started = false;

  return {
    sky,
    motes,
    setDpr(d) {
      moteUniforms.uDpr.value = d;
    },
    /** Après le rendu de la scène : les rayons qui partent du soleil (à ajouter à l'image). */
    render(renderer, camera) {
      if (!enabled || raysInt < 0.01) return;
      sunP.copy(TU.uSkySun.value).multiplyScalar(600).add(camera.position).project(camera);
      if (sunP.z > 1) return;
      // soleil loin hors champ : les rayons s'effacent
      const off = Math.max(Math.abs(sunP.x), Math.abs(sunP.y));
      const fade = 1 - Math.min(1, Math.max(0, (off - 1.3) / 1.2));
      if (fade <= 0) return;
      renderer.getDrawingBufferSize(bufSize);
      if (!copy || copy.image.width !== bufSize.x || copy.image.height !== bufSize.y) {
        copy?.dispose();
        copy = new FramebufferTexture(bufSize.x, bufSize.y);
        copy.minFilter = copy.magFilter = LinearFilter;
        rt.setSize(Math.ceil(bufSize.x / 4), Math.ceil(bufSize.y / 4));
        raysMat.uniforms.uScene.value = copy;
        compMat.uniforms.uScene.value = copy;
      }
      renderer.copyFramebufferToTexture(copy);
      sunUv.set(sunP.x * 0.5 + 0.5, sunP.y * 0.5 + 0.5);
      raysMat.uniforms.uAspect.value = bufSize.x / bufSize.y;
      compMat.uniforms.uInt.value = raysInt * fade;
      const ac = renderer.autoClear;
      renderer.setRenderTarget(rt);
      renderer.autoClear = true;
      renderer.render(raysScene, ortho);
      renderer.setRenderTarget(null);
      renderer.autoClear = false;
      renderer.render(compScene, ortho);
      renderer.autoClear = ac;
    },
    /** Une image : matrices du ciel, intensité des rayons, poussières. */
    update({ dt, time, camera, intensity, shMix, wind }) {
      if (!enabled) return;
      TU.uVol.value = intensity;
      raysInt = intensity;
      projInv.value.copy(camera.projectionMatrixInverse);
      camWorld.value.copy(camera.matrixWorld);
      if (!P) return;
      camera.getWorldDirection(fwd);
      sunV.copy(TU.uSkySun.value);
      if (!started) {
        for (let i = 0; i < P; i++) spawn(i, camera, false);
        started = true;
      }
      const cp = camera.position;
      for (let i = 0; i < P; i++) {
        const k = i * 3;
        const sd = seed[i];
        // elles flottent, portées par l'air
        pos[k] += (Math.sin(time * 0.3 + sd * 40) * 0.08 + wind * 0.12) * dt;
        pos[k + 1] += Math.sin(time * 0.5 + sd * 17) * 0.06 * dt;
        pos[k + 2] += (Math.cos(time * 0.27 + sd * 23) * 0.08 - wind * 0.06) * dt;
        tmp.set(pos[k] - cp.x, pos[k + 1] - cp.y, pos[k + 2] - cp.z);
        const d = tmp.length();
        const ahead = tmp.dot(fwd);
        if (d > 28 || ahead < 2) {
          spawn(i, camera, ahead < 2 && d < 28 ? false : true);
          glow[i] = 0;
          continue;
        }
        // visibles seulement dans un rayon de soleil (et bien plus vers le soleil : diffusion vers l'avant)
        const lit = pos[k + 1] > shadowAt(pos[k], pos[k + 2], shMix) + 0.3 ? 1 : 0;
        const c = Math.max(0, tmp.divideScalar(d).dot(sunV));
        const tw = 0.6 + 0.4 * Math.sin(time * (1.5 + sd * 3) + sd * 60);
        const target = lit * (0.12 + 0.9 * c ** 6) * tw * intensity * Math.min(1, d / 4);
        glow[i] += (target - glow[i]) * (1 - Math.exp(-dt * 5));
      }
      posAttr.needsUpdate = true;
      glowAttr.needsUpdate = true;
    },
  };
}
