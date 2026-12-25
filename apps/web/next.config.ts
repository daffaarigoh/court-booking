import type { NextConfig } from "next";
import { fileURLToPath } from "node:url";

const config: NextConfig = {
  // The Docker image only needs the files the server really uses.
  output: process.env.STANDALONE ? "standalone" : undefined,
  outputFileTracingRoot: fileURLToPath(new URL("../..", import.meta.url)),
  poweredByHeader: false,
  // The browser only talks to this site, so the session cookie stays on one address.
  rewrites: async () => [{ source: "/api/:path*", destination: `${process.env.API_URL ?? "http://127.0.0.1:4010"}/:path*` }],
};

export default config;
