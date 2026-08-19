import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  root: "github-static",
  base: "./",
  publicDir: "../public",
  plugins: [react()],
  build: {
    outDir: "../desktop-dist",
    emptyOutDir: true,
  },
});
