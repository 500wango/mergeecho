import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'standalone', // For Docker / self-hosted deployments

  // Allow access via ngrok tunnel for dev HMR etc.
  allowedDevOrigins: ['gabriele-semianatomical-gaugeably.ngrok-free.dev'],

  // Security headers (Sprint 5.10)
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
    ];
  },

  // Performance: enable image optimization, compress
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'avatars.githubusercontent.com',
        pathname: '/**',
      },
    ],
  },

  // Experimental for better perf in Next 16
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
};

export default nextConfig;
