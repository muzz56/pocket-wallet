import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: '/pocket-wallet/',
  plugins: [react(), tailwindcss()],
  // Recharts is most of the bundle; ~230 kB gzipped total is fine for a demo.
  build: { chunkSizeWarningLimit: 1000 },
})
