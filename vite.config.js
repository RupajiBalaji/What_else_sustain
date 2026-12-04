import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  assetsInclude: ['**/*.glb'],
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true
      }
    }
  },
  build: {
    chunkSizeWarningLimit: 1400,
    modulePreload: {
      resolveDependencies: (_filename, deps) =>
        deps.filter((d) => !/vendor-three|vendor-r3f|FarmScene/i.test(d))
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('preload-helper')) return 'vendor-react'
          if (!id.includes('node_modules')) return undefined
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) {
            return 'vendor-react'
          }
          if (/[\\/]node_modules[\\/]three[\\/]/.test(id)) {
            return 'vendor-three'
          }
          if (/[\\/]node_modules[\\/]@react-three[\\/]/.test(id)) {
            return 'vendor-r3f'
          }
          if (/[\\/]node_modules[\\/]framer-motion[\\/]/.test(id)) {
            return 'vendor-framer'
          }
          if (/[\\/]node_modules[\\/]howler[\\/]/.test(id)) {
            return 'vendor-howler'
          }
          return undefined
        }
      }
    }
  }
})
