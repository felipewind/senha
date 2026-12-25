// Tudo o que fica salvo no aparelho. Sem armazenamento, o jogo segue sem guardar.
import { NIVEIS, type Nivel } from './niveis'
import { CORES, novaPartida, palpitar, TAMANHO, type Cor, type Partida } from './regras'

function ler(chave: string): string | null {
  try {
    return localStorage.getItem(chave)
  } catch {
    return null
  }
}

function gravar(chave: string, valor: string | null): void {
  try {
    if (valor === null) localStorage.removeItem(chave)
    else localStorage.setItem(chave, valor)
  } catch {
    // Modo privado ou cota cheia.
  }
}

// --- Recordes ---------------------------------------------------------------

export interface Recorde {
  tentativas: number
  segundos: number | null
}

const chaveRecorde = (n: Nivel) => `senha.recorde.${n.id}`

export function lerRecorde(nivel: Nivel): Recorde | null {
  try {
    const r = JSON.parse(ler(chaveRecorde(nivel)) ?? 'null')
    if (Number.isInteger(r?.tentativas) && r.tentativas > 0)
      return { tentativas: r.tentativas, segundos: typeof r.segundos === 'number' ? r.segundos : null }
  } catch {
    // Valor corrompido: trata como sem recorde.
  }
  // Na versão 0.1 havia um único recorde, equivalente ao Recruta e sem tempo.
  const antigo = nivel.id === 'recruta' ? Number(ler('senha.recorde.classico')) : 0
  return Number.isInteger(antigo) && antigo > 0 ? { tentativas: antigo, segundos: null } : null
}

export function superou(novo: Recorde, atual: Recorde | null): boolean {
  if (!atual || novo.tentativas !== atual.tentativas) return !atual || novo.tentativas < atual.tentativas
  return novo.segundos !== null && (atual.segundos === null || novo.segundos < atual.segundos)
}

/** Guarda o resultado se for o melhor; devolve true quando é recorde novo. */
export function registrar(nivel: Nivel, novo: Recorde): boolean {
  if (!superou(novo, lerRecorde(nivel))) return false
  gravar(chaveRecorde(nivel), JSON.stringify(novo))
  return true
}

// --- Partida em andamento ---------------------------------------------------

export interface Salva {
  nivel: Nivel
  partida: Partida
  atual: (Cor | null)[]
  decorrido: number
}

const CHAVE_PARTIDA = 'senha.partida'

export function empacotar(s: Salva): string {
  return JSON.stringify({
    v: 1,
    nivel: s.nivel.id,
    senha: s.partida.senha,
    palpites: s.partida.palpites.map((p) => p.cores),
    atual: s.atual,
    decorrido: s.decorrido,
  })
}

/** Refaz a partida a partir do texto salvo; null se estiver inválido ou terminado. */
export function desempacotar(texto: string | null): Salva | null {
  if (!texto) return null
  try {
    const d = JSON.parse(texto)
    const nivel = NIVEIS.find((n) => n.id === d.nivel)
    const cor = (c: unknown): c is Cor => CORES.includes(c as Cor)
    if (d.v !== 1 || !nivel || !d.senha.every(cor) || !d.palpites.flat().every(cor)) return null
    if (d.atual.length !== TAMANHO || !d.atual.every((c: unknown) => c === null || cor(c))) return null
    if (typeof d.decorrido !== 'number' || d.decorrido < 0) return null
    let partida = novaPartida(nivel.tentativas, d.senha)
    for (const p of d.palpites) partida = palpitar(partida, p)
    if (partida.estado !== 'jogando' || (nivel.tempo !== null && d.decorrido >= nivel.tempo)) return null
    return { nivel, partida, atual: d.atual, decorrido: d.decorrido }
  } catch {
    return null
  }
}

export const lerPartida = () => desempacotar(ler(CHAVE_PARTIDA))
export const salvarPartida = (s: Salva | null) => gravar(CHAVE_PARTIDA, s && empacotar(s))
