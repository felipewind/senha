import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

function commit(): string {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7)
  try {
    return execSync('git rev-parse --short=7 HEAD').toString().trim()
  } catch {
    return 'local'
  }
}

export default defineConfig({
  base: '/senha/',
  define: {
    __VERSAO__: JSON.stringify(`v${version} · ${commit()}`),
  },
  plugins: [
    VitePWA({
      // A versão nova espera: só entra quando a pessoa toca em atualizar, no menu.
      registerType: 'prompt',
      injectRegister: false,
      workbox: { globPatterns: ['**/*.{html,js,css,svg,png}'], cleanupOutdatedCaches: true },
      manifest: {
        id: '/senha/',
        name: 'Senha',
        short_name: 'Senha',
        description: 'Descubra a senha de cores antes que a bomba exploda.',
        lang: 'pt-BR',
        display: 'fullscreen',
        orientation: 'portrait',
        background_color: '#000000',
        theme_color: '#000000',
        categories: ['games'],
        icons: [
          { src: 'icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icone-mascara.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
})
