import { defineConfig } from "vite";

// The game is served from a folder on Toki, so every path in the build is relative.
export default defineConfig({
  base: "./",
  build: { target: "es2020", chunkSizeWarningLimit: 900 },
  server: { port: 5199 },
});
