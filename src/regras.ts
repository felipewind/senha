export const CORES = ['amarelo', 'laranja', 'vermelho', 'azul', 'verde', 'rosa'] as const
export type Cor = (typeof CORES)[number]

export const TAMANHO = 4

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

export function sortearSenha(sorteio: Sorteio = sorteioSeguro): Cor[] {
  const restantes: Cor[] = [...CORES]
  return Array.from({ length: TAMANHO }, () => restantes.splice(sorteio(restantes.length), 1)[0])
}

export function validar(cores: readonly Cor[]): void {
  if (cores.length !== TAMANHO) throw new Error(`São necessárias ${TAMANHO} cores`)
  if (new Set(cores).size !== cores.length) throw new Error('As cores não podem se repetir')
}

export function responder(senha: readonly Cor[], palpite: readonly Cor[]): Resposta {
  const exatos = palpite.filter((c, i) => senha[i] === c).length
  const presentes = palpite.filter((c) => senha.includes(c)).length
  return { exatos, deslocados: presentes - exatos }
}

export function novaPartida(tentativas: number, senha: Cor[] = sortearSenha()): Partida {
  validar(senha)
  return { senha, tentativas, palpites: [], estado: 'jogando' }
}

export function palpitar(partida: Partida, cores: Cor[]): Partida {
  if (partida.estado !== 'jogando') throw new Error('A partida já terminou')
  validar(cores)
  const resposta = responder(partida.senha, cores)
  const palpites = [...partida.palpites, { cores: [...cores], resposta }]
  const estado =
    resposta.exatos === TAMANHO
      ? 'desarmada'
      : palpites.length >= partida.tentativas
        ? 'explodiu'
        : 'jogando'
  return { ...partida, palpites, estado }
}

export function esgotarTempo(partida: Partida): Partida {
  return partida.estado === 'jogando' ? { ...partida, estado: 'explodiu' } : partida
}
