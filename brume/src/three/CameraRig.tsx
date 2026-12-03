import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CatmullRomCurve3, MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { world } from '../lib/store'
import { prefersReducedMotion } from '../lib/device'
import { gardenToWorld, SPOTS } from './House'
import { heightAt } from './terrain'

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

/** Share of the path used by the hero + manifesto drift before the passage begins. */
const PRE = 0.07

/**
 * The scroll drives the camera along one continuous path:
 * beach → dunes → garden → bath. The pointer adds a soft parallax.
 */
export function CameraRig() {
  const { camera, size } = useThree()
  const cur = useRef({ pos: new Vector3(0, 3, 40), look: new Vector3(0, 3, -150), px: 0, py: 0, init: false })

  const curves = useMemo(() => {
    const tub = gardenToWorld(SPOTS.tub[0], 0, SPOTS.tub[2])
    const house = gardenToWorld(1.6, 1.6, -4.6)
    const front = gardenToWorld(SPOTS.tub[0] + 0.4, 0, SPOTS.tub[2] + 11.5)
    const pos = new CatmullRomCurve3(
      [
        new Vector3(7, 3.0, 42),
        new Vector3(10, 3.4, 22),
        new Vector3(16, 4.2, -12),
        new Vector3(34, 5.2, -68),
        new Vector3(front.x - 4, 4.2, front.z + 10),
        new Vector3(front.x, 4.3, front.z),
      ],
      false,
      'centripetal',
    )
    const look = new CatmullRomCurve3(
      [
        new Vector3(-6, 0, -190),
        new Vector3(4, 0, -180),
        new Vector3(36, 0, -170),
        new Vector3(house.x, 0, house.z - 10),
        new Vector3(house.x, 0, house.z),
        new Vector3(tub.x, 0, tub.z),
      ],
      false,
      'centripetal',
    )
    return { pos, look, tub }
  }, [])

  const tmpP = useMemo(() => new Vector3(), [])
  const tmpL = useMemo(() => new Vector3(), [])
  const right = useMemo(() => new Vector3(), [])

  useFrame((_, dt) => {
    const cam = camera as PerspectiveCamera
    const portrait = size.width / size.height < 0.9
    const fov = portrait ? 62 : 40
    if (cam.fov !== fov) {
      cam.fov = fov
      cam.updateProjectionMatrix()
    }

    const t = MathUtils.clamp(PRE * (world.hero * 0.35 + world.manifesto * 0.65) + (1 - PRE) * ease(world.passage), 0, 1)
    curves.pos.getPointAt(t, tmpP)
    curves.look.getPointAt(t, tmpL)

    // Ritual: lean in towards the steam as the page heats up
    if (world.passage >= 1) {
      tmpP.lerp(curves.tub, world.heat * 0.22)
    }

    // Look height: keep the horizon at --horizon (58% from top) while looking at the sea,
    // then glide down towards the bath.
    const tanHalf = Math.tan((fov * Math.PI) / 360)
    const horizonNdc = 0.16
    const dist = tmpP.distanceTo(tmpL)
    const horizonLookY = tmpP.y + horizonNdc * tanHalf * dist
    const near = MathUtils.smoothstep(t, 0.55, 1)
    tmpL.y = MathUtils.lerp(horizonLookY, 0.6 + 2.0, near)

    // portrait: aim slightly towards the house so it stays in frame
    if (portrait) tmpL.x += 30 * (1 - near)

    tmpP.y = Math.max(tmpP.y, heightAt(tmpP.x, tmpP.z) + 1.7)

    const c = cur.current
    const k = prefersReducedMotion || !c.init ? 1 : 1 - Math.exp(-dt * 3.2)
    c.init = true
    c.pos.lerp(tmpP, k)
    c.look.lerp(tmpL, k)
    const kp = prefersReducedMotion ? 0 : 1 - Math.exp(-dt * 2.4)
    c.px += (world.pointer.x - c.px) * kp
    c.py += (world.pointer.y - c.py) * kp

    cam.position.copy(c.pos)
    right.set(1, 0, 0).applyQuaternion(cam.quaternion)
    cam.position.addScaledVector(right, c.px * 0.9)
    cam.position.y += c.py * 0.35
    cam.lookAt(c.look.x + c.px * 2.5, c.look.y + c.py * 1.2, c.look.z)

    // project the true horizon so the DOM line can follow it
    const pitch = Math.asin(MathUtils.clamp(new Vector3(0, 0, -1).applyQuaternion(cam.quaternion).y, -1, 1))
    world.horizon = 0.5 + (Math.tan(pitch) / tanHalf) * 0.5
  })
  return null
}
