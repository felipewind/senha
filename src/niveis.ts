export interface Nivel {
  id: 'recruta' | 'tecnico' | 'especialista'
  nome: string
  provocacao: string
  tentativas: number
  /** Segundos no relógio, ou null para jogar sem limite. */
  tempo: number | null
}

export const NIVEIS: Nivel[] = [
  { id: 'recruta', nome: 'Recruta', provocacao: 'SÓ VIM OLHAR', tentativas: 10, tempo: null },
  { id: 'tecnico', nome: 'Técnico', provocacao: 'SEI O QUE FAÇO', tentativas: 8, tempo: 300 },
  { id: 'especialista', nome: 'Especialista', provocacao: 'ME DÊ O ALICATE', tentativas: 6, tempo: 180 },
]

export function relogio(segundos: number): string {
  const s = Math.min(599, Math.max(0, Math.floor(segundos)))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
