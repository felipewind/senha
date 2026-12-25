import { expect, type Page } from '@playwright/test'
import type { Cor } from '../src/regras'

/** Fixa o sorteio em rosa, amarelo, vermelho, verde, para o teste saber que vai errar. */
export const fixarSenha = (page: Page) =>
  page.addInitScript(() => {
    crypto.getRandomValues = <T extends ArrayBufferView | null>(v: T): T => {
      ;(v as unknown as Uint32Array).fill(5)
      return v
    }
  })

/** Quem já viu a abertura e já passou da partida guiada. */
export const veterano = (page: Page) =>
  page.addInitScript(() => {
    localStorage.setItem('senha.abertura', 'sim')
    localStorage.setItem('senha.jogou', 'sim')
  })

export async function palpitar(page: Page, cores: Cor[], n: number) {
  for (const c of cores) await page.getByRole('button', { name: `Colocar ${c}` }).click()
  await page.getByRole('button', { name: 'Cortar o fio' }).click()
  const item = page.locator('#historico li').nth(n)
  await expect(item).toBeAttached()
  const [exatos, deslocados] = (await item.textContent())!.match(/\d+/g)!.map(Number)
  return { exatos, deslocados }
}
