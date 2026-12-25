import { expect, test } from '@playwright/test'

test('abre e joga sem internet depois da primeira visita', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)

  await context.setOffline(true)
  await page.reload()
  await page.getByRole('button', { name: 'Pular abertura' }).click()
  await page.getByRole('button', { name: 'Jogar sozinho' }).click()
  await page.getByRole('button', { name: 'Recruta' }).click()
  await page.getByRole('button', { name: 'Colocar azul' }).click()
  await expect(page.getByRole('button', { name: 'Encaixe 1: azul. Retirar' })).toBeEnabled()
})

test('o manifesto permite instalar', async ({ page, request }) => {
  await page.goto('./')
  const url = new URL((await page.locator('link[rel="manifest"]').getAttribute('href'))!, page.url())
  const m = await (await request.get(url.href)).json()
  expect(m).toMatchObject({ short_name: 'Senha', start_url: '/senha/', scope: '/senha/', display: 'fullscreen' })
  for (const { src } of m.icons) {
    const r = await request.get(new URL(src, url).href)
    expect(r.headers()['content-type']).toBe('image/png')
  }
})
