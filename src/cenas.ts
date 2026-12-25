import type { Palco } from './palco'

export interface Cena {
  /** Recalcula posições e botões; chamado ao entrar e ao mudar o tamanho da tela. */
  montar(): void
  desenhar(g: CanvasRenderingContext2D, dt: number): void
  tecla?(e: KeyboardEvent): void
  /** O app saiu da tela. */
  esconder?(): void
  /** Apareceu versão nova ou mudou a possibilidade de instalar. */
  appMudou?(): void
}

export interface Jogo {
  palco: Palco
  ir(cena: Cena, derreter?: boolean): void
}

const consulta = window.matchMedia('(prefers-reduced-motion: reduce)')
export const menosMovimento = () => consulta.matches
