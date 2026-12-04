import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  root: __dirname,
  plugins: [react({ jsxRuntime: "classic" }), tailwindcss()],
  resolve: {
    alias: [
      { find: /^react$/, replacement: path.resolve(__dirname, "node_modules/react") },
      { find: /^lucide-react$/, replacement: path.resolve(__dirname, "node_modules/lucide-react") },
      { find: "@", replacement: path.resolve(__dirname, "../src") },
    ],
    dedupe: ["react", "react-dom"],
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: false,
  },
  server: {
    host: "0.0.0.0",
    fs: {
      allow: [path.resolve(__dirname, "..")],
    },
  },
});
