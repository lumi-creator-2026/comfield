import { useMemo, useState } from 'react'
import { TABLES, ZONES, pad, capacity } from '../data/tables'
import { addReservation, isBooked, useStore } from '../lib/store'

const SLOTS = ['12:00', '12:30', '13:00', '13:30', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00', '21:30']
const todayISO = () => new Date().toISOString().slice(0, 10)
const frDate = (iso) => new Date(iso + 'T12:00').toLocaleDateString('fr-BE', { weekday: 'long', day: 'numeric', month: 'long' })

// Formulaire de réservation (utilisé dans la scène 3D et sur la page /reservation)
export default function ReservationForm({ initialTable = null, onDone, onClose }) {
  useStore((s) => s.reservations)
  const [date, setDate] = useState(todayISO())
  const [time, setTime] = useState('20:00')
  const [guests, setGuests] = useState(() => {
    const t = TABLES.find((x) => x.id === initialTable)
    return t ? Math.max(2, t.min) : 2
  })
  const [table, setTable] = useState(initialTable ?? 0)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [err, setErr] = useState('')
  const [done, setDone] = useState(null)

  const options = useMemo(() => TABLES.filter((t) => guests >= Math.min(t.min, 2) && guests <= t.max), [guests])
  const chosen = TABLES.find((t) => t.id === Number(table))

  function submit(e) {
    e.preventDefault()
    if (!date || date < todayISO()) return setErr('Choisissez une date à venir.')
    if (chosen && guests > chosen.max) return setErr(`La table ${pad(chosen.id)} accueille ${capacity(chosen)}.`)
    if (chosen && isBooked(chosen.id, date)) return setErr(`La table ${pad(chosen.id)} est déjà réservée ce jour-là.`)
    if (name.trim().length < 2) return setErr('Indiquez le nom de la réservation.')
    if (phone.replace(/\D/g, '').length < 8) return setErr('Indiquez un numéro de téléphone pour vous joindre.')
    setErr('')
    // Sans préférence : première table libre adaptée
    const auto = chosen || options.find((t) => !isBooked(t.id, date))
    const ref = addReservation({ date, time, guests, table: auto?.id ?? null, name: name.trim(), phone })
    setDone({ ref, table: auto })
    onDone?.(auto?.id)
  }

  if (done)
    return (
      <div className="confirmed" role="status" aria-live="polite">
        <div className="disc">
          <svg width="120" height="120" viewBox="0 0 120 120" aria-hidden>
            <path d="M44 61 l11 11 l22 -24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <h3>Votre table vous attend.</h3>
        <div className="sum">
          {frDate(date)} · {time.replace(':', 'h')}
          <br />
          {guests} {guests > 1 ? 'personnes' : 'personne'}
          {done.table ? ` · Table ${pad(done.table.id)} — ${ZONES[done.table.zone]}` : ''}
          <br />
          Au nom de {name}
        </div>
        <div className="ref">RÉF. {done.ref}</div>
        {onClose && (
          <button className="btn" style={{ marginTop: 24 }} onClick={onClose}>
            Retour au restaurant
          </button>
        )}
      </div>
    )

  return (
    <form className="form" onSubmit={submit} noValidate>
      <div className="field">
        <label htmlFor="r-date">Date</label>
        <input id="r-date" type="date" min={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} required />
      </div>
      <div className="field">
        <label htmlFor="r-time">Heure</label>
        <select id="r-time" value={time} onChange={(e) => setTime(e.target.value)}>
          {SLOTS.map((s) => (
            <option key={s} value={s}>{s.replace(':', 'h')}</option>
          ))}
        </select>
      </div>
      <div className="field">
        <label id="r-guests">Personnes</label>
        <div className="stepper" role="group" aria-labelledby="r-guests">
          <button type="button" onClick={() => setGuests((g) => Math.max(1, g - 1))} aria-label="Moins">−</button>
          <span>{guests}</span>
          <button type="button" onClick={() => setGuests((g) => Math.min(12, g + 1))} aria-label="Plus">+</button>
        </div>
      </div>
      <div className="field">
        <label htmlFor="r-table">Table</label>
        <select id="r-table" value={table} onChange={(e) => setTable(Number(e.target.value))}>
          <option value={0}>Sans préférence</option>
          {TABLES.map((t) => {
            const off = isBooked(t.id, date) || guests > t.max
            return (
              <option key={t.id} value={t.id} disabled={off && t.id !== Number(table)}>
                {`Table ${pad(t.id)} · ${ZONES[t.zone]} · ${t.max} pl.${isBooked(t.id, date) ? ' — réservée' : ''}`}
              </option>
            )
          })}
        </select>
      </div>
      <div className="field">
        <label htmlFor="r-name">Nom</label>
        <input id="r-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Votre nom" />
      </div>
      <div className="field">
        <label htmlFor="r-phone">Téléphone</label>
        <input id="r-phone" type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+32 …" />
      </div>
      {err && <div className="err" role="alert">{err}</div>}
      <div className="field full" style={{ marginTop: 8 }}>
        <button className="btn primary" type="submit">Confirmer la réservation</button>
      </div>
    </form>
  )
}
