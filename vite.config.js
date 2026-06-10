/// <reference types="vitest" />
import path from "path"
import { fileURLToPath } from "node:url"
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // Ship ALL CSS in one bundle loaded with the entry, instead of per-route
    // CSS chunks. Lazy routes (React.lazy) otherwise emit separate CSS files
    // that Vite must preload at navigation time — and a single failed/stale/
    // cache-poisoned preload of one of those files throws "Unable to preload
    // CSS for /assets/<Route>-<hash>.css" and dead-ends the page. With CSS not
    // code-split there are no per-route CSS files to fail on. The app is
    // Tailwind-based so the merged stylesheet is only marginally larger.
    cssCodeSplit: false,
  },
  server: {
    // The host's inotify watch limit is exhausted by other tools (VS Code,
    // Chrome) and can't be raised without root, so the native watcher dies
    // with ENOSPC. Polling sidesteps inotify entirely.
    watch: { usePolling: true, interval: 300 },
    // TEMP local-viewing proxy (do NOT commit): browser → local patched backend.
    proxy: { '/api': { target: 'http://127.0.0.1:8000', changeOrigin: true } },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
    css: false,
  },
})
