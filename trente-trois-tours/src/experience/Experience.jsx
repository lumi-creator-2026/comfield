import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Stage } from './Stage'
import { SCENES, SPACES, TABLES, BOOKED_TONIGHT, pad, capacity } from './scenes'
import { MENU } from '../data/menu'
import { DRINKS } from '../data/drinks'
import { INFO } from '../data/info'
import { Badge } from '../components/Logo'
import { asset } from '../lib/asset'
import Reservation from '../components/Reservation'
import './experience.css'

const PRELOAD = ['rue', 'salle', 'veranda', 'terrasse', 'assis1', 'assis2']
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const isTouch = () => window.matchMedia('(pointer: coarse)').matches

export default function Experience({ onFail }) {
  const canvasRef = useRef(null)
  const stageRef = useRef(null)
  const res = useRef({})
  const hot = useRef({})
  const tourRef = useRef(null)
  const nearRef = useRef(null)

  const [progress, setProgress] = useState(0)
  const [ready, setReady] = useState(false)
  const [phase, setPhase] = useState('loading') // loading, rue, entering, explore, moving, table, seated, bar, tour
  const [scene, setScene] = useState('rue')
  const [tableId, setTableId] = useState(null)
  const [panel, setPanel] = useState(null) // menu | reserve | nav
  const [near, setNear] = useState(null)
  const [hint, setHint] = useState(false)
  const phaseRef = useRef(phase)
  phaseRef.current = phase
  const sceneRef = useRef(scene)
  sceneRef.current = scene

  const table = TABLES.find((t) => t.id === tableId)

  // ——— initialisation du moteur + préchargement ———
  useEffect(() => {
    // Si la 3D ne peut pas démarrer sur cet appareil, on bascule sur le site classique
    let failed = false
    const fail = (e) => {
      if (failed) return
      failed = true
      console.warn('Visite immersive indisponible :', e)
      onFail?.()
    }
    let stage
    try {
      stage = new Stage(canvasRef.current, { lowPower: isTouch() })
    } catch (e) {
      fail(e)
      return
    }
    stageRef.current = stage
    const canvas = canvasRef.current
    const lost = (e) => fail(e)
    canvas.addEventListener('webglcontextlost', lost)
    let done = 0
    const t0 = performance.now()
    const guard = setTimeout(() => done < PRELOAD.length && fail('chargement trop long'), 45000)
    Promise.all(
      PRELOAD.map((id) =>
        stage.load(SCENES[id]).then((r) => {
          res.current[id] = r
          setProgress(++done / PRELOAD.length)
          if (id === 'rue') {
            stage.show(r, { z: 0.25, y: -1 })
          }
        })
      )
    )
      .then(() => {
        clearTimeout(guard)
        const wait = Math.max(0, 2200 - (performance.now() - t0))
        setTimeout(() => setReady(true), wait)
      })
      .catch(fail)
    stage.onFrame = (t) => frame(t)
    return () => {
      clearTimeout(guard)
      canvas.removeEventListener('webglcontextlost', lost)
      stage.destroy()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Lever de rideau sur la façade
  useEffect(() => {
    if (!ready) return
    const st = stageRef.current
    setPhase('rue')
    st.tween(st, { fade: 0 }, 2.2, 'out')
    st.tween(st.layers[0].cam, { z: 0, y: -0.2 }, 7, 'inOut')
  }, [ready])

  // ——— boucle : léger mouvement de caméra + repères collés à la photo ———
  const frame = useCallback((t) => {
    const st = stageRef.current
    const L = st.layers[0]
    if (!L) return
    const ph = phaseRef.current
    if (ph === 'rue') {
      // respiration lente de la caméra dans la rue
      L.cam.x = Math.sin(t * 0.13) * 0.25
    }
    let best = null
    let bestD = Infinity
    for (const [key, el] of Object.entries(hot.current)) {
      if (!el) continue
      const [u, v] = el.dataset.uv.split(',').map(Number)
      const p = st.project(L, u, v)
      if (!p || st.layers[1]) {
        el.style.opacity = '0'
        continue
      }
      el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`
      const off = p.x < 8 || p.y < 70 || p.x > st.w - 8 || p.y > st.h - 70
      el.style.opacity = off ? '0' : ''
      el.style.visibility = off ? 'hidden' : ''
      const dx = (p.x - st.w / 2) / st.w
      const dy = (p.y - st.h / 2) / st.h
      const dd = Math.hypot(dx, dy * 0.8)
      if (dd < bestD) (bestD = dd), (best = key)
    }
    const n = ph === 'explore' && L.cam.z > 0.22 && bestD < 0.2 ? best : null
    if (n !== nearRef.current) {
      nearRef.current = n
      setNear(n)
    }
  }, [])

  // ——— helpers de caméra ———
  const panFor = (L, u, v) => {
    const st = stageRef.current
    const sa = st.w / st.h
    const ia = L.res.aspect
    const sx = (sa > ia ? 1 : sa / ia) / L.cam.os
    const sy = (sa > ia ? ia / sa : 1) / L.cam.os
    return {
      x: sx >= 0.999 ? 0 : clamp((u - 0.5) / (0.5 - sx / 2), -1, 1),
      y: sy >= 0.999 ? 0 : clamp((v - 0.5) / (0.5 - sy / 2), -1, 1),
    }
  }

  const stopTour = () => {
    if (tourRef.current) tourRef.current.cancel = true
    tourRef.current = null
  }

  const goScene = async (id, opts = {}) => {
    const st = stageRef.current
    setPhase('moving')
    setNear(null)
    await st.go(res.current[id], { cam: { z: 0, ...(SCENES[id].cam || {}), ...opts.cam }, through: opts.through, dur: opts.dur ?? 2.2, fromZ: opts.fromZ ?? 0.55 })
    setScene(id)
    setPhase(opts.then || 'explore')
  }

  // ——— actions du parcours ———
  const enter = async () => {
    if (phaseRef.current !== 'rue') return
    const st = stageRef.current
    setPhase('entering')
    const L = st.layers[0]
    const door = SCENES.rue.door
    await st.tween(L.cam, { fx: door[0], fy: door[1], ...panFor(L, door[0], door[1]), z: 0.45 }, 2.0, 'inOut')
    await goScene('salle', { through: door, fromZ: 0.75, dur: 2.6, cam: { z: 0, y: -0.05 } })
    setHint(true)
    setTimeout(() => setHint(false), 7000)
  }

  const viewTable = async (id) => {
    stopTour()
    const t = TABLES.find((x) => x.id === id)
    const st = stageRef.current
    setTableId(id)
    setPanel(null)
    if (t.scene !== sceneRef.current) await goScene(t.scene, { then: 'table' })
    setPhase('table')
    const L = st.layers[0]
    st.tween(L.cam, { fx: t.u, fy: t.v, ...panFor(L, t.u, t.v), z: 0.75 }, 1.8, 'inOut')
  }

  const sit = async () => {
    const t = table
    if (!t) return
    const st = stageRef.current
    setPhase('moving')
    await st.go(res.current[t.seat], { through: [t.u, t.v], fromZ: 0.7, dur: 2.4, cam: { z: 0.12, y: -0.6 } })
    // on s'assoit : le regard descend vers la table
    st.tween(st.layers[0].cam, { y: 0.35, z: 0 }, 2.2, 'inOut')
    setPhase('seated')
    setTimeout(() => setPanel((p) => p ?? 'menu'), 900)
  }

  const standUp = async () => {
    const t = table
    setPanel(null)
    await goScene(t?.scene || 'salle', { fromZ: 0.5, cam: { z: 0.15 } })
    setTableId(null)
  }

  const toBar = async () => {
    stopTour()
    const st = stageRef.current
    if (sceneRef.current !== 'salle') await goScene('salle')
    setPhase('moving')
    const L = st.layers[0]
    const b = SCENES.salle.bar
    await st.tween(L.cam, { fx: b[0], fy: b[1] - 0.06, ...panFor(L, b[0] + 0.1, b[1] + 0.04), z: 0.65 }, 2.4, 'inOut')
    setPhase('bar')
  }

  const leaveBar = () => {
    const st = stageRef.current
    setPhase('explore')
    st.tween(st.layers[0].cam, { z: 0.1, x: 0 }, 1.6, 'inOut')
  }

  const backToRoom = () => {
    const st = stageRef.current
    setTableId(null)
    setPhase('explore')
    st.tween(st.layers[0].cam, { z: 0.1 }, 1.4, 'inOut')
  }

  const cycleTable = (dir) => {
    const list = TABLES
    const i = list.findIndex((t) => t.id === tableId)
    viewTable(list[(i + dir + list.length) % list.length].id)
  }

  // ——— visite automatique ———
  const tour = async () => {
    if (tourRef.current) return stopTour()
    const st = stageRef.current
    const token = { cancel: false }
    tourRef.current = token
    setPhase('tour')
    const steps = [
      { scene: 'salle', moves: [{ x: -1, y: 0, z: 0.25, d: 6 }, { x: 1, y: 0.1, z: 0.45, d: 7 }, { x: 0, y: -0.2, z: 0.1, d: 5 }] },
      { scene: 'veranda', moves: [{ x: 0, y: 0, z: 0.5, d: 7 }, { x: 0.8, y: 0.2, z: 0.3, d: 6 }] },
      { scene: 'terrasse', moves: [{ x: 0, y: 0.4, z: 0.45, d: 7 }, { x: 0, y: -0.4, z: 0.05, d: 5 }] },
    ]
    while (!token.cancel) {
      for (const s of steps) {
        if (token.cancel) return
        if (sceneRef.current !== s.scene) {
          await st.go(res.current[s.scene], { cam: { z: 0, ...(SCENES[s.scene].cam || {}) }, dur: 2.6 })
          setScene(s.scene)
        }
        for (const m of s.moves) {
          if (token.cancel) return
          const L = st.layers[0]
          const c = st.centerUV(L)
          await st.tween(L.cam, { x: m.x, y: m.y, z: m.z, fx: c[0], fy: c[1] }, m.d, 'inOut')
        }
      }
    }
  }

  // ——— entrées : souris, glisser, molette, clavier, pincement ———
  useEffect(() => {
    const st = () => stageRef.current
    const ptrs = new Map()
    let pinch = 0
    const interact = () => {
      if (tourRef.current) {
        stopTour()
        st().stopTweens(st().layers[0]?.cam)
        setPhase('explore')
      }
    }
    const canLook = () => ['explore', 'tour', 'seated', 'bar'].includes(phaseRef.current)
    const move = (e) => {
      const s = st()
      if (!s) return
      if (e.pointerType === 'mouse') {
        s.mouse.tx = (e.clientX / window.innerWidth - 0.5) * 2
        s.mouse.ty = (e.clientY / window.innerHeight - 0.5) * 2
      }
      if (!ptrs.has(e.pointerId)) return
      const prev = ptrs.get(e.pointerId)
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (!canLook()) return
      const L = s.layers[0]
      if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()]
        const d = Math.hypot(a.x - b.x, a.y - b.y)
        if (pinch) zoomBy((d - pinch) * 0.004)
        pinch = d
        return
      }
      const k = e.pointerType === 'mouse' ? 2.2 : 2.8
      L.cam.x = clamp(L.cam.x - ((e.clientX - prev.x) / s.w) * k, -1, 1)
      L.cam.y = clamp(L.cam.y - ((e.clientY - prev.y) / s.h) * k, -1, 1)
      if (e.pointerType !== 'mouse') {
        s.mouse.tx = clamp(s.mouse.tx - (e.clientX - prev.x) / s.w, -1, 1)
      }
      interact()
    }
    const down = (e) => {
      if (e.target !== canvasRef.current) return
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY })
      pinch = 0
    }
    const up = (e) => {
      ptrs.delete(e.pointerId)
      pinch = 0
    }
    const zoomBy = (dz) => {
      const s = st()
      if (!['explore', 'tour'].includes(phaseRef.current)) return
      const L = s.layers[0]
      const c = s.centerUV(L)
      L.cam.z = clamp(L.cam.z + dz, 0, 0.75)
      // on avance là où l'on regarde
      L.cam.fx += (c[0] - L.cam.fx) * 0.25
      L.cam.fy += (c[1] - L.cam.fy) * 0.25
      interact()
    }
    const wheel = (e) => {
      if (e.target !== canvasRef.current) return
      zoomBy(-e.deltaY * 0.0012)
    }
    const keys = new Set()
    let raf
    const keyLoop = () => {
      raf = requestAnimationFrame(keyLoop)
      if (!keys.size || !canLook()) return
      const s = st()
      const L = s.layers[0]
      if (keys.has('KeyW') || keys.has('ArrowUp')) zoomBy(0.012)
      if (keys.has('KeyS') || keys.has('ArrowDown')) zoomBy(-0.012)
      if (keys.has('KeyA') || keys.has('ArrowLeft')) L.cam.x = clamp(L.cam.x - 0.015, -1, 1)
      if (keys.has('KeyD') || keys.has('ArrowRight')) L.cam.x = clamp(L.cam.x + 0.015, -1, 1)
    }
    keyLoop()
    const kd = (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        keys.add(e.code)
        if (e.code.startsWith('Arrow')) e.preventDefault()
        interact()
      }
      if (e.key === 'Enter' && phaseRef.current === 'rue') enter()
      if ((e.key === 'Enter' || e.code === 'KeyE') && phaseRef.current === 'explore' && nearRef.current) {
        const [kind, id] = nearRef.current.split(':')
        if (kind === 't') viewTable(Number(id))
        if (kind === 'bar') toBar()
      }
    }
    const ku = (e) => keys.delete(e.code)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerdown', down)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    window.addEventListener('wheel', wheel, { passive: true })
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup', ku)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('wheel', wheel)
      window.removeEventListener('keydown', kd)
      window.removeEventListener('keyup', ku)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Échap : revenir en arrière
  useEffect(() => {
    const k = (e) => {
      if (e.key !== 'Escape') return
      if (panel) return setPanel(null)
      if (phase === 'table') backToRoom()
      else if (phase === 'seated') standUp()
      else if (phase === 'bar') leaveBar()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })

  // ——— repères de la scène courante ———
  const hotspots = useMemo(() => {
    const s = SCENES[scene]
    if (!SPACES.includes(scene)) return []
    const list = TABLES.filter((t) => t.scene === scene).map((t) => ({ key: `t:${t.id}`, u: t.u, v: t.v, kind: 'table', t }))
    if (s.bar) list.push({ key: 'bar', u: s.bar[0], v: s.bar[1], kind: 'bar' })
    for (const x of s.exits || []) list.push({ key: `x:${x.to}`, u: x.u, v: x.v, kind: 'exit', x })
    return list
  }, [scene])

  const showHot = phase === 'explore' || phase === 'tour' || phase === 'table'
  const inside = ['explore', 'tour', 'moving', 'table', 'seated', 'bar'].includes(phase)

  return (
    <div className="xp">
      <canvas ref={canvasRef} className="xp-canvas" aria-label={`Photo : ${SCENES[scene]?.title || ''}`} />

      {/* repères */}
      <div className={`hots ${showHot ? '' : 'off'}`} aria-hidden={!showHot}>
        {hotspots.map((h) => {
          const booked = h.kind === 'table' && BOOKED_TONIGHT.has(h.t.id)
          const focus = phase === 'table' && h.kind === 'table' && h.t.id === tableId
          const dim = phase === 'table' && !focus
          return (
            <button
              key={h.key}
              ref={(el) => (hot.current[h.key] = el)}
              data-uv={`${h.u},${h.v}`}
              className={`hot ${h.kind} ${booked ? 'booked' : ''} ${near === h.key ? 'near' : ''} ${focus ? 'focus' : ''} ${dim ? 'dim' : ''}`}
              onClick={() => (h.kind === 'table' ? viewTable(h.t.id) : h.kind === 'bar' ? toBar() : goScene(h.x.to, { through: [h.u, h.v] }))}
              tabIndex={showHot && !dim ? 0 : -1}
            >
              <span className="hot-dot" />
              <span className="hot-label">
                {h.kind === 'table' && (
                  <>
                    <b>Table {pad(h.t.id)}</b>
                    <i>{booked ? 'Réservée ce soir' : 'Voir cette table'}</i>
                  </>
                )}
                {h.kind === 'bar' && (
                  <>
                    <b>Le bar</b>
                    <i>S’accouder au comptoir</i>
                  </>
                )}
                {h.kind === 'exit' && (
                  <>
                    <b>{h.x.label}</b>
                    <i>Y aller →</i>
                  </>
                )}
              </span>
            </button>
          )
        })}
      </div>

      {/* ——— interface ——— */}
      <header className="xp-top">
        <a className="xp-brand" href="#visite" aria-label="Trente Trois Tours by Stefano">
          <Badge size={46} />
          <span>
            Trente Trois Tours
            <small>by Stefano</small>
          </span>
        </a>
        <button className="xp-burger" onClick={() => setPanel(panel === 'nav' ? null : 'nav')} aria-label="Menu du site">
          <i />
          <i />
          <span>Menu</span>
        </button>
      </header>

      <div className={`xp-street ${phase === 'rue' ? '' : 'gone'}`}>
        <p className="xp-kicker">{INFO.street} · La Louvière</p>
        <h1>La table vous attend.</h1>
        <button className="xp-enter" onClick={enter} disabled={phase !== 'rue'}>
          <span>Entrer</span>
        </button>
        <p className="xp-hours">Mardi — samedi · 14h — 00h · cuisine 18h — 22h · <a href={INFO.phoneHref}>{INFO.phone}</a></p>
      </div>

      {inside && (
        <div className={`xp-place ${phase === 'moving' ? 'faded' : ''}`} key={scene}>
          <span>{SCENES[scene]?.title}</span>
        </div>
      )}

      <div className={`xp-hint ${hint && phase === 'explore' ? '' : 'gone'}`}>
        {isTouch() ? 'Glissez pour regarder · pincez pour avancer · touchez une table' : 'Glissez pour regarder · molette ou ↑ pour avancer · cliquez sur une table'}
      </div>

      {(phase === 'explore' || phase === 'tour' || phase === 'moving') && (
        <>
          <nav className="xp-spaces" aria-label="Espaces">
            {SPACES.map((id) => (
              <button key={id} className={scene === id ? 'on' : ''} disabled={phase === 'moving'} onClick={() => (stopTour(), scene !== id && goScene(id))}>
                {SCENES[id].title.replace('La ', '')}
              </button>
            ))}
          </nav>
          <div className="xp-dock">
            <button className={`xbtn ${phase === 'tour' ? 'on' : ''}`} onClick={tour} disabled={phase === 'moving'}>
              {phase === 'tour' ? 'Reprendre la main' : 'Explorer'}
            </button>
            <button className="xbtn" onClick={() => setPanel('menu')}>Menu</button>
            <button className="xbtn hot-btn" onClick={() => setPanel('reserve')}>Réserver</button>
          </div>
        </>
      )}

      {/* fiche de table */}
      {phase === 'table' && table && !panel && (
        <aside className="card table-card paper" key={table.id}>
          <p className="card-kicker">{SCENES[table.scene].title} · {table.label}</p>
          <h2>Table {pad(table.id)}</h2>
          <dl>
            <dt>Couverts</dt>
            <dd>{capacity(table)}</dd>
            <dt>Ce soir</dt>
            <dd>
              <span className={`status ${BOOKED_TONIGHT.has(table.id) ? 'off' : ''}`}>{BOOKED_TONIGHT.has(table.id) ? 'Réservée' : 'Disponible'}</span>
            </dd>
          </dl>
          {BOOKED_TONIGHT.has(table.id) ? (
            <p className="unavailable">Table indisponible ce soir</p>
          ) : (
            <button className="btn btn-orange full" onClick={sit}>Choisir cette table</button>
          )}
          <button className="btn btn-line full" onClick={() => setPanel('menu')}>Voir la carte</button>
          <div className="card-nav">
            <button className="link" onClick={backToRoom}>← Revenir</button>
            <span>
              <button className="round" onClick={() => cycleTable(-1)} aria-label="Table précédente">‹</button>
              <button className="round" onClick={() => cycleTable(1)} aria-label="Table suivante">›</button>
            </span>
          </div>
        </aside>
      )}

      {/* assis */}
      {phase === 'seated' && table && panel !== 'reserve' && (
        <div className="xp-seated">
          <button className="xbtn ghost" onClick={standUp}>← Se lever</button>
          {panel !== 'menu' && <button className="xbtn" onClick={() => setPanel('menu')}>Ouvrir la carte</button>}
          <button className="xbtn hot-btn" onClick={() => setPanel('reserve')}>Réserver la table {pad(table.id)}</button>
        </div>
      )}

      {/* au comptoir : la carte des boissons */}
      {phase === 'bar' && (!panel || panel === 'menu') && (
        <MenuCard key="bar" atBar initialBook="boissons" onClose={leaveBar} onReserve={() => setPanel('reserve')} />
      )}

      {panel === 'menu' && phase !== 'bar' && (
        <MenuCard onClose={() => setPanel(null)} seated={phase === 'seated' ? table : null} onReserve={() => setPanel('reserve')} />
      )}

      {panel === 'reserve' && (
        <div className="xp-modal" onClick={(e) => e.target === e.currentTarget && setPanel(null)}>
          <div className="card reserve-card paper" role="dialog" aria-label="Réservation">
            <button className="close" onClick={() => setPanel(null)} aria-label="Fermer">✕</button>
            <p className="card-kicker">Réservation</p>
            <h2>Votre table</h2>
            <Reservation
              key={tableId || 'none'}
              table={table && (phase === 'seated' || phase === 'table') ? `Table ${pad(table.id)} — ${SCENES[table.scene].title}` : null}
              defaultGuests={table ? Math.max(2, table.min) : 2}
            />
          </div>
        </div>
      )}

      {panel === 'nav' && (
        <div className="xp-nav" role="dialog" aria-label="Navigation">
          <button className="close light" onClick={() => setPanel(null)} aria-label="Fermer">✕</button>
          <Badge size={110} spin />
          <ol>
            <li><a href="#restaurant">Le restaurant</a></li>
            <li><a href="#carte">La carte</a></li>
            <li><a href="#horaires">Horaires</a></li>
            <li><button onClick={() => setPanel('reserve')}>Réserver</button></li>
            <li><a href="#acces">Accès</a></li>
            <li><a href={INFO.phoneHref}>{INFO.phone}</a></li>
          </ol>
          <p>{INFO.street} · {INFO.city} — <a href={INFO.instagram} target="_blank" rel="noreferrer">{INFO.instagramHandle}</a></p>
        </div>
      )}

      {/* chargement */}
      <div className={`xp-loader ${ready ? 'out' : ''}`} aria-hidden={ready}>
        <Badge size={150} spin />
        <h2>Trente Trois Tours</h2>
        <p>Entrez dans l’expérience</p>
        <div className="bar"><i style={{ width: `${Math.round(progress * 100)}%` }} /></div>
      </div>
    </div>
  )
}

const SHORT = { 'Grillades au feu de bois': 'Grillades', 'Bières au fût': 'Au fût', 'Bières spéciales': 'Spéciales', 'Alcools — 7,00 €': 'Alcools', 'Autres alcools': 'Autres' }

// La carte, présentée comme les affiches de la maison (plats + boissons)
function MenuCard({ onClose, seated, onReserve, atBar = false, initialBook = 'plats' }) {
  const [book, setBook] = useState(initialBook)
  const sections = book === 'plats' ? MENU : DRINKS
  const [tab, setTab] = useState(sections[book === 'plats' ? 1 : 0].id)
  const [dish, setDish] = useState(null)
  const sec = sections.find((m) => m.id === tab) || sections[0]
  const switchBook = (b) => {
    setBook(b)
    setDish(null)
    setTab((b === 'plats' ? MENU : DRINKS)[b === 'plats' ? 1 : 0].id)
  }
  return (
    <>
      <aside className={`card menu-card paper ${atBar ? 'right' : ''}`} aria-label={book === 'plats' ? 'La carte' : 'Les boissons'}>
        <button className="close" onClick={onClose} aria-label={atBar ? 'Quitter le comptoir' : 'Fermer la carte'}>✕</button>
        <div className="book" role="tablist" aria-label="Carte">
          <button className={book === 'plats' ? 'on' : ''} onClick={() => switchBook('plats')}>Plats</button>
          <button className={book === 'boissons' ? 'on' : ''} onClick={() => switchBook('boissons')}>Boissons</button>
        </div>
        <h2 className="menu-title" key={book}>{book === 'plats' ? 'Menu' : 'Boissons'}</h2>
        {seated && <p className="card-kicker center">Table {pad(seated.id)}</p>}
        {atBar && <p className="card-kicker center">Au comptoir · 14h — 00h</p>}
        <div className="tabs" role="tablist">
          {sections.map((m) => (
            <button key={m.id} role="tab" aria-selected={tab === m.id} className={tab === m.id ? 'on' : ''} onClick={() => (setTab(m.id), setDish(null))}>
              {SHORT[m.title] || m.title}
            </button>
          ))}
        </div>
        <h3>{sec.title}</h3>
        <ul key={sec.id}>
          {sec.items.map((it, i) =>
            it.note ? (
              <li key={i} className="note">{it.note}</li>
            ) : (
              <li key={i}>
                <button className={`mi ${it.img ? 'has' : ''} ${dish?.name === it.name ? 'on' : ''}`} onClick={() => it.img && setDish(it)} disabled={!it.img}>
                  {it.img && <img src={asset(`images/${it.img}`)} alt="" />}
                  <span className="n">
                    {it.name}
                    {it.sub && <em> ({it.sub})</em>}
                  </span>
                  <span className="dots" />
                  <span className="p">
                    {it.price}
                    {it.unit && <small>{it.unit}</small>}
                  </span>
                </button>
              </li>
            )
          )}
        </ul>
        {sec.footnote && <p className="note">{sec.footnote}</p>}
        {seated && <button className="btn btn-orange full" onClick={onReserve}>Réserver cette table</button>}
        {atBar && (
          <>
            <button className="btn btn-orange full" onClick={onReserve}>Réserver une table</button>
            <button className="link" onClick={onClose}>← Retour en salle</button>
          </>
        )}
      </aside>
      {dish && (
        <figure className="dish-card" key={dish.name} onClick={() => setDish(null)}>
          <img src={asset(`images/${dish.img}`)} alt={dish.name} />
          <figcaption>
            <span>{dish.name}</span>
            <b>{dish.price}{dish.unit || ''}</b>
          </figcaption>
        </figure>
      )}
    </>
  )
}
