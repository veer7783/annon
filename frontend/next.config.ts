/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Static export optional for pure Apache hosts without Node.
  // Keep false when using Node.js app on cPanel (recommended for Socket.IO proxy).
  // output: 'standalone',
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
