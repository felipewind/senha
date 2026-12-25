import { describe, expect, it } from 'vitest'
import { desempacotar, empacotar, superou, type Salva } from '../src/guarda'
import { NIVEIS, relogio } from '../src/niveis'
import { novaPartida, palpitar, type Cor } from '../src/regras'

const senha: Cor[] = ['azul', 'rosa', 'verde', 'amarelo']
const errado: Cor[] = ['rosa', 'azul', 'verde', 'laranja']
const nivel = NIVEIS[2]
const salva: Salva = {
  nivel,
  partida: palpitar(novaPartida(nivel.tentativas, senha), errado),
  atual: ['azul', null, null, null],
  decorrido: 42.5,
}

describe('partida salva', () => {
  it('volta igual', () => {
    expect(desempacotar(empacotar(salva))).toEqual(salva)
  })

  it('ignora textos inválidos, partidas terminadas e tempo esgotado', () => {
    const d = JSON.parse(empacotar(salva))
    const ruins = [
      null,
      '',
      '{',
      'null',
      JSON.stringify({ ...d, v: 2 }),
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

it('formata o relógio', () => {
  expect([300, 61.9, 9, 0, -1, 4000].map(relogio)).toEqual(['5:00', '1:01', '0:09', '0:00', '0:00', '9:59'])
})
