import { useState } from 'react'
import { INFO } from '../data/info'

// Pas encore d'outil de réservation en ligne : la demande est mise en forme
// puis envoyée en message privé Instagram (copiée dans le presse-papiers).
const SLOTS = ['18h00', '18h30', '19h00', '19h30', '20h00', '20h30', '21h00', '21h30']
const pad = (n) => String(n).padStart(2, '0')
const localISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

function nextOpenDay() {
  const d = new Date()
  while (INFO.closedDays.includes(d.getDay())) d.setDate(d.getDate() + 1)
  return localISO(d)
}
const frDate = (iso) => new Date(iso + 'T12:00').toLocaleDateString('fr-BE', { weekday: 'long', day: 'numeric', month: 'long' })

export default function Reservation({ table = null, defaultGuests = 2 }) {
  const [f, setF] = useState({ date: nextOpenDay(), time: '19h30', guests: defaultGuests, name: '', phone: '', lamb: false, note: '' })
  const [err, setErr] = useState('')
  const [sent, setSent] = useState(null)
  const [copied, setCopied] = useState(false)
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))

  function submit(e) {
    e.preventDefault()
    const day = new Date(f.date + 'T12:00').getDay()
    if (!f.date || f.date < localISO(new Date())) return setErr('Choisissez une date à venir.')
    if (INFO.closedDays.includes(day)) return setErr('Nous sommes fermés le dimanche et le lundi.')
    if (f.name.trim().length < 2) return setErr('Indiquez votre nom.')
    if (f.phone.replace(/\D/g, '').length < 8) return setErr('Indiquez un numéro pour vous recontacter.')
    setErr('')
    const msg = [
      'Bonjour, je souhaite réserver une table :',
      `• ${frDate(f.date)} à ${f.time}`,
      `• ${f.guests} personne${f.guests > 1 ? 's' : ''}`,
      table ? `• ${table}` : null,
      f.lamb ? '• Avec l’assiette de côtes d’agneau (sur réservation)' : null,
      f.note.trim() ? `• ${f.note.trim()}` : null,
      `Nom : ${f.name.trim()} — Tél. : ${f.phone.trim()}`,
    ]
      .filter(Boolean)
      .join('\n')
    setSent(msg)
  }

  // Copie du message au moment du clic (le lien ouvre ensuite la conversation Instagram)
  function copyMessage() {
    try {
      navigator.clipboard
        .writeText(sent)
        .then(() => setCopied(true))
        .catch(() => setCopied(false))
    } catch {
      setCopied(false)
    }
  }

  if (sent)
    return (
      <div className="res-done" role="status" aria-live="polite">
        <div className="res-stamp" aria-hidden>
          <span>33</span>
        </div>
        <h3>Votre demande est prête.</h3>
        <pre className="res-msg" id="res-msg">{sent}</pre>
        <div className="res-actions">
          <a className="btn btn-green" href="https://ig.me/m/trentetroistours" target="_blank" rel="noreferrer" onClick={copyMessage}>Envoyer sur Instagram</a>
          {INFO.phone && (
            <a className="btn btn-line" href={INFO.phoneHref}>Appeler le {INFO.phone}</a>
          )}
        </div>
        <p className="res-hint">
          {copied ? 'Message copié : collez-le dans la conversation qui vient de s’ouvrir.' : `Le message sera copié puis la conversation ${INFO.instagramHandle} s’ouvrira.`}{' '}
          Votre réservation est confirmée dès notre réponse.
        </p>
        <button className="link" onClick={() => (setSent(null), setCopied(false))}>← Modifier ma demande</button>
      </div>
    )

  return (
    <form className="res-form" onSubmit={submit} noValidate>
      {table && <p className="res-table wide">{table}</p>}
      <label className="fld">
        <span>Date</span>
        <input type="date" min={localISO(new Date())} value={f.date} onChange={set('date')} />
      </label>
      <label className="fld">
        <span>Heure</span>
        <select value={f.time} onChange={set('time')}>
          {SLOTS.map((s) => <option key={s}>{s}</option>)}
        </select>
      </label>
      <div className="fld">
        <span id="g-lbl">Couverts</span>
        <div className="stepper" role="group" aria-labelledby="g-lbl">
          <button type="button" aria-label="Retirer une personne" onClick={() => setF((s) => ({ ...s, guests: Math.max(1, s.guests - 1) }))}>−</button>
          <output>{f.guests}</output>
          <button type="button" aria-label="Ajouter une personne" onClick={() => setF((s) => ({ ...s, guests: Math.min(40, s.guests + 1) }))}>+</button>
        </div>
      </div>
      <label className="fld">
        <span>Nom</span>
        <input autoComplete="name" value={f.name} onChange={set('name')} placeholder="Votre nom" />
      </label>
      <label className="fld wide">
        <span>Téléphone</span>
        <input type="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} placeholder="04xx xx xx xx" />
      </label>
      <label className="fld wide">
        <span>Un mot pour nous (facultatif)</span>
        <input value={f.note} onChange={set('note')} placeholder="Anniversaire, terrasse, chaise bébé…" />
      </label>
      <label className="check wide">
        <input type="checkbox" checked={f.lamb} onChange={set('lamb')} />
        <span>Je réserve aussi l’<b>assiette de côtes d’agneau</b> (25€00, sur réservation)</span>
      </label>
      {err && <p className="err wide" role="alert">{err}</p>}
      <button className="btn btn-orange wide" type="submit">Demander ma table</button>
    </form>
  )
}
