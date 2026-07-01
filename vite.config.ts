import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import path from 'node:path'

// https://vite.dev/config/
export default defineConfig({
  base: '/dashboard/',
  plugins: [
    // Router plugin must come before the React plugin.
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    // Nest output under dashboard/ so it lines up with the /dashboard/ base path
    // when served from the root of the Vercel deployment.
    outDir: 'dist/dashboard',
    // Keep large viz libs in their own chunks for a lean initial load.
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('echarts') || id.includes('zrender')) return 'echarts'
          if (id.includes('maplibre') || id.includes('react-map-gl')) return 'maplibre'
        },
      },
    },
    chunkSizeWarningLimit: 1200,
  },
})
