import { useEffect, useState } from 'react'
import { useStore, setState, getState, isBooked } from '../lib/store'
import { TABLES, ZONES, pad, capacity } from '../data/tables'
import { RESTAURANT_TABS, BAR_TABS } from '../data/menu'
import { INFO } from '../data/info'
import { MenuPanel } from './Menu'
import ReservationForm from './Reservation'
import Joystick from './Joystick'
import { Wordmark, Burger, NavSheet } from './Nav'

const isTouch = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches

export default function HUD() {
  const phase = useStore((s) => s.phase)
  const nearby = useStore((s) => s.nearby)
  const hoverTable = useStore((s) => s.hoverTable)
  const focusTable = useStore((s) => s.focusTable)
  const menuOpen = useStore((s) => s.menuOpen)
  const reserveOpen = useStore((s) => s.reserveOpen)
  useStore((s) => s.reservations)
  const [nav, setNav] = useState(false)
  const [hint, setHint] = useState(true)
  const touch = isTouch()

  const inside = phase === 'inside' || phase === 'tour'

  // L'aide disparaît après quelques secondes d'exploration
  useEffect(() => {
    if (phase !== 'inside') return
    setHint(true)
    const t = setTimeout(() => setHint(false), 9000)
    return () => clearTimeout(t)
  }, [phase])

  // Raccourcis : Entrée/E pour interagir, Échap pour revenir
  useEffect(() => {
    const k = (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
      const s = getState()
      if ((e.key === 'Enter' || e.code === 'KeyE') && s.phase === 'inside' && s.nearby) {
        e.preventDefault()
        activate(s.nearby)
      }
      if (e.key === 'Escape') {
        if (s.reserveOpen) return setState({ reserveOpen: false })
        if (s.menuOpen && s.phase !== 'seated' && s.phase !== 'bar') return setState({ menuOpen: null })
        if (['table', 'seated', 'bar', 'tour'].includes(s.phase)) setState({ phase: 'inside', menuOpen: null })
      }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])

  const activate = (n) => {
    if (n.kind === 'table') setState({ phase: 'table', focusTable: n.id, menuOpen: null })
    else setState({ phase: 'bar', menuOpen: null })
  }

  const table = TABLES.find((t) => t.id === focusTable)
  const promptTable = nearby?.kind === 'table' ? TABLES.find((t) => t.id === nearby.id) : hoverTable ? TABLES.find((t) => t.id === hoverTable) : null

  const cycle = (dir) => {
    const i = TABLES.findIndex((t) => t.id === focusTable)
    const next = TABLES[(i + dir + TABLES.length) % TABLES.length]
    setState({ focusTable: next.id })
  }

  return (
    <div className="hud">
      {phase !== 'loading' && <Wordmark />}
      {phase !== 'loading' && <Burger onClick={() => setNav(true)} />}

      {/* ——— Devant le restaurant ——— */}
      <div className={`street-ui fade ${phase === 'street' ? '' : 'hidden'}`}>
        <div className="kicker label">{INFO.tagline} · {INFO.city}</div>
        <h1>La nuit commence ici.</h1>
        <button
          className="enter label"
          onMouseMove={(e) => e.currentTarget.style.setProperty('--mx', `${e.nativeEvent.offsetX}px`)}
          onClick={() => setState({ phase: 'entering' })}
          autoFocus
        >
          <span>ENTRER</span>
        </button>
      </div>

      {/* ——— Exploration ——— */}
      {inside && !reserveOpen && (
        <>
          {!touch && phase === 'inside' && <div className="reticle" />}
          {touch ? (
            phase === 'inside' && <Joystick />
          ) : (
            <div className={`hint fade ${hint ? '' : 'hidden'}`}>
              <div><kbd>Z Q S D</kbd><kbd>W A S D</kbd> ou flèches — se déplacer</div>
              <div>Glisser la souris — regarder · Clic sur une table — la découvrir</div>
            </div>
          )}
          {phase === 'inside' && (promptTable || nearby?.kind === 'bar') && (
            <button
              key={promptTable ? promptTable.id : 'bar'}
              className="prompt enter-anim"
              onClick={() => activate(promptTable ? { kind: 'table', id: promptTable.id } : { kind: 'bar' })}
            >
              {promptTable ? (
                <>
                  <span className="num">TABLE {pad(promptTable.id)}</span>
                  <span className="act">Voir cette table</span>
                  <span className="state">{isBooked(promptTable.id) ? 'Réservée ce soir' : capacity(promptTable)}</span>
                </>
              ) : (
                <>
                  <span className="num">LE BAR</span>
                  <span className="act">S’accouder au comptoir</span>
                  <span className="state">Cocktails · Vins · Créations</span>
                </>
              )}
            </button>
          )}
          {phase === 'tour' && (
            <div className="prompt" style={{ cursor: 'default' }}>
              <span className="num">VISITE</span>
              <span className="state">Touchez ou bougez pour reprendre la main</span>
            </div>
          )}
          <div className="dock">
            <button className={`btn ${phase === 'tour' ? 'on' : ''}`} onClick={() => setState({ phase: phase === 'tour' ? 'inside' : 'tour', menuOpen: null })}>
              {phase === 'tour' ? 'Reprendre' : 'Explorer'}
            </button>
            <button className="btn" onClick={() => setState({ menuOpen: menuOpen ? null : 'restaurant' })}>Menu</button>
            <button className="btn primary" onClick={() => setState({ reserveOpen: true })}>Réserver</button>
          </div>
        </>
      )}

      {/* ——— Vue d'une table ——— */}
      {phase === 'table' && table && (
        <TableCard
          key={table.id}
          t={table}
          onChoose={() => setState({ phase: 'seated', tableChosen: table.id, menuOpen: null })}
          onMenu={() => setState({ menuOpen: 'restaurant' })}
          onBack={() => setState({ phase: 'inside', menuOpen: null })}
          onCycle={cycle}
        />
      )}

      {/* ——— Assis ——— */}
      {phase === 'seated' && table && !reserveOpen && (
        <div className="seated-bar">
          <button className="btn ghost" onClick={() => setState({ phase: 'inside', menuOpen: null })}>← Se lever</button>
          {!menuOpen && <button className="btn" onClick={() => setState({ menuOpen: 'restaurant' })}>Ouvrir la carte</button>}
          <button className="btn primary" onClick={() => setState({ reserveOpen: true })}>
            Réserver la table {pad(table.id)}
          </button>
        </div>
      )}

      {/* ——— Au bar ——— */}
      {phase === 'bar' && !reserveOpen && (
        <div className="seated-bar">
          <button className="btn ghost" onClick={() => setState({ phase: 'inside', menuOpen: null })}>← Quitter le bar</button>
          {!menuOpen && <button className="btn" onClick={() => setState({ menuOpen: 'bar' })}>La carte du bar</button>}
          <button className="btn primary" onClick={() => setState({ reserveOpen: true })}>Réserver</button>
        </div>
      )}

      {menuOpen && !reserveOpen && (
        <MenuPanel
          key={menuOpen}
          tabs={menuOpen === 'bar' ? BAR_TABS : RESTAURANT_TABS}
          kicker={menuOpen === 'bar' ? 'Le bar' : table && phase === 'seated' ? `Table ${pad(table.id)}` : 'Trente Trois Tours'}
          title={menuOpen === 'bar' ? 'Au comptoir' : 'La carte'}
          onClose={() => setState({ menuOpen: null })}
        />
      )}

      {reserveOpen && (
        <div className="reserve-wrap" onClick={(e) => e.target === e.currentTarget && setState({ reserveOpen: false })}>
          <div className="reserve panel" role="dialog" aria-label="Réservation">
            <button className="close" onClick={() => setState({ reserveOpen: false })} aria-label="Fermer">✕</button>
            <div className="label" style={{ color: 'var(--cream-dim)' }}>
              {getState().tableChosen && phase === 'seated' ? `Table ${pad(getState().tableChosen)}` : 'Réservation'}
            </div>
            <h2>Réserver</h2>
            <ReservationForm
              initialTable={phase === 'seated' ? getState().tableChosen : null}
              onClose={() => setState({ reserveOpen: false })}
            />
          </div>
        </div>
      )}

      {nav && <NavSheet onClose={() => setNav(false)} />}
    </div>
  )
}

function TableCard({ t, onChoose, onMenu, onBack, onCycle }) {
  const booked = isBooked(t.id)
  return (
    <aside className="table-card panel" aria-live="polite">
      <div className="tnum">TABLE {pad(t.id)}</div>
      <h2>{t.shape === 'long' ? 'La grande tablée' : t.shape === 'round' ? 'Table ronde' : 'Table banquette'}</h2>
      <div className="zone">{ZONES[t.zone]}</div>
      <dl>
        <dt>Couverts</dt>
        <dd>{capacity(t)}</dd>
        <dt>Ce soir</dt>
        <dd>
          <span className={`status ${booked ? 'off' : ''}`}>{booked ? 'Réservée' : 'Disponible'}</span>
        </dd>
      </dl>
      <div className="actions">
        {booked ? (
          <div className="unavailable">Table indisponible</div>
        ) : (
          <button className="btn primary" onClick={onChoose}>Choisir cette table</button>
        )}
        <button className="btn" onClick={onMenu}>Voir la carte</button>
      </div>
      <div className="nav">
        <button className="btn ghost" onClick={onBack}>← Salle</button>
        <span>
          <button className="btn ghost" onClick={() => onCycle(-1)} aria-label="Table précédente">‹</button>
          <button className="btn ghost" onClick={() => onCycle(1)} aria-label="Table suivante">›</button>
        </span>
      </div>
    </aside>
  )
}
