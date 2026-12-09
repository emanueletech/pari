import preact from "@preact/preset-vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [preact()],
  publicDir: "web/public",
  build: { outDir: "dist", emptyOutDir: true, target: "es2020" },
});
