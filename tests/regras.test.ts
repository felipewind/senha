import { describe, expect, it } from 'vitest'
import { CLASSICO, CORES, SEIS, esgotarTempo, explicar, novaPartida, palpitar, responder, sortearSenha, type Cor } from '../src/regras'

// Exemplo da página 2 do manual: senha vermelho, azul, rosa, amarelo.
const SENHA: Cor[] = ['vermelho', 'azul', 'rosa', 'amarelo']

describe('responder', () => {
  it.each<[Cor[], number, number]>([
    [['rosa', 'amarelo', 'laranja', 'verde'], 0, 2],
    [['azul', 'verde', 'vermelho', 'amarelo'], 1, 2],
    [['amarelo', 'laranja', 'verde', 'azul'], 0, 2],
    [['vermelho', 'verde', 'azul', 'rosa'], 1, 2],
    [['rosa', 'verde', 'vermelho', 'amarelo'], 1, 2],
    [['verde', 'amarelo', 'vermelho', 'azul'], 0, 3],
    [['azul', 'verde', 'amarelo', 'vermelho'], 0, 3],
    [['rosa', 'vermelho', 'azul', 'amarelo'], 1, 3],
    [['vermelho', 'azul', 'rosa', 'amarelo'], 4, 0],
  ])('confere com o manual: %s', (palpite, exatos, deslocados) => {
    expect(responder(CLASSICO, SENHA, palpite)).toEqual({ exatos, deslocados })
  })
})

describe('Desafio 6 cores', () => {
  // Figura 4 do manual.
  const senha: Cor[] = ['azul', 'verde', 'vermelho', 'laranja', 'rosa', 'amarelo']

  it.each<[Cor[], number]>([
    [['vermelho', 'rosa', 'amarelo', 'laranja', 'verde', 'azul'], 1],
    [['verde', 'vermelho', 'amarelo', 'rosa', 'laranja', 'azul'], 0],
    [['azul', 'verde', 'laranja', 'vermelho', 'amarelo', 'rosa'], 2],
    [senha, 6],
  ])('conta só as posições: %s', (palpite, exatos) => {
    expect(responder(SEIS, senha, palpite)).toEqual({ exatos, deslocados: 0 })
  })

  it('usa as seis cores', () => {
    expect(new Set(sortearSenha(SEIS)).size).toBe(6)
    expect(palpitar(novaPartida(SEIS, 6, senha), senha).estado).toBe('desarmada')
  })
})

it('explica a resposta com os números reais', () => {
  expect(explicar({ exatos: 1, deslocados: 1 })).toBe('1 NO LUGAR CERTO · 1 NA SENHA, MAS FORA DO LUGAR. O JOGO NÃO DIZ QUAIS.')
  expect(explicar({ exatos: 0, deslocados: 3 })).toBe('0 NO LUGAR CERTO · 3 NA SENHA, MAS FORA DO LUGAR. O JOGO NÃO DIZ QUAIS.')
})

describe('sortearSenha', () => {
  it('nunca repete cor', () => {
    for (let i = 0; i < 500; i++) expect(new Set(sortearSenha(CLASSICO)).size).toBe(4)
  })

  it('alcança as 360 combinações', () => {
    const vistas = new Set<string>()
    for (let a = 0; a < 6; a++)
      for (let b = 0; b < 5; b++)
        for (let c = 0; c < 4; c++)
          for (let d = 0; d < 3; d++) {
            const fila = [a, b, c, d]
            vistas.add(sortearSenha(CLASSICO, () => fila.shift()!).join())
          }
    expect(vistas.size).toBe(360)
  })
})

describe('partida', () => {
  const errado: Cor[] = ['verde', 'laranja', 'azul', 'rosa']

  it('desarma ao acertar', () => {
    const p = palpitar(palpitar(novaPartida(CLASSICO, 10, SENHA), errado), SENHA)
    expect(p.estado).toBe('desarmada')
    expect(p.palpites).toHaveLength(2)
    expect(() => palpitar(p, errado)).toThrow()
  })

  it('explode só na última tentativa', () => {
    let p = novaPartida(CLASSICO, 10, SENHA)
    for (let i = 1; i <= 10; i++) {
      expect(p.estado).toBe('jogando')
      p = palpitar(p, errado)
    }
    expect(p.estado).toBe('explodiu')
  })

  it('acertar na última tentativa desarma', () => {
    let p = novaPartida(CLASSICO, 10, SENHA)
    for (let i = 1; i < 10; i++) p = palpitar(p, errado)
    expect(palpitar(p, SENHA).estado).toBe('desarmada')
  })

  it('explode quando o tempo acaba, mas não depois de desarmada', () => {
    expect(esgotarTempo(novaPartida(CLASSICO, 8, SENHA)).estado).toBe('explodiu')
    expect(esgotarTempo(palpitar(novaPartida(CLASSICO, 8, SENHA), SENHA)).estado).toBe('desarmada')
  })

  it('recusa cores repetidas ou faltando', () => {
    const p = novaPartida(CLASSICO, 10, SENHA)
    expect(() => palpitar(p, ['azul', 'azul', 'rosa', 'verde'])).toThrow()
    expect(() => palpitar(p, CORES.slice(0, 3))).toThrow()
  })
})
