import { expect, test, type Page } from '@playwright/test'
import { CLASSICO, CORES, responder, type Cor } from '../src/regras'

const todas: Cor[][] = CORES.flatMap((a) =>
  CORES.flatMap((b) => CORES.flatMap((c) => CORES.map((d) => [a, b, c, d] as Cor[]))),
).filter((s) => new Set(s).size === 4)

/** Fixa o sorteio em rosa, amarelo, vermelho, verde, para o teste saber que vai errar. */
const fixarSenha = (page: Page) =>
  page.addInitScript(() => {
    crypto.getRandomValues = <T extends ArrayBufferView | null>(v: T): T => {
      ;(v as unknown as Uint32Array).fill(5)
      return v
    }
  })

async function iniciar(page: Page, nivel: string) {
  const erros: string[] = []
  page.on('pageerror', (e) => erros.push(e.message))
  await page.goto('./')
  await page.getByRole('button', { name: 'Pular abertura' }).click()
  await page.getByRole('button', { name: nivel === 'Duelo' ? 'Duelo a dois' : 'Jogar sozinho' }).click()
  if (nivel !== 'Duelo') await page.getByRole('button', { name: nivel }).click()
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
  const erros = await iniciar(page, 'Recruta')
  let candidatas = todas
  for (let n = 0; n < 10; n++) {
    const palpite = candidatas[Math.floor(candidatas.length / 2)]
    const r = await palpitar(page, palpite, n)
    if (r.exatos === 4) break
    candidatas = candidatas.filter((s) => {
      const q = responder(CLASSICO, s, palpite)
      return q.exatos === r.exatos && q.deslocados === r.deslocados
    })
  }
  await expect(page.locator('#anuncio')).toContainText('Bomba desarmada')
  await page.getByRole('button', { name: 'Menu' }).click()
  await expect(page.getByRole('button', { name: 'Jogar sozinho' })).toBeVisible()
  expect(erros).toEqual([])
})

test('explode depois de seis erros no Especialista e permite jogar de novo', async ({ page }) => {
  await fixarSenha(page)
  const erros = await iniciar(page, 'Especialista')
  // O mesmo palpite errado, repetido até acabar as tentativas.
  await palpitar(page, todas[0], 0)
  for (let n = 1; n < 6; n++) await palpitar(page, todas[0], n)
  await expect(page.locator('#anuncio')).toContainText('A bomba explodiu')
  await page.getByRole('button', { name: 'Jogar de novo' }).click()
  await expect(page.locator('#historico li')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Colocar azul' })).toBeEnabled()
  expect(erros).toEqual([])
})

test('pausa, guarda a partida ao recarregar e continua', async ({ page }) => {
  await fixarSenha(page)
  await iniciar(page, 'Técnico')
  await palpitar(page, todas[7], 0)
  await page.getByRole('button', { name: 'Colocar rosa' }).click()
  await page.getByRole('button', { name: 'Pausar' }).click()
  await expect(page.getByRole('button', { name: 'Colocar azul' })).toHaveCount(0)
  await page.reload()
  await page.getByRole('button', { name: 'Pular abertura' }).click()
  await page.getByRole('button', { name: 'Continuar partida' }).click()
  await expect(page.locator('#historico li')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Encaixe 1: rosa. Retirar' })).toBeVisible()
})

async function segurar(page: Page) {
  const alvo = page.getByRole('button', { name: 'Segure para iniciar' })
  const c = (await alvo.boundingBox())!
  await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2)
  await page.mouse.down()
  await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible()
  await page.mouse.up()
}

test('duelo: arma, passa o celular, inverte e pontua', async ({ page }) => {
  const erros = await iniciar(page, 'Duelo')
  const montar = async (senha: Cor[]) => {
    for (const c of senha) await page.getByRole('button', { name: `Colocar ${c}` }).click()
    await page.getByRole('button', { name: 'Armar bomba' }).click()
    await expect(page.getByRole('button', { name: 'Segure para iniciar' })).toBeVisible()
    // Quem recebe o celular não encontra nenhuma cor na página.
    expect(await page.locator('#app').textContent()).not.toMatch(new RegExp(CORES.join('|')))
  }
  const um: Cor[] = ['rosa', 'azul', 'verde', 'amarelo']
  const dois: Cor[] = ['laranja', 'vermelho', 'azul', 'rosa']

  await page.getByRole('button', { name: 'Duelo até 5 pontos. Trocar' }).click()
  await page.getByRole('button', { name: 'Recruta' }).click()
  await montar(um)
  // Um toque curto não começa a partida.
  await page.getByRole('button', { name: 'Segure para iniciar' }).click()
  await expect(page.getByRole('button', { name: 'Segure para iniciar' })).toBeVisible()
  await segurar(page)
  await palpitar(page, um, 0)
  await page.getByRole('button', { name: 'Ver placar' }).click()
  await expect(page.locator('#anuncio')).toContainText('JOGADOR 2 DESARMOU EM 1')

  // Fechar no meio da rodada mantém o duelo.
  await page.reload()
  await page.getByRole('button', { name: 'Pular abertura' }).click()
  await page.getByRole('button', { name: 'Continuar duelo' }).click()
  await montar(dois)
  await segurar(page)
  await palpitar(page, um, 0)
  await palpitar(page, dois, 1)
  await page.getByRole('button', { name: 'Ver placar' }).click()
  await expect(page.locator('#anuncio')).toContainText('JOGADOR 2 VENCEU. Placar: 0 a 1')
  await page.getByRole('button', { name: 'Menu' }).click()
  await expect(page.getByRole('button', { name: 'Continuar duelo' })).toHaveCount(0)
  expect(erros).toEqual([])
})

test('explode quando o relógio zera', async ({ page }) => {
  await page.addInitScript(() => {
    const senha = ['azul', 'rosa', 'verde', 'amarelo']
    localStorage.setItem('senha.partida', JSON.stringify({ v: 1, nivel: 'especialista', senha, palpites: [], atual: [null, null, null, null], decorrido: 178 }))
  })
  await page.goto('./')
  await page.getByRole('button', { name: 'Pular abertura' }).click()
  await page.getByRole('button', { name: 'Continuar partida' }).click()
  await expect(page.locator('#anuncio')).toContainText('A bomba explodiu. A senha era azul, rosa, verde, amarelo', { timeout: 15_000 })
  expect(await page.evaluate(() => localStorage.getItem('senha.partida'))).toBeNull()
})

test('recomeça e sai para o menu direto da partida', async ({ page }) => {
  await fixarSenha(page)
  await iniciar(page, 'Técnico')
  await palpitar(page, todas[0], 0)
  // O primeiro toque só pede confirmação.
  await page.getByRole('button', { name: 'Recomeçar', exact: true }).click()
  await expect(page.locator('#historico li')).toHaveCount(1)
  await page.getByRole('button', { name: 'Toque de novo para recomeçar' }).click()
  await expect(page.locator('#historico li')).toHaveCount(0)
  await page.getByRole('button', { name: 'Sair para o menu' }).click()
  await expect(page.getByRole('button', { name: 'Continuar partida' })).toBeVisible()
})
