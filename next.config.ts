import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    'http://192.168.1.32:3000',
    'http://192.168.1.32',
    '192.168.1.32',
    'http://192.168.1.*',
  ],
};

export default nextConfig;
