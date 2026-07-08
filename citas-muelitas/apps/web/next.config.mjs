/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@muelitas/shared-types"],
  experimental: {
    typedRoutes: false,
  },
};

export default nextConfig;
