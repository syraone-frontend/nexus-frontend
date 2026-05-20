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
  server: {
    // The host's inotify watch limit is exhausted by other tools (VS Code,
    // Chrome) and can't be raised without root, so the native watcher dies
    // with ENOSPC. Polling sidesteps inotify entirely.
    watch: { usePolling: true, interval: 300 },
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
