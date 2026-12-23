import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const portal = process.env.VITE_PORTAL === '1'

// https://vite.dev/config/
export default defineConfig({
  base: portal ? './' : '/',
  plugins: [react()],
  build: {
    outDir: portal ? 'dist-portal' : 'dist',
  },
})
