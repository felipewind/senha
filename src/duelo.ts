import type { Nivel } from './niveis'
import type { Modo } from './regras'

export type Jogador = 0 | 1
/** Tentativas usadas para desarmar, ou null se a bomba explodiu. */
export type Desempenho = number | null

export interface Duelo {
  modo: Modo
  nivel: Nivel
  /** Pontos necessários para vencer. */
  meta: number
  pontos: [number, number]
  /** Quem monta a senha neste turno; a outra pessoa desarma. */
  arma: Jogador
  /** Desempenho do primeiro turno da rodada; undefined quando a rodada ainda vai começar. */
  primeiro?: Desempenho
}

export interface Turno {
  duelo: Duelo
  /** Quem acabou de desarmar (ou explodir). */
  jogador: Jogador
  desempenho: Desempenho
  /** null no meio da rodada; ao final, quem pontuou ou 'empate'. */
  rodada: Jogador | 'empate' | null
  vencedor: Jogador | null
}

export const METAS = [1, 3, 5]
export const outro = (j: Jogador): Jogador => (j === 0 ? 1 : 0)
export const nomeJogador = (j: Jogador) => `JOGADOR ${j + 1}`

export function novoDuelo(modo: Modo, nivel: Nivel, meta: number): Duelo {
  return { modo, nivel, meta, pontos: [0, 0], arma: 0 }
}

/** No segundo turno da rodada, o que falta para pontuar; vazio no primeiro turno. */
export function metaDaRodada({ primeiro: n, arma }: Duelo): string[] {
  if (n === undefined) return []
  const quem = nomeJogador(outro(arma))
  if (n === null) return [`${quem}: DESARME PARA PONTUAR`]
  if (n === 1) return [`${quem} NÃO PONTUA NESTA RODADA`, 'DESARME EM 1 PARA EMPATAR']
  return [`${quem}: DESARME EM ${n - 1} OU MENOS PARA PONTUAR`, `EM ${n}, NINGUÉM PONTUA`]
}

/** Versão curta, para a tela de passar o celular. */
export function metaCurta({ primeiro: n }: Duelo): string | null {
  if (n === undefined) return null
  if (n === null) return 'DESARME PARA PONTUAR'
  // Não existe "menos de 1": quem joga depois só pode empatar.
  return n === 1 ? 'DESARME EM 1 PARA EMPATAR' : `DESARME EM MENOS DE ${n} PARA PONTUAR`
}

export function concluirTurno(d: Duelo, desempenho: Desempenho): Turno {
  const jogador = outro(d.arma)
  const base = { ...d, arma: jogador }
  if (d.primeiro === undefined) {
    return { duelo: { ...base, primeiro: desempenho }, jogador, desempenho, rodada: null, vencedor: null }
  }
  // Quem jogou o primeiro turno é quem está armando agora.
  const a = d.primeiro ?? Infinity
  const b = desempenho ?? Infinity
  const rodada = a === b ? 'empate' : a < b ? d.arma : jogador
  const pontos: [number, number] = [...d.pontos]
  if (rodada !== 'empate') pontos[rodada]++
  const vencedor = rodada !== 'empate' && pontos[rodada] >= d.meta ? rodada : null
  return { duelo: { ...base, pontos, primeiro: undefined }, jogador, desempenho, rodada, vencedor }
}
