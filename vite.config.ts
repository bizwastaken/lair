import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'
import pkg from './package.json' with { type: 'json' }

// https://vite.dev/config/
export default defineConfig({
  plugins: [svelte()],
  define: { __BUILD_TIME__: Date.now(), __BUILD_SHA__: JSON.stringify(process.env.GITHUB_SHA ?? ""), __APP_VERSION__: JSON.stringify(pkg.version) },
})
