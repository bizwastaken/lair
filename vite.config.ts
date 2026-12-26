import { svelte } from '@sveltejs/vite-plugin-svelte'
import { execFileSync } from 'node:child_process'
import { defineConfig } from 'vite'
import pkg from './package.json' with { type: 'json' }

// The update check uses this to tell whether a download holds everything this copy has.
function commit() {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA
  try { return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() } catch { return '' }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [svelte()],
  define: { __BUILD_TIME__: Date.now(), __BUILD_SHA__: JSON.stringify(commit()), __APP_VERSION__: JSON.stringify(pkg.version) },
})
