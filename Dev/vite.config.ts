import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        entryFileNames: "assets/[name]-[hash].min.js",
        chunkFileNames: "assets/[name]-[hash].min.js",
        assetFileNames: "assets/[name]-[hash].[ext]"
      }
    }
  }
});
