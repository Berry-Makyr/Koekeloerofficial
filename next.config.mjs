import './scripts/guard-no-seed-catalog.mjs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProd = process.env.NODE_ENV === 'production';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'plus.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'beachsand.co.za',
      },
      {
        protocol: 'https',
        hostname: '**.fbcdn.net',
      },
      {
        protocol: 'https',
        hostname: '**.facebook.com',
      },
      {
        protocol: 'https',
        hostname: 'firebasestorage.googleapis.com',
      },
      {
        protocol: 'https',
        hostname: 'firebasestorage.stagebeta.kyte.site',
      },
      {
        protocol: 'https',
        hostname: '*.public.blob.vercel-storage.com',
      },
      {
        protocol: 'https',
        hostname: '*.blob.vercel-storage.com',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          ...(isProd
            ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000' }]
            : []),
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "base-uri 'self'",
              "object-src 'none'",
              "frame-ancestors 'self'",
              "form-action 'self' https://www.payfast.co.za https://sandbox.payfast.co.za https://payment.payfast.co.za https://one.ozow.com https://stagingone.ozow.com https://*.ozow.com",
              "frame-src 'self' https://maps.google.com https://www.google.com https://pos.snapscan.io",
              "img-src 'self' data: blob: https://images.unsplash.com https://plus.unsplash.com https://beachsand.co.za https://*.fbcdn.net https://*.facebook.com https://firebasestorage.googleapis.com https://firebasestorage.stagebeta.kyte.site https://*.public.blob.vercel-storage.com https://*.blob.vercel-storage.com https://pos.snapscan.io",
              // Dev refresh needs eval; production bundles do not.
              `script-src 'self' 'unsafe-inline'${isProd ? '' : " 'unsafe-eval'"}`,
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "font-src 'self' data: https://fonts.gstatic.com",
              `connect-src 'self'${isProd ? '' : ' ws: wss:'} https://fonts.googleapis.com https://fonts.gstatic.com https://pos.snapscan.io https://www.payfast.co.za https://sandbox.payfast.co.za https://one.ozow.com https://stagingone.ozow.com`,
            ].join('; '),
          },
        ],
      },
    ];
  },
  webpack: (config) => {
    config.resolve.alias['@'] = path.resolve(__dirname);
    return config;
  },
};

export default nextConfig;
