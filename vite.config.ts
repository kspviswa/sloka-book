import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// Relative base: the same build works at a domain root (Cloudflare) and in a sub-folder (GitHub Pages).
export default defineConfig({
  base: './',
  build: { assetsInlineLimit: 0 },
  plugins: [react(), VitePWA({
    registerType: 'autoUpdate',
    manifest: {
      name: 'Sloka Book', short_name: 'Sloka Book', display: 'standalone', start_url: './', scope: './',
      background_color: '#12463e', theme_color: '#12463e',
      icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' }],
    },
    workbox: {
      globPatterns: ['**/*.{js,css,html,svg,woff2}'],
      // Audio and pictures are kept the first time they are used.
      runtimeCaching: [{
        urlPattern: /\.(m4a|jpe?g|png|webp|avif)$/, handler: 'CacheFirst',
        options: { cacheName: 'media', cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 3000 } },
      }],
    },
  })],
})
