/**
 * LES CORNEILLES — une petite bande perchée à la cime des épicéas.
 *
 * Elles se tiennent au sommet des arbres, tournent la tête, se secouent.
 * Si la souris s'approche de leurs arbres (ou si l'on clique près d'elles),
 * elles s'envolent d'un coup, tournent ensemble au-dessus de la lande, puis
 * se reposent sur d'autres cimes — toujours dans le champ de la caméra : la
 * bande accompagne le visiteur pendant la montée.
 */
import {
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Euler,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';

export function makeFlock({ land, trees, count = 12, isMobile, uniforms: TU }) {
  // un corvidé : corps à arête, queue, deux ailes digitées (avant = +z)
  const P = [
    0, 0.03, 0.3, -0.07, 0, 0.02, 0, 0.08, 0.04,
    0, 0.03, 0.3, 0, 0.08, 0.04, 0.07, 0, 0.02,
    -0.07, 0, 0.02, 0, 0.02, -0.24, 0, 0.08, 0.04,
    0, 0.08, 0.04, 0, 0.02, -0.24, 0.07, 0, 0.02,
    -0.07, 0.02, -0.2, 0.07, 0.02, -0.2, 0, 0.03, -0.42,
    0, 0.05, 0.12, -0.52, 0.04, -0.02, 0, 0.05, -0.12,
    0, 0.05, 0.12, 0, 0.05, -0.12, 0.52, 0.04, -0.02,
  ];
  const W = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1];
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(P, 3));
  geo.setAttribute('aWing', new Float32BufferAttribute(W, 1));
  const fly = new Float32Array(count * 2);
  const flyAttr = new InstancedBufferAttribute(fly, 2);
  flyAttr.setUsage(DynamicDrawUsage);
  geo.setAttribute('aFly', flyAttr);

  const material = new ShaderMaterial({
    side: DoubleSide,
    toneMapped: false,
    uniforms: {
      uTime: TU.uTime,
      uColor: { value: new Color('#0b0503') },
      uHorizon: TU.uHorizon,
      uFog: TU.uFog,
    },
    vertexShader: /* glsl */ `
      attribute float aWing;
      attribute vec2 aFly;
      uniform float uTime;
      uniform float uFog;
      varying float vFog;
      void main() {
        vec3 p = position;
        float f = aFly.x;
        // perchées, les ailes sont repliées le long du corps ; en vol, elles battent
        float flap = sin(uTime * 11.0 + aFly.y * 30.0);
        p.x *= mix(0.2, 1.0 - abs(flap) * 0.12 * aWing, f);
        p.y += aWing * flap * 0.3 * f;
        vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
        float d = distance(cameraPosition, w.xyz);
        vFog = 1.0 - exp(-pow(d / uFog, 2.2));
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform vec3 uHorizon;
      varying float vFog;
      void main() {
        gl_FragColor = vec4(mix(uColor, uHorizon, min(1.0, vFog + 0.06)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new InstancedMesh(geo, material, count);
  mesh.frustumCulled = false;
  // rangées sous le sol tant qu'elles n'ont pas choisi leurs arbres
  const hide = new Matrix4().makeTranslation(0, -200, 0);
  for (let i = 0; i < count; i++) mesh.setMatrixAt(i, hide);

  const { ground } = land;
  const birds = Array.from({ length: count }, (_, i) => ({
    pos: new Vector3(0, -50, 0),
    vel: new Vector3(),
    perch: new Vector3(),
    next: new Vector3(),
    form: new Vector3((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 5),
    yaw: Math.random() * Math.PI * 2,
    yawTo: 0,
    pitch: 0,
    roll: 0,
    fly: 0,
    idle: Math.random() * 3,
    flick: 0,
    landed: true,
    delay: 0,
    phase: i * 0.37,
  }));

  const flock = {
    mode: 'idle', // idle (pas encore posées) · perched · air · landing
    spot: new Vector3(),
    nextSpot: new Vector3(),
    trees: [],
    center: new Vector3(),
    theta: 0,
    timer: 0,
    unseen: 0,
    calm: 0,
  };

  const proj = new Vector3();
  const tmp = new Vector3();
  const seenFrom = (camera, p) => {
    proj.copy(p).project(camera);
    return proj.z < 1 && Math.abs(proj.x) < 0.88 && proj.y > -0.85 && proj.y < 0.75;
  };
  const clear = (a, b) => {
    for (let k = 1; k < 18; k++) {
      const t = k / 18;
      if (ground(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t) > a.y + (b.y - a.y) * t + 0.25) return false;
    }
    return true;
  };
  const top = (t, out) => out.set(t.x, t.y + t.h * 0.99, t.z);
  const okTree = (camera, t, avoid) => {
    const d = camera.position.distanceTo(top(t, tmp));
    if (d < 26 || d > (isMobile ? 150 : 110)) return false;
    if (avoid && Math.hypot(t.x - avoid.x, t.z - avoid.z) < 18) return false;
    if (!seenFrom(camera, tmp)) return false;
    // sur grand écran, le texte occupe la gauche : on se pose plutôt à droite
    if (!isMobile && proj.x < -0.25) return false;
    return clear(camera.position, tmp);
  };

  /** Quelques cimes voisines, visibles, loin de la menace. */
  const pick = (camera, avoid) => {
    const ok = [];
    for (let k = 0; k < trees.length && ok.length < 60; k++) {
      const t = trees[(k * 7919 + Math.floor(Math.random() * trees.length)) % trees.length];
      if (okTree(camera, t, avoid)) ok.push(t);
    }
    if (!ok.length) return null;
    // les plus proches d'abord : on les voit se poser
    ok.sort((a, b) => camera.position.distanceTo(top(a, tmp)) - camera.position.distanceTo(top(b, target)));
    const seed = ok[Math.floor(Math.random() * Math.min(5, ok.length))];
    const group = [seed];
    for (const t of trees) {
      if (group.length >= 5) break;
      if (t !== seed && Math.hypot(t.x - seed.x, t.z - seed.z) < 14 && okTree(camera, t, avoid)) group.push(t);
    }
    return group;
  };

  // les places de chaque oiseau : la pointe, puis les branches hautes
  const perchesFor = (group) => {
    const pts = [];
    group.forEach((t, k) => {
      pts.push(new Vector3(t.x, t.y + t.h * 0.985, t.z));
      for (let j = 0; j < 3; j++) {
        const hf = 0.8 + Math.random() * 0.12;
        const a = Math.random() * Math.PI * 2;
        const rr = t.r * Math.pow(1 - hf, 0.95) * 0.85;
        pts.push(new Vector3(t.x + Math.cos(a) * rr, t.y + t.h * hf + 0.05, t.z + Math.sin(a) * rr));
      }
      if (k === 0) pts.push(new Vector3(t.x, t.y + t.h * 0.94, t.z));
    });
    return pts;
  };
  const assign = (group, key) => {
    const pts = perchesFor(group);
    const c = new Vector3();
    birds.forEach((b, i) => {
      b[key].copy(pts[(i * 3) % pts.length]);
      c.add(b[key]);
    });
    return c.multiplyScalar(1 / count);
  };

  const settle = (group) => {
    flock.spot.copy(assign(group, 'perch'));
    flock.mode = 'perched';
    flock.unseen = 0;
    flock.calm = 0;
    birds.forEach((b) => {
      b.pos.copy(b.perch);
      b.vel.set(0, 0, 0);
      b.fly = 0;
      b.landed = true;
    });
  };

  /** Envol : vers d'autres cimes, en passant par un grand cercle au-dessus de la lande. */
  const takeOff = (camera, threat, calm) => {
    if (flock.mode !== 'perched') return false;
    const group = pick(camera, threat || flock.spot);
    if (group) flock.nextSpot.copy(assign(group, 'next'));
    else {
      flock.nextSpot.copy(flock.spot);
      birds.forEach((b) => b.next.copy(b.perch));
    }
    flock.mode = 'air';
    flock.timer = calm ? 2.8 : 5.5 + Math.random() * 3;
    flock.theta = Math.random() * Math.PI * 2;
    flock.center.lerpVectors(flock.spot, flock.nextSpot, 0.5);
    flock.center.y = Math.max(flock.spot.y, flock.nextSpot.y) + 6 + Math.random() * 4;
    birds.forEach((b, i) => {
      b.landed = false;
      const ax = threat ? b.pos.x - threat.x : Math.random() - 0.5;
      const az = threat ? b.pos.z - threat.z : Math.random() - 0.5;
      const l = Math.hypot(ax, az) || 1;
      // chacune réagit avec un léger retard : la bande « éclate » puis se reforme
      b.delay = (i / count) * 0.3 + Math.random() * 0.15;
      b.vel.set((ax / l) * 5, 4 + Math.random() * 3, (az / l) * 5);
    });
    return true;
  };

  const m = new Matrix4();
  const q = new Quaternion();
  const e = new Euler(0, 0, 0, 'YXZ');
  const UP = new Vector3(0, 1, 0);
  const scl = new Vector3().setScalar(isMobile ? 1.5 : 1.25);
  const target = new Vector3();
  const leader = new Vector3();
  let flew = 0;

  return {
    mesh,
    get mode() {
      return flock.mode;
    },
    get spot() {
      return flock.mode === 'idle' ? null : flock.spot;
    },
    /** Approche de la souris (ou clic) : la bande décolle si la menace est assez proche. */
    startle(camera, p, radius) {
      if (flock.mode !== 'perched' || !p) return false;
      if (Math.hypot(p.x - flock.spot.x, p.z - flock.spot.z) > radius) return false;
      const went = takeOff(camera, p, false);
      if (went) flew = 1;
      return went;
    },
    update({ dt, time, camera, color, ready }) {
      material.uniforms.uColor.value.copy(color);
      if (flock.mode === 'idle') {
        if (!ready) return;
        const g = pick(camera, null);
        if (!g) return;
        settle(g);
      }
      const sdt = Math.min(dt, 1 / 30);

      // perchées trop longtemps hors du cadre : elles rejoignent le visiteur
      if (flock.mode === 'perched') {
        flock.unseen = seenFrom(camera, flock.spot) ? 0 : flock.unseen + dt;
        flock.calm += dt;
        if (flock.unseen > 5 || flock.calm > 45) {
          if (!takeOff(camera, null, true)) flock.calm = 25;
        }
      }

      if (flock.mode === 'air') {
        flock.timer -= dt;
        flock.theta += dt * 0.75;
        if (flock.timer <= 0) flock.mode = 'landing';
      }
      leader.set(
        flock.center.x + Math.cos(flock.theta) * 11,
        flock.center.y + Math.sin(flock.theta * 1.7) * 2.2,
        flock.center.z + Math.sin(flock.theta) * 8
      );

      let down = 0;
      birds.forEach((b, i) => {
        if (b.landed) {
          // perchées : elles tournent la tête, se secouent de temps en temps
          b.idle -= dt;
          if (b.idle <= 0) {
            b.idle = 1 + Math.random() * 4;
            b.yawTo = b.yaw + (Math.random() - 0.5) * 2.2;
            if (Math.random() < 0.25) b.flick = 0.6;
          }
          b.yaw += (b.yawTo - b.yaw) * (1 - Math.exp(-dt * 6));
          b.flick = Math.max(0, b.flick - dt);
          b.pitch = Math.sin(time * 1.3 + i) * 0.06;
          b.roll = 0;
          b.pos.copy(b.perch);
          b.fly += ((b.flick > 0 ? 0.55 : 0) - b.fly) * (1 - Math.exp(-dt * 10));
          down++;
        } else if (b.delay > 0) {
          b.delay -= dt;
        } else {
          const landing = flock.mode === 'landing';
          if (landing) target.copy(b.next);
          else target.copy(leader).add(tmp.copy(b.form).applyAxisAngle(UP, flock.theta * 0.5));
          const k = landing ? 2.6 : 2.2;
          const c = landing ? 2.4 : 1.4;
          const ax = (target.x - b.pos.x) * k - b.vel.x * c;
          const ay = (target.y - b.pos.y) * k - b.vel.y * c + (landing ? 0 : Math.sin(time * 3 + i) * 1.5);
          const az = (target.z - b.pos.z) * k - b.vel.z * c;
          const yaw0 = Math.atan2(b.vel.x, b.vel.z);
          b.vel.x += ax * sdt;
          b.vel.y += ay * sdt;
          b.vel.z += az * sdt;
          const sp = b.vel.length();
          if (sp > 15) b.vel.multiplyScalar(15 / sp);
          b.pos.addScaledVector(b.vel, sdt);
          const g = ground(b.pos.x, b.pos.z);
          if (b.pos.y < g + 0.3) b.pos.y = g + 0.3;
          b.fly += (1 - b.fly) * (1 - Math.exp(-dt * 12));
          if (sp > 0.6) {
            const yaw1 = Math.atan2(b.vel.x, b.vel.z);
            let dy = yaw1 - yaw0;
            if (dy > Math.PI) dy -= Math.PI * 2;
            if (dy < -Math.PI) dy += Math.PI * 2;
            b.yaw = yaw1;
            b.yawTo = yaw1;
            b.pitch = -Math.asin(Math.max(-1, Math.min(1, b.vel.y / sp))) * 0.6;
            b.roll += (Math.max(-0.7, Math.min(0.7, (-dy / Math.max(sdt, 1e-3)) * 0.25)) - b.roll) * (1 - Math.exp(-dt * 6));
          }
          if (landing && b.pos.distanceTo(target) < 0.3) {
            b.landed = true;
            b.perch.copy(target);
            b.vel.set(0, 0, 0);
            b.idle = 0.5 + Math.random() * 2;
          }
        }
        fly[i * 2] = b.fly;
        fly[i * 2 + 1] = b.phase;
        e.set(b.pitch, b.yaw, b.roll);
        q.setFromEuler(e);
        m.compose(b.pos, q, scl);
        mesh.setMatrixAt(i, m);
      });
      if (flock.mode === 'landing' && down === count) {
        flock.spot.copy(flock.nextSpot);
        flock.mode = 'perched';
        flock.unseen = 0;
        flock.calm = 0;
      }
      mesh.instanceMatrix.needsUpdate = true;
      flyAttr.needsUpdate = true;
    },
    /** 1 à l'instant de l'envol (pour le son), sinon 0. */
    takeFlew() {
      const f = flew;
      flew = 0;
      return f;
    },
  };
}
