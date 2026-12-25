import { describe, expect, it } from 'vitest'
import { concluirTurno, novoDuelo, type Desempenho, type Turno } from '../src/duelo'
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

  it('termina ao chegar à meta', () => {
    expect(jogar(3, 4, 5, 4, 5).vencedor).toBeNull()
    expect(jogar(3, 4, 5, 4, 5, 4, 5)).toMatchObject({ vencedor: 1, duelo: { pontos: [0, 3] } })
    expect(jogar(1, 5, 4).vencedor).toBe(0)
  })
})
