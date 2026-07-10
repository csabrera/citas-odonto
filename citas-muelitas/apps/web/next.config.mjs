import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@muelitas/shared-types"],
  // Standalone solo en Docker (Linux). En Windows local rompe por symlinks
  // con pnpm workspaces, así que se activa solo cuando NEXT_STANDALONE=true.
  ...(process.env.NEXT_STANDALONE === "true" ? { output: "standalone" } : {}),
  experimental: {
    typedRoutes: false,
    // En un monorepo pnpm, fija la raíz del tracing al root del workspace para
    // que el standalone incluya bien las deps y el server quede en apps/web/.
    outputFileTracingRoot: path.join(__dirname, "../../"),
  },
};

export default nextConfig;
