/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  serverExternalPackages: ['sql.js'],
  async rewrites() {
    return [
      {
        source: '/api/learn/:path*',
        destination: 'https://learn.microsoft.com/api/contribution/:path*',
      },
    ];
  },
};

export default nextConfig;
