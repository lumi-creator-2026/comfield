'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Logo } from '@/components/ui/Logo';
import { IconArrow, IconInstagram, IconPinterest, IconTiktok } from '@/components/ui/Icons';

export function Footer() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'ok' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setState('sending');
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { message?: string };
      setState(res.ok ? 'ok' : 'error');
      setMessage(data.message ?? '');
      if (res.ok) setEmail('');
    } catch {
      setState('error');
      setMessage('Connexion interrompue. Veuillez réessayer.');
    }
  };

  return (
    <footer className="relative z-10 bg-laque px-5 pb-10 pt-24 text-ivoire md:px-12">
      <div className="mx-auto grid max-w-6xl gap-16 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <Logo size="lg" tone="gold" />
          <p className="mt-8 max-w-sm font-serif text-xl italic text-ivoire/70">L’art du parfum d’exception.</p>
        </div>
        <div>
          <h2 className="font-serif text-2xl text-ivoire">Recevoir nos nouvelles fragrances</h2>
          <p className="mt-3 font-sans text-[15px] leading-relaxed text-ivoire/60">
            Lancements, éditions rares et invitations privées. Une lettre par mois, jamais plus.
          </p>
          <form onSubmit={submit} className="mt-8 flex items-center border-b border-or/50 focus-within:border-or" noValidate>
            <label htmlFor="newsletter-email" className="sr-only">
              Adresse e-mail
            </label>
            <input
              id="newsletter-email"
              type="email"
              required
              autoComplete="email"
              placeholder="Votre adresse e-mail"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-transparent py-4 font-sans text-[15px] text-ivoire placeholder:text-ivoire/40 focus:outline-none"
            />
            <button type="submit" disabled={state === 'sending'} className="flex items-center gap-2 py-4 pl-4 font-sans text-[12px] uppercase tracking-[0.3em] text-or-clair transition-colors hover:text-ivoire" data-cursor="Envoyer">
              S’inscrire <IconArrow className="h-4 w-4" />
            </button>
          </form>
          <p role="status" className={`mt-3 min-h-[1.5em] font-sans text-[13px] ${state === 'error' ? 'text-[#e8a090]' : 'text-or-clair'}`}>
            {message}
          </p>
          <ul className="mt-8 flex gap-5 text-or-clair">
            {[
              { href: 'https://www.instagram.com/', label: 'Instagram', Icon: IconInstagram },
              { href: 'https://www.tiktok.com/', label: 'TikTok', Icon: IconTiktok },
              { href: 'https://www.pinterest.com/', label: 'Pinterest', Icon: IconPinterest },
            ].map(({ href, label, Icon }) => (
              <li key={label}>
                <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Scentparfums sur ${label}`} data-cursor="Découvrir" className="block transition-colors hover:text-ivoire">
                  <Icon className="h-6 w-6" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="mx-auto mt-20 flex max-w-6xl flex-col justify-between gap-4 border-t border-ivoire/10 pt-8 font-sans text-[12px] text-ivoire/45 md:flex-row">
        <p>© {new Date().getFullYear()} Scentparfums. Tous droits réservés.</p>
        <nav aria-label="Informations légales" className="flex flex-wrap gap-6">
          <Link href="/mentions-legales" className="hover:text-ivoire">Mentions légales</Link>
          <Link href="/mentions-legales#cgv" className="hover:text-ivoire">Conditions générales de vente</Link>
          <Link href="/mentions-legales#confidentialite" className="hover:text-ivoire">Confidentialité</Link>
        </nav>
      </div>
    </footer>
  );
}
