import { NextResponse } from 'next/server';
import { productsBySlug } from '@/data/products';

/**
 * Création d'une session de paiement Stripe Checkout.
 * Les prix sont TOUJOURS relus côté serveur depuis le catalogue : le client
 * n'envoie que des slugs et des quantités.
 * Variables : STRIPE_SECRET_KEY (obligatoire), NEXT_PUBLIC_SITE_URL.
 */
export async function POST(req: Request) {
  let body: { lines?: { slug?: unknown; quantite?: unknown }[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: 'Requête invalide.' }, { status: 400 });
  }
  const lines = (body.lines ?? [])
    .map((l) => ({ slug: String(l.slug ?? ''), quantite: Math.round(Number(l.quantite)) }))
    .filter((l) => productsBySlug[l.slug] && Number.isFinite(l.quantite) && l.quantite >= 1 && l.quantite <= 10);
  if (lines.length === 0) return NextResponse.json({ message: 'Votre panier est vide.' }, { status: 400 });

  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    return NextResponse.json(
      { message: 'Le paiement en ligne ouvre très bientôt. Écrivez-nous pour réserver votre sélection.' },
      { status: 503 },
    );
  }

  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  const form = new URLSearchParams();
  form.set('mode', 'payment');
  form.set('locale', 'fr');
  form.set('success_url', `${origin}/?commande=merci`);
  form.set('cancel_url', `${origin}/`);
  form.set('shipping_address_collection[allowed_countries][0]', 'FR');
  form.set('shipping_address_collection[allowed_countries][1]', 'BE');
  form.set('shipping_address_collection[allowed_countries][2]', 'CH');
  form.set('shipping_address_collection[allowed_countries][3]', 'LU');
  lines.forEach((l, i) => {
    const p = productsBySlug[l.slug];
    form.set(`line_items[${i}][quantity]`, String(l.quantite));
    form.set(`line_items[${i}][price_data][currency]`, 'eur');
    form.set(`line_items[${i}][price_data][unit_amount]`, String(p.prix * 100));
    form.set(`line_items[${i}][price_data][product_data][name]`, `${p.maison} — ${p.nom} ${p.contenance} ml`);
    form.set(`line_items[${i}][price_data][product_data][metadata][slug]`, p.slug);
  });

  const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form,
  });
  const data = (await res.json()) as { url?: string; error?: { message?: string } };
  if (!res.ok || !data.url) {
    console.error('Stripe checkout error', data.error?.message);
    return NextResponse.json({ message: 'Le paiement est momentanément indisponible.' }, { status: 502 });
  }
  return NextResponse.json({ url: data.url });
}
