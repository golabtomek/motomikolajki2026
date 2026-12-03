import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cała aplikacja jest dynamiczna (zależna od zalogowanego użytkownika),
  // więc nie korzystamy z Cache Components.
  cacheComponents: false,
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
