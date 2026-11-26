import { readFileSync } from "node:fs";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

// /api/* goes to the backend, so the browser only ever talks to one origin (no CORS), as on AWS behind Caddy.
const API_URL = process.env.API_URL ?? "http://localhost:8000";

/** @type {import('next').NextConfig} */
export default {
  env: { NEXT_PUBLIC_APP_VERSION: pkg.version }, // the one place the version is written is package.json
  output: "standalone",
  devIndicators: false, // the round dev badge sits on top of the sidebar footer
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_URL}/api/:path*` }];
  },
};
