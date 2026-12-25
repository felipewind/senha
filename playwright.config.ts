import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  fullyParallel: true,
  workers: 2,
  use: {
    ...devices['Pixel 7'],
    baseURL: 'http://localhost:4173/senha/',
    // Sem derretimento, nenhum toque dos testes é gasto pulando a transição. fluxo.spec.ts testa com movimento.
    contextOptions: { reducedMotion: 'reduce' },
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173/senha/',
    reuseExistingServer: !process.env.CI,
  },
})
