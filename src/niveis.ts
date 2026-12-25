import type { Modo } from './regras'

export interface Nivel {
  id: 'recruta' | 'tecnico' | 'especialista'
  nome: string
  provocacao: string
  /** Com 4 cores; para o total da partida, use tentativas(). */
  tentativasBase: number
  /** Segundos no relógio, ou null para jogar sem limite. */
  tempo: number | null
}

export const NIVEIS: Nivel[] = [
  { id: 'recruta', nome: 'Recruta', provocacao: 'SÓ VIM OLHAR', tentativasBase: 10, tempo: null },
  { id: 'tecnico', nome: 'Técnico', provocacao: 'SEI O QUE FAÇO', tentativasBase: 8, tempo: 300 },
  { id: 'especialista', nome: 'Especialista', provocacao: 'ME DÊ O ALICATE', tentativasBase: 6, tempo: 180 },
]

/** Tentativas da partida: a senha de 6 cores ganha 2, porque só informa as posições. */
export const tentativas = (modo: Modo, nivel: Nivel): number => nivel.tentativasBase + (modo.id === 'seis' ? 2 : 0)

/** Nível seguinte (1) ou anterior (-1), se existir. */
export const vizinho = (n: Nivel, passo: 1 | -1): Nivel | null => NIVEIS[NIVEIS.findIndex((x) => x.id === n.id) + passo] ?? null

export function relogio(segundos: number): string {
  const s = Math.min(599, Math.max(0, Math.floor(segundos)))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
