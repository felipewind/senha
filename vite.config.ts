import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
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
  test: { include: ['tests/**/*.test.ts'] },
})
