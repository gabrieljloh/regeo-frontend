import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  optimizeDeps: {
    exclude: ['maplibre-gl'],
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // 'prompt': o SW novo espera; o app mostra um toast "Atualizar" e só
      // recarrega quando o técnico toca — nunca no meio de um cadastro.
      // A verificação periódica e o toast ficam em src/pwa.ts.
      registerType: 'prompt',
      includeAssets: ['logo-app.svg', 'apple-touch-icon.png'],
      manifest: {
        // id/scope/start_url fixos: garante que o app instalado mantenha a
        // MESMA identidade entre deploys (senão o navegador o trata como um
        // app novo e o usuário precisa reinstalar).
        id: '/',
        scope: '/',
        start_url: '/',
        name: 'ReGeo — Registros de Rede de Água',
        short_name: 'ReGeo',
        description: 'Cadastro de registros de redes de água para técnicos de campo',
        theme_color: '#1976d2',
        background_color: '#ffffff',
        display: 'standalone',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        // Remove os precaches de versões antigas ao ativar o SW novo, evitando
        // que chunks já apagados pelo deploy continuem sendo servidos.
        cleanupOutdatedCaches: true,
      },
    }),
  ],
})
