/// <reference types="vitest" />
import path from "path"
import { fileURLToPath } from "node:url"
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, '')
  return {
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
      // VITE_DEV_POLLING=1 switches the file watcher to polling, for hosts whose
      // inotify watch limit is exhausted (the native watcher dies with ENOSPC).
      watch: env.VITE_DEV_POLLING === '1' ? { usePolling: true, interval: 300 } : undefined,
      // Dev-only proxy for a relative VITE_API_URL (e.g. /api/v1);
      // VITE_DEV_PROXY_TARGET points it at another backend.
      proxy: Object.fromEntries(['/api', '/health'].map((p) => [p, {
        target: env.VITE_DEV_PROXY_TARGET || 'http://127.0.0.1:8000',
        changeOrigin: true,
      }])),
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
      // BUG-54: without this, apiBase.js falls back to the PROD API and any
      // unmocked request in a test hits it. A dead local port fails fast.
      env: { VITE_API_URL: 'http://127.0.0.1:9/api/v1' },
    },
  }
})
