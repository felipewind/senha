export const CORES = ['amarelo', 'laranja', 'vermelho', 'azul', 'verde', 'rosa'] as const
export type Cor = (typeof CORES)[number]

export interface Modo {
  id: 'classico' | 'seis'
  nome: string
  tamanho: number
  /** No Desafio 6 cores todas as cores são conhecidas, então só a posição conta. */
  soPosicao: boolean
}

export const CLASSICO: Modo = { id: 'classico', nome: '4 CORES', tamanho: 4, soPosicao: false }
export const SEIS: Modo = { id: 'seis', nome: '6 CORES', tamanho: 6, soPosicao: true }
export const MODOS: Modo[] = [CLASSICO, SEIS]

export interface Resposta {
  /** Cor certa na posição certa (pino preto do manual). */
  exatos: number
  /** Cor certa na posição errada (pino branco do manual). */
  deslocados: number
}

export interface Palpite {
  cores: Cor[]
  resposta: Resposta
}

export interface Partida {
  modo: Modo
  senha: Cor[]
  palpites: Palpite[]
  tentativas: number
  estado: 'jogando' | 'desarmada' | 'explodiu'
}

/** Inteiro uniforme em [0, n). */
export type Sorteio = (n: number) => number

export const sorteioSeguro: Sorteio = (n) => {
  const limite = Math.floor(0x1_0000_0000 / n) * n
  const v = new Uint32Array(1)
  do crypto.getRandomValues(v)
  while (v[0] >= limite)
  return v[0] % n
}

export function sortearSenha(modo: Modo, sorteio: Sorteio = sorteioSeguro): Cor[] {
  const restantes: Cor[] = [...CORES]
  return Array.from({ length: modo.tamanho }, () => restantes.splice(sorteio(restantes.length), 1)[0])
}

export function validar(modo: Modo, cores: readonly Cor[]): void {
  if (cores.length !== modo.tamanho) throw new Error(`São necessárias ${modo.tamanho} cores`)
  if (new Set(cores).size !== cores.length) throw new Error('As cores não podem se repetir')
}

export function responder(modo: Modo, senha: readonly Cor[], palpite: readonly Cor[]): Resposta {
  const exatos = palpite.filter((c, i) => senha[i] === c).length
  if (modo.soPosicao) return { exatos, deslocados: 0 }
  const presentes = palpite.filter((c) => senha.includes(c)).length
  return { exatos, deslocados: presentes - exatos }
}

/** A resposta em palavras, para quem ainda não conhece os símbolos. */
export function explicar({ exatos, deslocados }: Resposta): string {
  return `${exatos} NO LUGAR CERTO · ${deslocados} NA SENHA, MAS FORA DO LUGAR. O JOGO NÃO DIZ ${exatos + deslocados === 1 ? 'QUAL' : 'QUAIS'}.`
}

export function novaPartida(modo: Modo, tentativas: number, senha: Cor[] = sortearSenha(modo)): Partida {
  validar(modo, senha)
  return { modo, senha, tentativas, palpites: [], estado: 'jogando' }
}

export function palpitar(partida: Partida, cores: Cor[]): Partida {
  if (partida.estado !== 'jogando') throw new Error('A partida já terminou')
  validar(partida.modo, cores)
  const resposta = responder(partida.modo, partida.senha, cores)
  const palpites = [...partida.palpites, { cores: [...cores], resposta }]
  const estado =
    resposta.exatos === partida.modo.tamanho
      ? 'desarmada'
      : palpites.length >= partida.tentativas
        ? 'explodiu'
        : 'jogando'
  return { ...partida, palpites, estado }
}

export function esgotarTempo(partida: Partida): Partida {
  return partida.estado === 'jogando' ? { ...partida, estado: 'explodiu' } : partida
}
