import type { Config } from 'tailwindcss';

export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ivoire: '#F6F1E9',
        marbre: '#EDE6DA',
        or: { DEFAULT: '#C9A24B', clair: '#E8CF8A', profond: '#8F6E2A' },
        laque: '#0E0C0A',
        encre: '#1A1612',
      },
      fontFamily: {
        serif: ['var(--font-serif)', 'Georgia', 'serif'],
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
      },
      letterSpacing: { parfum: '0.15em', logo: '0.42em' },
      transitionTimingFunction: {
        expo: 'cubic-bezier(0.16, 1, 0.3, 1)',
        power3: 'cubic-bezier(0.215, 0.61, 0.355, 1)',
      },
    },
  },
  plugins: [],
} satisfies Config;
