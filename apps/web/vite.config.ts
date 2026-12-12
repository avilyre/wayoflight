import process from 'node:process'
import { fileURLToPath } from 'node:url'
import babel from '@rolldown/plugin-babel'
import tailwind from '@tailwindcss/vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import rootManifest from '../../package.json' with { type: 'json' }

export default defineConfig({
  plugins: [react(), babel({ presets: [reactCompilerPreset()] }), tailwind()],
  define: { __APP_VERSION__: JSON.stringify(rootManifest.version) },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    proxy: {
      '/api': process.env.WAYOFLIGHT_API_TARGET ?? 'http://127.0.0.1:3000',
    },
  },
  test: { environment: 'jsdom' },
})
