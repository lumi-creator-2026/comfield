import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, Manrope } from 'next/font/google';
import './globals.css';

const serif = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-serif',
  display: 'swap',
});
const sans = Manrope({
  subsets: ['latin'],
  weight: ['200', '300', '400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Scentparfums — Parfums de luxe & niche',
  description:
    'Scentparfums, l’art du parfum d’exception. Oman Luxury, Sospiro, Xerjoff, Matière Première, Rosendo Mateu : une galerie de flacons rares à découvrir en 3D, livrés avec soin.',
  keywords: ['parfum de luxe', 'parfum de niche', 'Oman Luxury', 'Sospiro', 'Xerjoff Naxos', 'Matière Première', 'Rosendo Mateu', 'parfumerie en ligne'],
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    locale: 'fr_FR',
    url: '/',
    siteName: 'Scentparfums',
    title: 'Scentparfums — L’art du parfum d’exception',
    description: 'Quinze flacons rares dans un palais de marbre et d’or. Faites-les tourner, choisissez le vôtre.',
    images: [{ url: '/images/collection.png', width: 1199, height: 1312, alt: 'La collection Scentparfums présentée sur des colonnes de marbre' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Scentparfums — L’art du parfum d’exception',
    description: 'Quinze flacons rares dans un palais de marbre et d’or.',
    images: ['/images/collection.png'],
  },
  icons: { icon: '/favicon.svg' },
};

export const viewport: Viewport = {
  themeColor: '#F6F1E9',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${serif.variable} ${sans.variable}`}>
      <body className="bg-ivoire font-sans text-encre antialiased">{children}</body>
    </html>
  );
}
