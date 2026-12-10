import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Proxy API traffic through this origin so the HttpOnly admin session
  // cookie stays first-party (the backend lives on a different domain).
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: "https://star-gaze-1o6i.onrender.com/api/:path*",
      },
    ];
  },
};

export default nextConfig;
