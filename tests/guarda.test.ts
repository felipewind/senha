import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apagarPartida, desempacotar, empacotar, faltou, jaJogou, jaTerminou, lerPartida, marcarJogou, reconhecerVeterano, registrar, salvarPartida, superou, type Salva } from '../src/guarda'
import { NIVEIS, relogio, tentativas, vizinho } from '../src/niveis'
import { novoDuelo, concluirTurno } from '../src/duelo'
import { CLASSICO, novaPartida, palpitar, SEIS, type Cor } from '../src/regras'

const senha: Cor[] = ['azul', 'rosa', 'verde', 'amarelo']
const errado: Cor[] = ['rosa', 'azul', 'verde', 'laranja']
const nivel = NIVEIS[2]
const salva: Salva = {
  modo: CLASSICO,
  nivel,
  duelo: null,
  partida: palpitar(novaPartida(CLASSICO, tentativas(CLASSICO, nivel), senha), errado),
  atual: ['azul', null, null, null],
  decorrido: 42.5,
}

let aparelho: Map<string, string>
beforeEach(() => {
  aparelho = new Map()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => aparelho.get(k) ?? null,
    setItem: (k: string, v: string) => void aparelho.set(k, v),
    removeItem: (k: string) => void aparelho.delete(k),
  })
})

describe('partida solo e duelo guardados', () => {
  it('são independentes: trocar ou apagar um não mexe no outro', () => {
    const duelo: Salva = { modo: SEIS, nivel, duelo: novoDuelo(SEIS, nivel, 3), partida: null, atual: [], decorrido: 0 }
    salvarPartida(salva)
    expect(lerPartida(true)).toBeNull()
    salvarPartida(duelo)
    expect(lerPartida(false)).toEqual(salva)
    apagarPartida(false)
    expect(lerPartida(false)).toBeNull()
    expect(lerPartida(true)).toEqual(duelo)
  })
})

describe('já jogou', () => {
  it('começa pendente e fica marcado', () => {
    reconhecerVeterano()
    expect(jaJogou()).toBe(false)
    marcarJogou()
    reconhecerVeterano()
    expect(jaJogou()).toBe(true)
  })

  it('reconhece quem já tinha recorde ou partida com palpite', () => {
    registrar(SEIS, nivel, { tentativas: 5, segundos: 60 })
    reconhecerVeterano()
    expect([jaJogou(), jaTerminou()]).toEqual([true, true])
    aparelho.clear()
    salvarPartida(salva)
    reconhecerVeterano()
    expect(jaJogou()).toBe(true)
  })

  it('sair no meio da partida guiada não conta', () => {
    reconhecerVeterano()
    salvarPartida(salva)
    reconhecerVeterano()
    expect(jaJogou()).toBe(false)
  })

  it('o duelo não conta', () => {
    salvarPartida({ modo: SEIS, nivel, duelo: novoDuelo(SEIS, nivel, 3), partida: null, atual: [], decorrido: 0 })
    reconhecerVeterano()
    expect(jaJogou()).toBe(false)
  })

  it('vale até fechar quando o aparelho não guarda nada', () => {
    const nega = () => {
      throw new Error('bloqueado')
    }
    vi.stubGlobal('localStorage', { getItem: nega, setItem: nega, removeItem: nega })
    marcarJogou()
    expect(jaJogou()).toBe(true)
  })
})

describe('partida salva', () => {
  it('volta igual', () => {
    expect(desempacotar(empacotar(salva))).toEqual(salva)
  })

  it('lê a partida salva pela versão 0.2', () => {
    const { modo, duelo, ...v1 } = JSON.parse(empacotar(salva))
    expect([modo, duelo]).toEqual(['classico', null])
    expect(desempacotar(JSON.stringify({ ...v1, v: 1 }))).toEqual(salva)
  })

  it('guarda o duelo no meio da rodada, com e sem senha armada', () => {
    const duelo = concluirTurno(novoDuelo(SEIS, nivel, 3), null).duelo
    const semSenha: Salva = { modo: SEIS, nivel, duelo, partida: null, atual: [], decorrido: 0 }
    expect(desempacotar(empacotar(semSenha))).toEqual(semSenha)
    const comSenha: Salva = {
      ...semSenha,
      partida: novaPartida(SEIS, tentativas(SEIS, nivel)),
      atual: Array(6).fill(null),
    }
    expect(desempacotar(empacotar(comSenha))).toEqual(comSenha)
  })

  it('ignora textos inválidos, partidas terminadas e tempo esgotado', () => {
    const d = JSON.parse(empacotar(salva))
    const ruins = [
      null,
      '',
      '{',
      'null',
      JSON.stringify({ ...d, v: 3 }),
      JSON.stringify({ ...d, nivel: 'x' }),
      JSON.stringify({ ...d, senha: ['azul', 'azul', 'rosa', 'verde'] }),
      JSON.stringify({ ...d, senha: ['roxo', 'azul', 'rosa', 'verde'] }),
      JSON.stringify({ ...d, palpites: [senha] }),
      JSON.stringify({ ...d, decorrido: 180 }),
    ]
    for (const r of ruins) expect(desempacotar(r)).toBeNull()
  })
})

describe('recorde', () => {
  it('prefere menos tentativas e desempata pelo tempo', () => {
    const atual = { tentativas: 5, segundos: 60 }
    expect(superou({ tentativas: 9, segundos: 1 }, null)).toBe(true)
    expect(superou({ tentativas: 4, segundos: 99 }, atual)).toBe(true)
    expect(superou({ tentativas: 5, segundos: 59 }, atual)).toBe(true)
    expect(superou({ tentativas: 5, segundos: 60 }, atual)).toBe(false)
    expect(superou({ tentativas: 6, segundos: 1 }, atual)).toBe(false)
  })
})

it('diz quanto faltou para o recorde', () => {
  expect(faltou({ tentativas: 4, segundos: 60 }, 6)).toBe('RECORDE: 4 · FALTOU 2')
  expect(faltou({ tentativas: 4, segundos: 60 }, 4)).toBe('RECORDE: 4 · FALTOU TEMPO')
})

it('dá 2 tentativas a mais na senha de 6 cores', () => {
  expect(NIVEIS.map((n) => [tentativas(CLASSICO, n), tentativas(SEIS, n)])).toEqual([[10, 12], [8, 10], [6, 8]])
})

it('partida antiga de 6 cores continua abrindo, com as tentativas novas', () => {
  const senha = ['azul', 'verde', 'vermelho', 'laranja', 'rosa', 'amarelo']
  const palpites = Array(5).fill([...senha].reverse())
  const texto = JSON.stringify({ v: 2, modo: 'seis', nivel: 'especialista', duelo: null, senha, palpites, atual: Array(6).fill(null), decorrido: 20 })
  expect(desempacotar(texto)?.partida).toMatchObject({ tentativas: 8, estado: 'jogando' })
})

it('encontra o nível acima e abaixo', () => {
  expect(NIVEIS.map((n) => [vizinho(n, -1)?.id, vizinho(n, 1)?.id])).toEqual([
    [undefined, 'tecnico'],
    ['recruta', 'especialista'],
    ['tecnico', undefined],
  ])
})

it('formata o relógio', () => {
  expect([300, 61.9, 9, 0, -1, 4000].map(relogio)).toEqual(['5:00', '1:01', '0:09', '0:00', '0:00', '9:59'])
})
