import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Base path is provided at build time for GitHub Pages (e.g. /fullstack-learning/react/).
// Locally it defaults to '/'. See the deploy workflow.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, host: true },
  preview: { port: 5173, host: true },
})
