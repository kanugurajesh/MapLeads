import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Native / Node-heavy libraries used only in route handlers.
  serverExternalPackages: ["better-sqlite3", "exceljs", "jspdf", "jspdf-autotable", "cheerio"],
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
