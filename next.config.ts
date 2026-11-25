import type { NextConfig } from "next";
import pkg from "./package.json";

// /api/* goes to the backend, so the browser only ever talks to one origin (no CORS), as on AWS behind Caddy.
const API_URL = process.env.API_URL ?? "http://localhost:8000";

const config: NextConfig = {
  env: { NEXT_PUBLIC_APP_VERSION: pkg.version },  // the one place the version is written is package.json
  output: "standalone",
  turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } } },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_URL}/api/:path*` }];
  },
};

export default config;
