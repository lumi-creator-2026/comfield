import * as THREE from 'three'
import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import { useStore, getState, setState } from '../lib/store'
import { TABLES, seatFor, viewFor } from '../data/tables'
import { EYE, STREET_CAM, INSIDE_START, BAR_VIEW, DOOR, TOUR, canStand } from './world'
import { input, focus } from './input'

// Directeur de caméra : transitions cinématographiques (GSAP) + déplacement libre.
// Les transitions restent fidèles au temps réel même si l'appareil rame
gsap.ticker.lagSmoothing(0)

const v = new THREE.Vector3()
const fwd = new THREE.Vector3()
const right = new THREE.Vector3()
const euler = new THREE.Euler(0, 0, 0, 'YXZ')

const tourPos = new THREE.CatmullRomCurve3(TOUR.map((p) => new THREE.Vector3(...p.pos)), true, 'centripetal')
const tourLook = new THREE.CatmullRomCurve3(TOUR.map((p) => new THREE.Vector3(...p.look)), true, 'centripetal')

export default function CameraRig() {
  const { camera, gl, size } = useThree()
  const phase = useStore((s) => s.phase)
  const focusTable = useStore((s) => s.focusTable)

  const r = useRef({
    mode: 'street',
    pos: new THREE.Vector3(...STREET_CAM.pos),
    look: new THREE.Vector3(...STREET_CAM.look),
    yaw: 0,
    pitch: 0,
    baseYaw: 0,
    basePitch: 0,
    tour: { p: 0 },
    tl: null,
    vel: new THREE.Vector2(),
    bob: 0,
    lastNear: null,
  })

  // Recul de la caméra de rue selon le format d'écran (toute la façade reste visible en portrait)
  if (typeof window !== 'undefined' && window.__ttt) window.__ttt.camera = camera
  const streetZ = size.width / size.height < 0.8 ? 17 : size.width / size.height < 1.2 ? 14 : STREET_CAM.pos[2]

  // ——— helpers ———
  function currentLook(dist = 3) {
    camera.getWorldDirection(v)
    return camera.position.clone().addScaledVector(v, dist)
  }
  function kill() {
    r.current.tl?.kill()
    r.current.tl = null
  }
  function syncYawPitch() {
    euler.setFromQuaternion(camera.quaternion, 'YXZ')
    r.current.yaw = euler.y
    r.current.pitch = euler.x
  }
  // Anime la caméra le long d'une suite d'étapes [{pos, look, d, ease}]
  function travel(steps, onDone) {
    kill()
    const s = r.current
    s.mode = 'anim'
    s.pos.copy(camera.position)
    s.look.copy(currentLook())
    const tl = gsap.timeline({ onComplete: onDone })
    steps.forEach((st) => {
      tl.to(s.pos, { x: st.pos[0], y: st.pos[1], z: st.pos[2], duration: st.d, ease: st.ease || 'power2.inOut' }, st.at ?? '>')
      tl.to(s.look, { x: st.look[0], y: st.look[1], z: st.look[2], duration: st.d, ease: st.ease || 'power2.inOut' }, '<')
      if (st.call) tl.call(st.call, null, st.callAt != null ? `<${st.callAt}` : '<')
    })
    s.tl = tl
  }

  // ——— réactions aux changements de phase ———
  useEffect(() => {
    const s = r.current
    const prev = s.prevPhase
    s.prevPhase = phase
    if (phase === 'loading' || phase === 'street') {
      kill()
      s.mode = 'street'
      setState({ doorOpen: false })
      return
    }
    if (phase === 'entering') {
      travel(
        [
          { pos: [DOOR.x + 0.25, 1.62, 4.2], look: [DOOR.x, 1.5, 0], d: 2.8, ease: 'power2.inOut' },
          { pos: [DOOR.x + 0.1, 1.62, 1.2], look: [DOOR.x, 1.45, -2], d: 2.0, ease: 'power1.inOut', call: () => setState({ doorOpen: true }), callAt: 0.1 },
          { pos: [DOOR.x + 0.2, EYE, -0.9], look: [DOOR.x + 0.4, 1.5, -4], d: 1.8, ease: 'power1.inOut' },
          { pos: INSIDE_START.pos, look: INSIDE_START.look, d: 1.8, ease: 'power2.out', call: () => setState({ doorOpen: false }), callAt: 0.6 },
        ],
        () => setState({ phase: 'inside' })
      )
      return
    }
    if (phase === 'inside') {
      if (prev === 'table' || prev === 'seated' || prev === 'bar') {
        // on se relève et on revient dans l'allée
        const t = TABLES.find((x) => x.id === getState().focusTable)
        let stand = [camera.position.x, EYE, camera.position.z]
        if (prev === 'bar') stand = [-1.4, EYE, -7.4]
        else if (t) {
          const candidates = [[t.x - 1.6, t.z + 0.4], [t.x, t.z + 1.6], [t.x + 1.7, t.z + 0.6], [t.x - 1.2, t.z + 1.4], [0, t.z + 1.8]]
          const ok = candidates.find(([x, z]) => canStand(x, z)) || [0, t.z]
          stand = [ok[0], EYE, ok[1]]
        }
        const look = currentLook(3)
        look.y = 1.4
        travel([{ pos: stand, look: [look.x, look.y, look.z], d: 1.4 }], () => {
          syncYawPitch()
          s.mode = 'free'
        })
        setState({ focusTable: null, nearby: null })
      } else {
        kill()
        syncYawPitch()
        s.mode = 'free'
      }
      return
    }
    if (phase === 'table' && focusTable) {
      const t = TABLES.find((x) => x.id === focusTable)
      const vw = viewFor(t)
      let pos = vw.pos
      let look = vw.look
      if (size.width / size.height < 0.9) {
        // portrait : on recule et on cadre la table dans la moitié haute (la fiche occupe le bas)
        pos = [t.x + (vw.pos[0] - t.x) * 1.35, vw.pos[1] + 0.9, t.z + (vw.pos[2] - t.z) * 1.35]
        look = [vw.look[0], vw.look[1] - 1.1, vw.look[2]]
      }
      focus.target.set(t.x, 0.78, t.z)
      travel([{ pos, look, d: 1.8 }], () => (s.mode = 'hold'))
      return
    }
    if (phase === 'seated' && focusTable) {
      const t = TABLES.find((x) => x.id === focusTable)
      const st = seatFor(t)
      const approach = [st.pos[0] + (st.pos[0] - t.x) * 0.5, EYE, st.pos[2] + (st.pos[2] - t.z) * 0.5]
      focus.target.set(...st.look)
      travel(
        [
          { pos: approach, look: [st.look[0], 1.1, st.look[2]], d: 1.3, ease: 'power2.inOut' },
          { pos: st.pos, look: st.look, d: 1.6, ease: 'power3.inOut' },
        ],
        () => {
          syncYawPitch()
          s.baseYaw = s.yaw
          s.basePitch = s.pitch
          s.mode = 'seated'
          setTimeout(() => getState().phase === 'seated' && setState({ menuOpen: 'restaurant' }), 350)
        }
      )
      return
    }
    if (phase === 'bar') {
      focus.target.set(...BAR_VIEW.look)
      travel([{ pos: BAR_VIEW.pos, look: BAR_VIEW.look, d: 2.0 }], () => {
        syncYawPitch()
        s.baseYaw = s.yaw
        s.basePitch = s.pitch
        s.mode = 'seated'
        setTimeout(() => getState().phase === 'bar' && setState({ menuOpen: 'bar' }), 300)
      })
      return
    }
    if (phase === 'tour') {
      // rejoindre le point le plus proche du circuit puis le parcourir en boucle
      let best = 0
      let bd = Infinity
      for (let i = 0; i < 200; i++) {
        const d = tourPos.getPointAt(i / 200).distanceTo(camera.position)
        if (d < bd) (bd = d), (best = i / 200)
      }
      s.tour.p = best
      const p0 = tourPos.getPointAt(best)
      const l0 = tourLook.getPointAt(best)
      travel([{ pos: p0.toArray(), look: l0.toArray(), d: Math.min(2.5, 0.6 + bd * 0.5) }], () => {
        s.mode = 'tour'
        const tl = gsap.to(s.tour, { p: '+=1', duration: 70, ease: 'none', repeat: -1 })
        s.tl = tl
      })
      input.interacted = 0
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, focusTable])

  // ——— entrées : clavier, glisser pour regarder, molette ———
  useEffect(() => {
    const el = gl.domElement
    let down = null
    const onDown = (e) => {
      down = { x: e.clientX, y: e.clientY, id: e.pointerId }
    }
    const onMove = (e) => {
      if (!down || e.pointerId !== down.id) {
        input.pointer = { x: e.clientX / window.innerWidth, y: e.clientY / window.innerHeight }
        return
      }
      const k = e.pointerType === 'touch' ? 0.006 : 0.0035
      input.look.dx += (e.clientX - down.x) * k
      input.look.dy += (e.clientY - down.y) * k
      down.x = e.clientX
      down.y = e.clientY
      input.interacted = performance.now()
    }
    const onUp = () => (down = null)
    const onKey = (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return
      const codes = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft']
      if (!codes.includes(e.code)) return
      if (e.type === 'keydown') {
        input.keys.add(e.code)
        input.interacted = performance.now()
        if (e.code.startsWith('Arrow')) e.preventDefault()
      } else input.keys.delete(e.code)
    }
    const onWheel = (e) => {
      input.wheel += Math.sign(e.deltaY) * -0.6
      input.interacted = performance.now()
    }
    const onBlur = () => input.keys.clear()
    el.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onKey)
    window.addEventListener('blur', onBlur)
    el.addEventListener('wheel', onWheel, { passive: true })
    return () => {
      el.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onKey)
      window.removeEventListener('blur', onBlur)
      el.removeEventListener('wheel', onWheel)
    }
  }, [gl])

  // ——— boucle ———
  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const s = r.current
    const t = state.clock.elapsedTime
    const ph = getState().phase

    if (s.mode === 'street') {
      const p = input.pointer || { x: 0.5, y: 0.5 }
      const tx = STREET_CAM.pos[0] + Math.sin(t * 0.11) * 0.9 + (p.x - 0.5) * 0.8
      const ty = STREET_CAM.pos[1] + Math.sin(t * 0.17) * 0.12 - (p.y - 0.5) * 0.3
      const tz = streetZ + Math.sin(t * 0.07) * 0.5
      camera.position.x = THREE.MathUtils.damp(camera.position.x, tx, 1.5, dt)
      camera.position.y = THREE.MathUtils.damp(camera.position.y, ty, 1.5, dt)
      camera.position.z = THREE.MathUtils.damp(camera.position.z, tz, 1.5, dt)
      camera.lookAt(STREET_CAM.look[0] + Math.sin(t * 0.09) * 0.3, STREET_CAM.look[1], STREET_CAM.look[2])
      focus.target.set(0, 2.5, 0)
      input.look.dx = input.look.dy = 0
      return
    }

    if (s.mode === 'anim' || s.mode === 'hold') {
      // léger souffle de caméra, même pendant les transitions
      camera.position.set(s.pos.x + Math.sin(t * 0.6) * 0.012, s.pos.y + Math.sin(t * 0.9) * 0.01, s.pos.z)
      camera.lookAt(s.look)
      input.look.dx = input.look.dy = 0
      input.wheel = 0
      return
    }

    if (s.mode === 'tour') {
      if (input.interacted && performance.now() - input.interacted < 200) {
        kill()
        syncYawPitch()
        s.mode = 'free'
        setState({ phase: 'inside' })
        return
      }
      const p = ((s.tour.p % 1) + 1) % 1
      tourPos.getPointAt(p, v)
      camera.position.set(v.x, v.y + Math.sin(t * 1.6) * 0.008, v.z)
      tourLook.getPointAt(p, v)
      camera.lookAt(v)
      focus.target.copy(v)
      input.look.dx = input.look.dy = 0
      nearby(camera, s)
      return
    }

    if (s.mode === 'seated') {
      // regard limité autour de la direction d'assise
      s.yaw = THREE.MathUtils.clamp(s.yaw - input.look.dx, s.baseYaw - 0.9, s.baseYaw + 0.9)
      s.pitch = THREE.MathUtils.clamp(s.pitch - input.look.dy, s.basePitch - 0.4, s.basePitch + 0.45)
      input.look.dx = input.look.dy = 0
      input.wheel = 0
      euler.set(s.pitch + Math.sin(t * 0.8) * 0.003, s.yaw + Math.sin(t * 0.5) * 0.004, 0, 'YXZ')
      camera.quaternion.setFromEuler(euler)
      return
    }

    // ——— mode libre ———
    if (s.mode === 'free' && (ph === 'inside')) {
      s.yaw -= input.look.dx
      s.pitch = THREE.MathUtils.clamp(s.pitch - input.look.dy, -1.1, 1.0)
      input.look.dx = input.look.dy = 0

      const k = input.keys
      let mf = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0)
      let ms = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0)
      // flèches gauche/droite : tourner la tête
      s.yaw += ((k.has('ArrowLeft') ? 1 : 0) - (k.has('ArrowRight') ? 1 : 0)) * dt * 1.6
      mf += input.move.y
      ms += input.move.x
      if (input.wheel) {
        mf += THREE.MathUtils.clamp(input.wheel, -1, 1)
        input.wheel = THREE.MathUtils.damp(input.wheel, 0, 6, dt)
        if (Math.abs(input.wheel) < 0.02) input.wheel = 0
      }
      const speed = k.has('ShiftLeft') ? 3.2 : 1.9
      fwd.set(-Math.sin(s.yaw), 0, -Math.cos(s.yaw))
      right.set(Math.cos(s.yaw), 0, -Math.sin(s.yaw))
      const tx = (fwd.x * mf + right.x * ms) * speed
      const tz = (fwd.z * mf + right.z * ms) * speed
      s.vel.x = THREE.MathUtils.damp(s.vel.x, tx, 8, dt)
      s.vel.y = THREE.MathUtils.damp(s.vel.y, tz, 8, dt)
      const nx = camera.position.x + s.vel.x * dt
      const nz = camera.position.z + s.vel.y * dt
      // glissement le long des obstacles
      if (canStand(nx, camera.position.z)) camera.position.x = nx
      else s.vel.x = 0
      if (canStand(camera.position.x, nz)) camera.position.z = nz
      else s.vel.y = 0
      const moving = Math.hypot(s.vel.x, s.vel.y)
      s.bob += moving * dt * 5.5
      camera.position.y = THREE.MathUtils.damp(camera.position.y, EYE + Math.sin(s.bob) * 0.018 * Math.min(1, moving), 10, dt)
      euler.set(s.pitch + Math.sin(t * 0.7) * 0.002, s.yaw, Math.sin(s.bob * 0.5) * 0.003 * Math.min(1, moving), 'YXZ')
      camera.quaternion.setFromEuler(euler)
      camera.getWorldDirection(v)
      focus.target.copy(camera.position).addScaledVector(v, 3)
      nearby(camera, s)
    }
  })

  return null
}

// Détection de proximité : table ou bar devant soi
function nearby(camera, s) {
  camera.getWorldDirection(v)
  let best = null
  let bestScore = Infinity
  for (const t of TABLES) {
    const dx = t.x - camera.position.x
    const dz = t.z - camera.position.z
    const d = Math.hypot(dx, dz)
    const reach = t.shape === 'long' ? 3.2 : 2.3
    if (d > reach) continue
    const dot = (dx * v.x + dz * v.z) / (d || 1)
    if (dot < 0.35) continue
    const score = d - dot
    if (score < bestScore) (bestScore = score), (best = { kind: 'table', id: t.id })
  }
  const bx = -2.8 - camera.position.x
  const inBarZone = camera.position.z < -3.4 && camera.position.z > -12.4 && camera.position.x < -0.2
  if (inBarZone && v.x < -0.35 && Math.abs(bx) < 2.8 && (!best || Math.abs(bx) < bestScore)) best = { kind: 'bar', id: 'bar' }
  const key = best ? best.kind + best.id : null
  if (key !== s.lastNear) {
    s.lastNear = key
    setState({ nearby: best })
  }
}
