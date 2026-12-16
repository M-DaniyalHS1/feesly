import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    serverActions: {
      // Parent ka payment screenshot (5 MB tak) form ke saath server action
      // mein jata hai (school logo 1 MB). Baqi form fields ke liye thori jagah.
      bodySizeLimit: "6mb",
    },
  },
  // Parent ke fee link mein secret token hai. Doosri website par click karne par
  // token "Referer" header mein na jaye, aur search engines page save na karein.
  async headers() {
    return [
      {
        source: "/pay/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
