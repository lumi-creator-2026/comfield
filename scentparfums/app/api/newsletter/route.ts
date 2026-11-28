import { NextResponse } from 'next/server';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Inscription à la lettre. Si NEWSLETTER_WEBHOOK_URL est défini (Brevo,
 * Mailchimp, Klaviyo, Zapier…), l'adresse y est transmise en JSON.
 */
export async function POST(req: Request) {
  let email = '';
  try {
    const body = (await req.json()) as { email?: unknown };
    email = String(body.email ?? '').trim().toLowerCase();
  } catch {
    return NextResponse.json({ message: 'Requête invalide.' }, { status: 400 });
  }
  if (!EMAIL.test(email) || email.length > 254) {
    return NextResponse.json({ message: 'Cette adresse e-mail semble incomplète.' }, { status: 400 });
  }
  const hook = process.env.NEWSLETTER_WEBHOOK_URL;
  if (hook) {
    const res = await fetch(hook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, source: 'scentparfums.com', date: new Date().toISOString() }),
    }).catch(() => null);
    if (!res || !res.ok) return NextResponse.json({ message: 'Inscription momentanément indisponible.' }, { status: 502 });
  }
  return NextResponse.json({ message: 'Merci. Notre prochaine lettre vous attend.' });
}
