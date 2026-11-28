import { fileURLToPath } from 'node:url';

const prototype = process.env.PROTOTYPE === '1';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: fileURLToPath(new URL('.', import.meta.url)),
  transpilePackages: ['three'],
  // Prototype statique (npm run prototype) : export HTML sans serveur
  ...(prototype ? { output: 'export' } : {}),
  images: prototype
    ? { unoptimized: true }
    : { formats: ['image/avif', 'image/webp'], qualities: [75, 90] },
  ...(prototype
    ? {}
    : {
        async headers() {
          return [
            {
              source: '/models/:path*',
              headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
            },
          ];
        },
      }),
};
export default nextConfig;
