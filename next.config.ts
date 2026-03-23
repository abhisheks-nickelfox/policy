import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    'http://192.168.1.32:3000',
    'http://192.168.1.32',
    '192.168.1.32',
    'http://192.168.1.*',
  ],

  webpack: (config, { isServer }) => {
    // pdfjs-dist tries to require 'canvas' which is not available in Vercel's
    // build environment. Stub it out so the build succeeds.
    if (!isServer) {
      config.resolve.alias.canvas = false;
    }
    return config;
  },
};

export default nextConfig;
