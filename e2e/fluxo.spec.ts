import { expect, test, type Page } from '@playwright/test'
import { fixarSenha, palpitar, veterano } from './apoio'
import type { Cor } from '../src/regras'

const SENHA: Cor[] = ['rosa', 'amarelo', 'vermelho', 'verde']
const ERRADO: Cor[] = ['rosa', 'vermelho', 'azul', 'laranja']
const botao = (page: Page, name: string) => page.getByRole('button', { name })
const anuncio = (page: Page) => page.locator('#anuncio')
const salva = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('senha.partida')!))

test('a primeira partida é guiada até a primeira resposta', async ({ page }) => {
  await fixarSenha(page)
  await page.goto('./')
  await botao(page, 'Pular abertura').click()
  await botao(page, 'Jogar sozinho').click()
  await expect(anuncio(page)).toContainText('10 tentativas, sem limite de tempo. Toque em 4 cores.')
  for (const c of ERRADO) await botao(page, `Colocar ${c}`).click()
  await expect(anuncio(page)).toHaveText('Agora corte o fio.')

  // Sair antes da resposta mantém a guia pendente.
  await botao(page, 'Sair para o menu').click()
  await botao(page, 'Jogar sozinho').click()
  await expect(anuncio(page)).toContainText('Toque em 4 cores.')
  await palpitar(page, ERRADO, 0)
  await expect(anuncio(page)).toContainText('1 NO LUGAR CERTO · 1 NA SENHA, MAS FORA DO LUGAR. O JOGO NÃO DIZ QUAIS.')

  await page.reload()
  await botao(page, 'Jogar sozinho').click()
  await expect(botao(page, 'Recruta')).toBeVisible()
})

test('pede confirmação antes de apagar a partida guardada', async ({ page }) => {
  await veterano(page)
  await page.goto('./')
  await botao(page, 'Jogar sozinho').click()
  await botao(page, 'Técnico').click()
  await botao(page, 'Sair para o menu').click()

  // O duelo é independente e não pede nada.
  await botao(page, 'Duelo a dois').click()
  await botao(page, 'Recruta').click()
  await expect(botao(page, 'Armar bomba')).toBeVisible()
  await botao(page, 'Menu').click()

  await botao(page, 'Jogar sozinho').click()
  await botao(page, 'Especialista').click()
  await expect(botao(page, 'Certeza? Apaga a partida guardada')).toBeVisible()
  expect((await salva(page)).nivel).toBe('tecnico')
  // Sem o segundo toque, volta ao normal.
  await expect(botao(page, 'Certeza?')).toHaveCount(0, { timeout: 8000 })
  await botao(page, 'Especialista').click()
  await botao(page, 'Certeza?').click()
  await expect(botao(page, 'Pausar')).toBeVisible()
  expect((await salva(page)).nivel).toBe('especialista')
  await botao(page, 'Sair para o menu').click()

  await botao(page, 'Duelo a dois').click()
  await botao(page, 'Recruta').click()
  await expect(botao(page, 'Certeza? Apaga o duelo guardado')).toBeVisible()
  await botao(page, 'Voltar').click()
  await expect(botao(page, 'Continuar duelo')).toBeVisible()
})

test('o relógio espera a primeira cor e não para mais', async ({ page }) => {
  await veterano(page)
  await page.goto('./')
  await botao(page, 'Jogar sozinho').click()
  await botao(page, 'Técnico').click()
  await page.waitForTimeout(3000)
  await expect(botao(page, 'Pausar')).toBeDisabled()
  await botao(page, 'Colocar azul').click()
  await botao(page, 'Encaixe 1: azul. Retirar').click()
  await page.waitForTimeout(1000)
  await botao(page, 'Pausar').click()
  const { decorrido } = await salva(page)
  expect(decorrido).toBeGreaterThan(0.8)
  // Espera medida pelo próprio navegador: os 3 s antes da cor não contam.
  expect(decorrido).toBeLessThan(3)

  await botao(page, 'Desligar som').click()
  await expect(botao(page, 'Ligar som')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('senha.som'))).toBe('nao')
})

test('o fim oferece o nível seguinte ou o anterior', async ({ page }) => {
  await fixarSenha(page)
  await veterano(page)
  await page.goto('./')
  await botao(page, 'Jogar sozinho').click()
  await botao(page, 'Técnico').click()
  await palpitar(page, SENHA, 0)
  await botao(page, 'Subir de nível: Especialista').click()
  await expect(anuncio(page)).toContainText('6 tentativas, 3:00')
  for (let n = 0; n < 6; n++) await palpitar(page, ERRADO, n)
  await botao(page, 'Baixar de nível: Técnico').click()
  await expect(anuncio(page)).toContainText('8 tentativas, 5:00')
  await palpitar(page, ERRADO, 0)
  await palpitar(page, SENHA, 1)
  await expect(anuncio(page)).toContainText('RECORDE: 1 · FALTOU 1')
})

test('a abertura completa só aparece uma vez', async ({ page }) => {
  await page.goto('./')
  await botao(page, 'Pular abertura').click()
  await expect(botao(page, 'Jogar sozinho')).toBeVisible()
  await page.reload()
  await expect(botao(page, 'Jogar sozinho')).toBeVisible({ timeout: 2000 })
  await expect(botao(page, 'Pular abertura')).toHaveCount(0)
})

test('6 cores dão 12, 10 e 8 tentativas', async ({ page }) => {
  await veterano(page)
  await page.goto('./')
  await botao(page, 'Jogar sozinho').click()
  await botao(page, 'Senha de 4 cores').click()
  for (const s of ['Recruta: 12', 'Técnico: 10', 'Especialista: 8']) await expect(botao(page, `${s} tentativas`)).toBeVisible()
})

test.describe('com movimento', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } })

  test('tocar pula a transição, a resposta e a explosão sem acionar o que está por baixo', async ({ page }) => {
    await fixarSenha(page)
    await page.addInitScript(() => {
      localStorage.setItem('senha.abertura', 'sim')
      localStorage.setItem('senha.jogou', 'sim')
      const senha = ['rosa', 'amarelo', 'vermelho', 'verde']
      const errado = ['rosa', 'vermelho', 'azul', 'laranja']
      localStorage.setItem('senha.partida', JSON.stringify({ v: 2, modo: 'classico', nivel: 'recruta', duelo: null, senha, palpites: Array(8).fill(errado), atual: errado, decorrido: 5 }))
    })
    await page.goto('./')
    await botao(page, 'Continuar partida').click()
    const cortar = (await botao(page, 'Cortar o fio').boundingBox())!
    const tocar = () => page.touchscreen.tap(cortar.x + cortar.width / 2, cortar.y + cortar.height / 2)

    await tocar()
    await expect(page.locator('#historico li')).toHaveCount(8)
    await expect(botao(page, 'Cortar o fio')).toBeEnabled()
    await tocar()
    await expect(botao(page, 'Cortar o fio')).toHaveCount(0)
    await tocar()
    await expect(page.locator('#historico li')).toHaveCount(9, { timeout: 400 })

    // O toque que pula a resposta cai sobre uma cor, e ela não entra.
    for (const c of ERRADO) await botao(page, `Colocar ${c}`).tap()
    const azul = (await botao(page, 'Colocar azul').boundingBox())!
    await tocar()
    await page.touchscreen.tap(azul.x + azul.width / 2, azul.y + azul.height / 2)
    await expect(page.locator('#historico li')).toHaveCount(10, { timeout: 400 })
    await expect(anuncio(page)).not.toContainText('A bomba explodiu')
    await tocar()
    await expect(anuncio(page)).toContainText('A bomba explodiu', { timeout: 400 })
    await expect(botao(page, 'Jogar de novo')).toBeVisible()
  })

  test('sem toque, a resposta leva o tempo de sempre', async ({ page }) => {
    await fixarSenha(page)
    await veterano(page)
    await page.goto('./')
    await botao(page, 'Jogar sozinho').click()
    await botao(page, 'Recruta').click()
    await page.waitForTimeout(2500)
    for (const c of ERRADO) await botao(page, `Colocar ${c}`).click()
    await botao(page, 'Cortar o fio').click()
    await page.waitForTimeout(1200)
    await expect(page.locator('#historico li')).toHaveCount(0)
    await expect(page.locator('#historico li')).toHaveCount(1)
  })
})

test('só convida a instalar depois da primeira partida terminada', async ({ page }) => {
  await fixarSenha(page)
  await veterano(page)
  const convidar = () => page.evaluate(() => window.dispatchEvent(new Event('beforeinstallprompt')))
  await page.goto('./')
  await convidar()
  await expect(botao(page, 'Instalar no aparelho')).toHaveCount(0)
  await botao(page, 'Jogar sozinho').click()
  await botao(page, 'Recruta').click()
  await palpitar(page, SENHA, 0)
  await expect(botao(page, 'Jogar de novo')).toBeVisible()
  await botao(page, 'Menu').click()
  await expect(botao(page, 'Instalar no aparelho')).toBeVisible()
})
