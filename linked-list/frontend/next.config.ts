import type { NextConfig } from 'next';

const backend_url = process.env.BACKEND_URL ?? 'http://127.0.0.1:4000';

const config: NextConfig = {
  reactStrictMode: true,
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '172.*.*.*', '*.local'],
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${backend_url}/api/:path*` }];
  },
};

export default config;
