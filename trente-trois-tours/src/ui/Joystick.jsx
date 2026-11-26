import { useRef, useState } from 'react'
import { input } from '../experience/input'

// Joystick virtuel (mobile) : glisser pour avancer, le reste de l'écran sert à regarder
export default function Joystick() {
  const base = useRef()
  const [k, setK] = useState({ x: 0, y: 0 })
  const id = useRef(null)
  const update = (e) => {
    const r = base.current.getBoundingClientRect()
    let x = e.clientX - (r.left + r.width / 2)
    let y = e.clientY - (r.top + r.height / 2)
    const max = r.width / 2 - 12
    const d = Math.hypot(x, y)
    if (d > max) (x *= max / d), (y *= max / d)
    setK({ x, y })
    input.move.x = x / max
    input.move.y = -y / max
    input.interacted = performance.now()
  }
  const end = () => {
    id.current = null
    setK({ x: 0, y: 0 })
    input.move.x = input.move.y = 0
  }
  return (
    <div
      ref={base}
      className="joy"
      aria-label="Joystick de déplacement"
      onPointerDown={(e) => {
        id.current = e.pointerId
        e.currentTarget.setPointerCapture(e.pointerId)
        update(e)
      }}
      onPointerMove={(e) => e.pointerId === id.current && update(e)}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div className="knob" style={{ transform: `translate(${k.x}px, ${k.y}px)` }} />
    </div>
  )
}
