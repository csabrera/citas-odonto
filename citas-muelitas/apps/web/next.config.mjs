/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@muelitas/shared-types"],
  // Standalone solo en Docker (Linux). En Windows local rompe por symlinks
  // con pnpm workspaces, así que se activa solo cuando NEXT_STANDALONE=true.
  ...(process.env.NEXT_STANDALONE === "true" ? { output: "standalone" } : {}),
  experimental: {
    typedRoutes: false,
  },
};

export default nextConfig;
