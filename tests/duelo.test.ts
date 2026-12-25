import { describe, expect, it } from 'vitest'
import { concluirTurno, metaCurta, metaDaRodada, novoDuelo, type Desempenho, type Turno } from '../src/duelo'
import { NIVEIS } from '../src/niveis'
import { CLASSICO } from '../src/regras'

/** Joga os turnos em sequência; o jogador 2 desarma primeiro. */
function jogar(meta: number, ...turnos: Desempenho[]): Turno {
  let t!: Turno
  let d = novoDuelo(CLASSICO, NIVEIS[0], meta)
  for (const x of turnos) d = (t = concluirTurno(d, x)).duelo
  return t
}

describe('duelo', () => {
  it('inverte os papéis e só pontua no fim da rodada', () => {
    const t = jogar(5, 4)
    expect(t).toMatchObject({ jogador: 1, rodada: null, vencedor: null })
    expect(t.duelo).toMatchObject({ arma: 1, pontos: [0, 0], primeiro: 4 })
  })

  it.each<[string, Desempenho, Desempenho, 0 | 1 | 'empate', [number, number]]>([
    ['menos tentativas do jogador 2', 4, 5, 1, [0, 1]],
    ['menos tentativas do jogador 1', 6, 5, 0, [1, 0]],
    ['mesmo número', 5, 5, 'empate', [0, 0]],
    ['só o jogador 2 explode', null, 10, 0, [1, 0]],
    ['só o jogador 1 explode', 10, null, 1, [0, 1]],
    ['os dois explodem', null, null, 'empate', [0, 0]],
  ])('%s', (_, dois, um, rodada, pontos) => {
    const t = jogar(5, dois, um)
    expect(t.rodada).toBe(rodada)
    expect(t.duelo.pontos).toEqual(pontos)
    expect(t.duelo.primeiro).toBeUndefined()
    expect(t.duelo.arma).toBe(0)
  })

  it.each<[string, Desempenho, string[], string]>([
    ['desarmou em 4', 4, ['JOGADOR 1: DESARME EM 3 OU MENOS PARA PONTUAR', 'EM 4, NINGUÉM PONTUA'], 'DESARME EM MENOS DE 4 PARA PONTUAR'],
    ['desarmou em 1', 1, ['JOGADOR 1 NÃO PONTUA NESTA RODADA', 'DESARME EM 1 PARA EMPATAR'], 'DESARME EM 1 PARA EMPATAR'],
    ['explodiu', null, ['JOGADOR 1: DESARME PARA PONTUAR'], 'DESARME PARA PONTUAR'],
  ])('diz o que falta para pontuar quando o primeiro %s', (_, primeiro, longa, curta) => {
    const { duelo } = jogar(5, primeiro)
    expect(metaDaRodada(duelo)).toEqual(longa)
    expect(metaCurta(duelo)).toBe(curta)
  })

  it('não dá meta no primeiro turno da rodada', () => {
    for (const d of [novoDuelo(CLASSICO, NIVEIS[0], 5), jogar(5, 4, 5).duelo]) {
      expect(metaDaRodada(d)).toEqual([])
      expect(metaCurta(d)).toBeNull()
    }
  })

  it('termina ao chegar à meta', () => {
    expect(jogar(3, 4, 5, 4, 5).vencedor).toBeNull()
    expect(jogar(3, 4, 5, 4, 5, 4, 5)).toMatchObject({ vencedor: 1, duelo: { pontos: [0, 3] } })
    expect(jogar(1, 5, 4).vencedor).toBe(0)
  })
})
