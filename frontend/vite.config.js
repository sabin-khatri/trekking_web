import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({ registerType: 'autoUpdate', includeAssets: ['favicon.svg'], manifest: { name: 'Apex Himalaya Treks', short_name: 'Apex Treks', description: 'Plan your Nepal trekking adventure.', theme_color: '#306e46', background_color: '#ffffff', display: 'standalone', start_url: '/', icons: [{ src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }] }, workbox: { navigateFallback: '/index.html', globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2}'], runtimeCaching: [{ urlPattern: ({ url }) => /^\/api\/(packages|blog|safety|gallery)(\/|$)/.test(url.pathname), handler: 'NetworkFirst', options: { cacheName: 'public-trek-content', expiration: { maxEntries: 80, maxAgeSeconds: 86400 } } }] } }),
  ],
  server: {
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
})
