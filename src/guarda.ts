// Tudo o que fica salvo no aparelho. Sem armazenamento, o jogo segue sem guardar.
import { NIVEIS, tentativas, type Nivel } from './niveis'
import { METAS, type Desempenho, type Duelo } from './duelo'
import { CLASSICO, CORES, MODOS, novaPartida, palpitar, type Cor, type Modo, type Partida } from './regras'

/** Só quando o aparelho não deixa guardar: vale até fechar o jogo. */
const memoria = new Map<string, string>()

function ler(chave: string): string | null {
  try {
    return memoria.get(chave) ?? localStorage.getItem(chave)
  } catch {
    return null
  }
}

function gravar(chave: string, valor: string | null): void {
  try {
    if (valor === null) localStorage.removeItem(chave)
    else localStorage.setItem(chave, valor)
    memoria.delete(chave)
  } catch {
    // Modo privado ou cota cheia.
    if (valor === null) memoria.delete(chave)
    else memoria.set(chave, valor)
  }
}

// --- Recordes ---------------------------------------------------------------

export interface Recorde {
  tentativas: number
  segundos: number | null
}

const chaveRecorde = (m: Modo, n: Nivel) => `senha.recorde.${m.id === 'classico' ? '' : `${m.id}.`}${n.id}`

export function lerRecorde(modo: Modo, nivel: Nivel): Recorde | null {
  try {
    const r = JSON.parse(ler(chaveRecorde(modo, nivel)) ?? 'null')
    if (Number.isInteger(r?.tentativas) && r.tentativas > 0)
      return { tentativas: r.tentativas, segundos: typeof r.segundos === 'number' ? r.segundos : null }
  } catch {
    // Valor corrompido: trata como sem recorde.
  }
  // Na versão 0.1 havia um único recorde, equivalente ao Recruta e sem tempo.
  const antigo = modo.id === 'classico' && nivel.id === 'recruta' ? Number(ler('senha.recorde.classico')) : 0
  return Number.isInteger(antigo) && antigo > 0 ? { tentativas: antigo, segundos: null } : null
}

export function superou(novo: Recorde, atual: Recorde | null): boolean {
  if (!atual || novo.tentativas !== atual.tentativas) return !atual || novo.tentativas < atual.tentativas
  return novo.segundos !== null && (atual.segundos === null || novo.segundos < atual.segundos)
}

/** Quanto faltou para o recorde, numa vitória que não o superou. */
export function faltou(recorde: Recorde, tentativas: number): string {
  const d = tentativas - recorde.tentativas
  return `RECORDE: ${recorde.tentativas} · FALTOU ${d > 0 ? d : 'TEMPO'}`
}

/** Guarda o resultado se for o melhor; devolve true quando é recorde novo. */
export function registrar(modo: Modo, nivel: Nivel, novo: Recorde): boolean {
  if (!superou(novo, lerRecorde(modo, nivel))) return false
  gravar(chaveRecorde(modo, nivel), JSON.stringify(novo))
  return true
}

// --- Partida em andamento ---------------------------------------------------

export interface Salva {
  modo: Modo
  nivel: Nivel
  duelo: Duelo | null
  /** null quando, no duelo, a próxima senha ainda não foi armada. */
  partida: Partida | null
  atual: (Cor | null)[]
  decorrido: number
}

export function empacotar(s: Salva): string {
  const { duelo: d, partida: p } = s
  return JSON.stringify({
    v: 2,
    modo: s.modo.id,
    nivel: s.nivel.id,
    duelo: d && { meta: d.meta, pontos: d.pontos, arma: d.arma, primeiro: d.primeiro },
    senha: p?.senha ?? null,
    palpites: p?.palpites.map((x) => x.cores) ?? [],
    atual: s.atual,
    decorrido: s.decorrido,
  })
}

/** Refaz a partida a partir do texto salvo; null se estiver inválido ou terminado. */
export function desempacotar(texto: string | null): Salva | null {
  if (!texto) return null
  try {
    const d = JSON.parse(texto)
    // A versão 1 só tinha o Clássico contra o computador.
    if (d.v !== 1 && d.v !== 2) return null
    const modo = d.v === 1 ? CLASSICO : MODOS.find((m) => m.id === d.modo)
    const nivel = NIVEIS.find((n) => n.id === d.nivel)
    if (!modo || !nivel) return null
    const duelo = d.duelo ? lerPlacar(d.duelo, modo, nivel) : null
    if (d.duelo && !duelo) return null
    if (!d.senha) return duelo && { modo, nivel, duelo, partida: null, atual: [], decorrido: 0 }

    const cor = (c: unknown): c is Cor => CORES.includes(c as Cor)
    if (!d.senha.every(cor) || !d.palpites.flat().every(cor)) return null
    if (d.atual.length !== modo.tamanho || !d.atual.every((c: unknown) => c === null || cor(c))) return null
    if (typeof d.decorrido !== 'number' || d.decorrido < 0) return null
    let partida = novaPartida(modo, tentativas(modo, nivel), d.senha)
    for (const p of d.palpites) partida = palpitar(partida, p)
    if (partida.estado !== 'jogando' || (nivel.tempo !== null && d.decorrido >= nivel.tempo)) return null
    return { modo, nivel, duelo, partida, atual: d.atual, decorrido: d.decorrido }
  } catch {
    return null
  }
}

function lerPlacar(d: Record<string, unknown>, modo: Modo, nivel: Nivel): Duelo | null {
  const pontos = d.pontos as [number, number]
  const natural = (n: unknown) => Number.isInteger(n) && (n as number) >= 0
  if (!METAS.includes(d.meta as number) || (d.arma !== 0 && d.arma !== 1)) return null
  if (pontos.length !== 2 || !pontos.every((p) => natural(p) && p < (d.meta as number))) return null
  if (d.primeiro !== undefined && d.primeiro !== null && !natural(d.primeiro)) return null
  return { modo, nivel, meta: d.meta as number, pontos, arma: d.arma, primeiro: d.primeiro as Desempenho | undefined }
}

const chavePartida = (duelo: boolean) => (duelo ? 'senha.duelo' : 'senha.partida')

export function lerPartida(duelo: boolean): Salva | null {
  const s = desempacotar(ler(chavePartida(duelo)))
  return s && !!s.duelo === duelo ? s : null
}

export const salvarPartida = (s: Salva) => gravar(chavePartida(!!s.duelo), empacotar(s))
export const apagarPartida = (duelo: boolean) => gravar(chavePartida(duelo), null)

// --- Primeira vez -----------------------------------------------------------

/** Já viu a resposta de um palpite no modo solo; até lá, a partida é guiada. */
export const jaJogou = () => ler('senha.jogou') === 'sim'
export const marcarJogou = () => gravar('senha.jogou', 'sim')

/** Já terminou uma partida solo ou um turno de duelo; só então o jogo oferece a instalação. */
export const jaTerminou = () => ler('senha.terminou') === 'sim'
export const marcarTerminou = () => gravar('senha.terminou', 'sim')

/** A abertura completa só aparece uma vez. */
export const viuAbertura = () => ler('senha.abertura') === 'sim'
export const marcarAbertura = () => gravar('senha.abertura', 'sim')

/** Quem já jogava antes de a marca existir não precisa da partida guiada. Chamada ao abrir o jogo. */
export function reconhecerVeterano(): void {
  if (ler('senha.jogou') !== null) return
  const temRecorde = MODOS.some((m) => NIVEIS.some((n) => lerRecorde(m, n)))
  if (temRecorde) marcarTerminou()
  const veterano = temRecorde || !!lerPartida(false)?.partida?.palpites.length
  gravar('senha.jogou', veterano ? 'sim' : 'nao')
}

// --- Preferências -----------------------------------------------------------

export const lerModo = (): Modo => MODOS.find((m) => m.id === ler('senha.modo')) ?? CLASSICO
export const guardarModo = (m: Modo) => gravar('senha.modo', m.id)
export const lerMeta = (): number => METAS.find((m) => String(m) === ler('senha.meta')) ?? 5
export const guardarMeta = (m: number) => gravar('senha.meta', String(m))
