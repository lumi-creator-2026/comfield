import { useEffect, useRef } from 'react';
import { CONTACT, FLOW_STEPS, NAV, OPS_MODES, PEOPLE_ROLES, SUSTAINABILITY_PILLARS } from '../data/content';
import { DESTINATIONS } from '../data/network';
import { useExperience, type OpsMode } from '../state/store';
import { scrollToId } from '../hooks/scroller';
import { magnetic } from '../hooks/useEnvironment';
import { DataDashboard } from './DataDashboard';
import { Logo } from './Logo';

function Eyebrow({ n, children }: { n: string; children: React.ReactNode }) {
  return (
    <p className="eyebrow" data-reveal>
      <span>{n}</span>
      {children}
    </p>
  );
}

/** A tall scroll "stage" whose content stays pinned while the camera moves. */
function Stage({ id, height = 200, align = 'left', children, label }: { id: string; height?: number; align?: 'left' | 'right' | 'center'; children: React.ReactNode; label: string }) {
  return (
    <section id={id} className={`stage stage--${align}`} style={{ height: `${height}vh` }} aria-label={label}>
      <div className="stage__pin">{children}</div>
    </section>
  );
}

export function Hero() {
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => magnetic(btn.current), []);
  return (
    <section id="overview" className="hero" aria-labelledby="hero-title">
      <div className="hero__inner">
        <p className="eyebrow hero__in" style={{ '--d': '0ms' } as React.CSSProperties}>
          <span>01</span>DSV Logistics — Seneffe
        </p>
        <h1 id="hero-title" className="h1">
          <span className="line">
            <span className="hero__in" style={{ '--d': '120ms' } as React.CSSProperties}>
              The flow
            </span>
          </span>
          <span className="line">
            <span className="hero__in" style={{ '--d': '240ms' } as React.CSSProperties}>
              of logistics
            </span>
          </span>
        </h1>
        <div className="hero__foot hero__in" style={{ '--d': '420ms' } as React.CSSProperties}>
          <p className="lead">Connecting supply chains, people and possibilities.</p>
          <button ref={btn} className="btn" data-cursor="Explore" onClick={() => scrollToId('warehouse', { duration: 5 })}>
            <span>Explore the site</span>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </button>
        </div>
      </div>
      <div className="scroll-hint hero__in" style={{ '--d': '700ms' } as React.CSSProperties} aria-hidden="true">
        <i />
        Scroll to move through the site
      </div>
    </section>
  );
}

export function Operations() {
  const focus = useExperience((s) => s.focusStep);
  const setFocus = useExperience((s) => s.setFocusStep);
  const step = focus !== null ? FLOW_STEPS[focus] : null;
  return (
    <Stage id="operations" label="How it works" height={240}>
      <div className="col">
        <Eyebrow n="02">Operations</Eyebrow>
        <h2 className="h2" data-reveal>
          How it works
        </h2>
        <p className="body" data-reveal>
          Follow a load through the site. Hover or focus a step to move the camera to it.
        </p>
        <ol className="flow" onPointerLeave={() => setFocus(null)}>
          {FLOW_STEPS.map((s, i) => (
            <li key={s.key} data-reveal style={{ '--i': i } as React.CSSProperties}>
              <button
                className={`flow__step ${focus === i ? 'is-active' : ''} ${focus !== null && focus !== i ? 'is-dim' : ''}`}
                onPointerEnter={() => setFocus(i)}
                onFocus={() => setFocus(i)}
                onBlur={() => setFocus(null)}
                onClick={() => setFocus(focus === i ? null : i)}
                aria-describedby="flow-card"
                data-cursor="View"
              >
                <span className="flow__num">{String(i + 1).padStart(2, '0')}</span>
                <span className="flow__label">{s.label}</span>
              </button>
            </li>
          ))}
        </ol>
        <div id="flow-card" className={`card glass ${step ? 'is-on' : ''}`} aria-live="polite">
          {step ? (
            <>
              <span className="label">Step {String((focus ?? 0) + 1).padStart(2, '0')} / 06</span>
              <h3>{step.label}</h3>
              <p>{step.text}</p>
            </>
          ) : (
            <p className="muted">Select a step to see what happens there.</p>
          )}
        </div>
      </div>
    </Stage>
  );
}

export function DataSection() {
  return (
    <Stage id="data" label="Data" height={200}>
      <div className="col col--wide">
        <Eyebrow n="02">Live view · concept</Eyebrow>
        <h2 className="h2" data-reveal>
          Operations, in real time
        </h2>
        <p className="body" data-reveal>
          A dashboard layer designed to connect to real operational data. Values below are samples.
        </p>
        <DataDashboard />
      </div>
    </Stage>
  );
}

export function WarehouseSection() {
  return (
    <Stage id="warehouse" label="The warehouse" height={260}>
      <div className="col">
        <Eyebrow n="03">The warehouse</Eyebrow>
        <h2 className="h2 h2--xl" data-reveal>
          Inside
          <br />
          the flow
        </h2>
        <p className="body" data-reveal>
          High-bay racking, bulk storage, preparation zones and docks — one continuous system, built for capacity and control.
        </p>
        <ul className="tags" data-reveal>
          <li>High-bay racking</li>
          <li>Bulk storage</li>
          <li>Preparation</li>
          <li>Loading docks</li>
        </ul>
        <p className="note" data-reveal>
          3D interpretation inspired by imagery of the site — not an exact representation.
        </p>
      </div>
    </Stage>
  );
}

export function PeopleSection() {
  return (
    <Stage id="people" label="People" height={220} align="right">
      <div className="col">
        <Eyebrow n="03">People</Eyebrow>
        <h2 className="h2" data-reveal>
          Behind every shipment, there are people.
        </h2>
        <ul className="roles" data-reveal>
          {PEOPLE_ROLES.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <p className="body" data-reveal>
          Every flow on this site converges on the teams who plan, move, check and deliver.
        </p>
      </div>
    </Stage>
  );
}

export function CommandCenter() {
  const mode = useExperience((s) => s.mode);
  const setMode = useExperience((s) => s.setMode);
  const current = OPS_MODES.find((m) => m.key === mode)!;
  return (
    <Stage id="technology" label="Command center" height={240}>
      <div className="col">
        <Eyebrow n="04">Command center</Eyebrow>
        <h2 className="h2" data-reveal>
          See the whole site at once
        </h2>
        <div className="modes" role="radiogroup" aria-label="Site layer" data-reveal>
          {OPS_MODES.map((m) => (
            <button
              key={m.key}
              role="radio"
              aria-checked={mode === m.key}
              className={mode === m.key ? 'is-active' : ''}
              onClick={() => setMode(m.key as OpsMode)}
              data-cursor="Show"
            >
              {m.label}
            </button>
          ))}
        </div>
        <div className="card glass is-on" aria-live="polite" key={current.key}>
          <span className="label">Layer · {current.label}</span>
          <h3>{current.title}</h3>
          <p>{current.text}</p>
        </div>
      </div>
    </Stage>
  );
}

export function SustainabilitySection() {
  return (
    <Stage id="sustainability" label="Sustainability" height={220}>
      <div className="col col--wide">
        <Eyebrow n="05">Sustainability</Eyebrow>
        <h2 className="h2" data-reveal>
          Efficiency is the
          <br />
          cleanest kilometre
        </h2>
        <ul className="pillars">
          {SUSTAINABILITY_PILLARS.map((p, i) => (
            <li key={p.title} data-reveal style={{ '--i': i } as React.CSSProperties}>
              <span className="pillars__n">{String(i + 1).padStart(2, '0')}</span>
              <h3>{p.title}</h3>
              <p>{p.text}</p>
              <span className="pending">Verified content to be provided by DSV</span>
            </li>
          ))}
        </ul>
      </div>
    </Stage>
  );
}

export function SeneffeSection() {
  return (
    <Stage id="seneffe" label="Seneffe" height={240} align="right">
      <div className="col">
        <Eyebrow n="06">Location</Eyebrow>
        <h2 className="h2 h2--xl" data-reveal>
          Seneffe
        </h2>
        <p className="lead" data-reveal>
          Connected to Europe. Connected to the world.
        </p>
        <p className="body" data-reveal>
          Seneffe, Hainaut — Belgium.
        </p>
        <ul className="legend" data-reveal>
          {DESTINATIONS.map((d) => (
            <li key={d.label}>
              <i aria-hidden="true" />
              {d.label}
              {d.placeholder && <em>placeholder</em>}
            </li>
          ))}
        </ul>
        <p className="note" data-reveal>
          Connections shown are illustrative placeholders, pending verified network data.
        </p>
      </div>
    </Stage>
  );
}

function ContactValue({ v, href }: { v: string | null; href?: string }) {
  if (!v) return <span className="pending">To be provided</span>;
  return href ? <a href={href}>{v}</a> : <span>{v}</span>;
}

export function ContactFooter() {
  return (
    <section id="contact" className="contact" aria-labelledby="contact-title">
      <div className="contact__inner">
        <Eyebrow n="07">Contact</Eyebrow>
        <h2 id="contact-title" className="h2 h2--xl" data-reveal>
          Let&rsquo;s move
          <br />
          things forward.
        </h2>
        <dl className="contact__grid" data-reveal>
          <div>
            <dt>Address</dt>
            <dd>
              <ContactValue v={CONTACT.address} />
            </dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>
              <ContactValue v={CONTACT.email} href={CONTACT.email ? `mailto:${CONTACT.email}` : undefined} />
            </dd>
          </div>
          <div>
            <dt>Phone</dt>
            <dd>
              <ContactValue v={CONTACT.phone} href={CONTACT.phone ? `tel:${CONTACT.phone.replace(/\s/g, '')}` : undefined} />
            </dd>
          </div>
        </dl>
      </div>
      <footer className="footer">
        <div className="footer__brand">
          <Logo className="logo--lg" />
          <p>
            Logistics
            <br />
            Seneffe — Belgium
          </p>
        </div>
        <nav aria-label="Footer" className="footer__nav">
          <ul>
            {NAV.map((n) => (
              <li key={n.target}>
                <a
                  href={`#${n.target}`}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToId(n.target);
                  }}
                >
                  {n.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="footer__social">
          {CONTACT.linkedin && (
            <a href={CONTACT.linkedin} target="_blank" rel="noreferrer">
              LinkedIn
            </a>
          )}
          {CONTACT.website && (
            <a href={CONTACT.website} target="_blank" rel="noreferrer">
              Website
            </a>
          )}
        </div>
        <p className="footer__legal">
          © {new Date().getFullYear()} DSV. 3D visualisation is illustrative and does not depict the exact site. Dashboard values are samples.
        </p>
      </footer>
    </section>
  );
}
