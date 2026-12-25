import { expect, test, type Page } from '@playwright/test'
import { CORES, responder, type Cor } from '../src/regras'

const todas: Cor[][] = CORES.flatMap((a) =>
  CORES.flatMap((b) => CORES.flatMap((c) => CORES.map((d) => [a, b, c, d] as Cor[]))),
).filter((s) => new Set(s).size === 4)

async function iniciar(page: Page) {
  const erros: string[] = []
  page.on('pageerror', (e) => erros.push(e.message))
  await page.goto('./')
  await page.getByRole('button', { name: 'Pular abertura' }).click()
  await page.getByRole('button', { name: 'Desarmar bomba' }).click()
  return erros
}

async function palpitar(page: Page, cores: Cor[], n: number) {
  for (const c of cores) await page.getByRole('button', { name: `Colocar ${c}` }).click()
  await page.getByRole('button', { name: 'Cortar o fio' }).click()
  const item = page.locator('#historico li').nth(n)
  await expect(item).toBeAttached()
  const [exatos, deslocados] = (await item.textContent())!.match(/\d+/g)!.map(Number)
  return { exatos, deslocados }
}

test('desarma a bomba deduzindo pelas luzes', async ({ page }) => {
  const erros = await iniciar(page)
  let candidatas = todas
  for (let n = 0; n < 10; n++) {
    const palpite = candidatas[Math.floor(candidatas.length / 2)]
    const r = await palpitar(page, palpite, n)
    if (r.exatos === 4) break
    candidatas = candidatas.filter((s) => {
      const q = responder(s, palpite)
      return q.exatos === r.exatos && q.deslocados === r.deslocados
    })
  }
  await expect(page.locator('#anuncio')).toContainText('Bomba desarmada')
  await page.getByRole('button', { name: 'Menu' }).click()
  await expect(page.getByRole('button', { name: 'Desarmar bomba' })).toBeVisible()
  expect(erros).toEqual([])
})

test('explode depois de dez erros e permite jogar de novo', async ({ page }) => {
  const erros = await iniciar(page)
  // O mesmo palpite errado, repetido até acabar as tentativas.
  const primeiro = await palpitar(page, todas[0], 0)
  test.skip(primeiro.exatos === 4, 'o sorteio coincidiu com o palpite (1 em 360)')
  for (let n = 1; n < 10; n++) await palpitar(page, todas[0], n)
  await expect(page.locator('#anuncio')).toContainText('A bomba explodiu')
  await page.getByRole('button', { name: 'Jogar de novo' }).click()
  await expect(page.locator('#historico li')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Colocar azul' })).toBeEnabled()
  expect(erros).toEqual([])
})
