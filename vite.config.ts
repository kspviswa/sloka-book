import { cpSync, existsSync, readdirSync } from 'node:fs'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// Relative base: the same build works at a domain root (Cloudflare) and in a sub-folder (GitHub Pages).
const withAudio = readdirSync('books').filter((id) => id[0] !== '_' && existsSync(`books/${id}/audio`))
/** With no audio address set, the sounds on this computer are shipped inside the site. */
const ownAudio = (): Plugin => ({
  name: 'own-audio', apply: 'build',
  writeBundle: ({ dir }) => { for (const id of withAudio) cpSync(`books/${id}/audio`, `${dir}/books/${id}/audio`, { recursive: true }) },
})

export default defineConfig(({ mode }) => ({
  base: './',
  define: { __LOCAL_AUDIO__: JSON.stringify(withAudio) },
  server: { watch: { ignored: ['**/.models/**', '**/sloka-book-audio/**'] } },      // gigabytes of voice models, no use to the page
  build: { assetsInlineLimit: 0 },
  plugins: [react(), !loadEnv(mode, '.', 'VITE_').VITE_AUDIO && ownAudio(), VitePWA({
    registerType: 'autoUpdate',
    manifest: {
      name: 'Sloka Book', short_name: 'Sloka Book', display: 'standalone', start_url: './', scope: './',
      background_color: '#f4f1ea', theme_color: '#f4f1ea',
      icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' }],
    },
    workbox: {
      globPatterns: ['**/*.{js,css,html,svg,woff2}'],
      // Audio and pictures are kept the first time they are used, also when they come from the audio address.
      runtimeCaching: [{
        urlPattern: ({ url }) => /\.(m4a|json|txt|jpe?g|png|webp|avif)$/.test(url.pathname), handler: 'CacheFirst',
        options: { cacheName: 'media', cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 5000 } },
      }],
    },
  })],
}))
