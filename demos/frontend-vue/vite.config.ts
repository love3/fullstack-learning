import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// Base path is provided at build time for GitHub Pages (e.g. /fullstack-learning/vue/).
// Locally it defaults to '/'. See the deploy workflow.
export default defineConfig({
  plugins: [vue()],
  server: { port: 5174, host: true },
  preview: { port: 5174, host: true },
})
