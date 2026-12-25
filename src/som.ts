// Efeitos sintetizados na hora, com timbre simples de placa de som antiga.
import { Musica } from './musica'

let ctx: AudioContext | null = null
let saida: GainNode | null = null
const CHAVE = 'senha.som'
let ligado = ler()
let musica: Musica | null = null
let querMusica = false

function ler(): boolean {
  try {
    return localStorage.getItem(CHAVE) !== 'nao'
  } catch {
    return true
  }
}

export const somLigado = () => ligado

export function alternarSom(): boolean {
  ligado = !ligado
  try {
    localStorage.setItem(CHAVE, ligado ? 'sim' : 'nao')
  } catch {
    // Sem armazenamento, a escolha vale só até fechar.
  }
  if (saida) saida.gain.value = ligado ? 0.5 : 0
  atualizarMusica()
  return ligado
}

/** Os navegadores só liberam áudio depois de um toque. */
export function acordarSom(): void {
  if (!ctx) {
    if (!('AudioContext' in window)) return
    ctx = new AudioContext()
    saida = ctx.createGain()
    saida.gain.value = ligado ? 0.5 : 0
    saida.connect(ctx.destination)
    musica = new Musica(ctx, saida)
  }
  if (ctx.state !== 'running') void ctx.resume()
  atualizarMusica()
}

/** Fora da tela o jogo fica mudo. */
export function dormirSom(): void {
  void ctx?.suspend()
}

function atualizarMusica(): void {
  if (querMusica && ligado) musica?.tocar()
  else musica?.parar()
}

export function tocarMusica(sim: boolean): void {
  querMusica = sim
  atualizarMusica()
}

function nota(freq: number, dur: number, vol = 0.2, tipo: OscillatorType = 'square', fim = freq, atraso = 0): void {
  if (!ctx || !saida || !ligado) return
  const t = ctx.currentTime + atraso
  const o = ctx.createOscillator()
  const v = ctx.createGain()
  o.type = tipo
  o.frequency.setValueAtTime(freq, t)
  o.frequency.exponentialRampToValueAtTime(Math.max(20, fim), t + dur)
  v.gain.setValueAtTime(vol, t)
  v.gain.exponentialRampToValueAtTime(0.001, t + dur)
  o.connect(v).connect(saida)
  o.start(t)
  o.stop(t + dur)
}

function chiado(dur: number, vol: number, corte: number, fim = corte, atraso = 0): void {
  if (!ctx || !saida || !ligado) return
  const t = ctx.currentTime + atraso
  const taxa = 11025
  const b = ctx.createBuffer(1, Math.ceil(dur * taxa), taxa)
  const d = b.getChannelData(0)
  // 8 bits de verdade: poucos degraus de volume.
  for (let i = 0; i < d.length; i++) d[i] = Math.round((Math.random() * 2 - 1) * 8) / 8
  const s = ctx.createBufferSource()
  s.buffer = b
  const f = ctx.createBiquadFilter()
  f.type = 'lowpass'
  f.frequency.setValueAtTime(corte, t)
  f.frequency.exponentialRampToValueAtTime(fim, t + dur)
  const v = ctx.createGain()
  v.gain.setValueAtTime(vol, t)
  v.gain.exponentialRampToValueAtTime(0.001, t + dur)
  s.connect(f).connect(v).connect(saida)
  s.start(t)
}

const vibrar = (p: number | number[]) => {
  if (ligado) navigator.vibrate?.(p)
}

export const som = {
  menu: () => {
    nota(110, 0.12, 0.25, 'sawtooth', 55)
    chiado(0.08, 0.2, 1800)
  },
  encaixar: () => {
    chiado(0.04, 0.35, 5000)
    nota(190, 0.07, 0.2, 'square', 90)
    vibrar(12)
  },
  retirar: () => {
    nota(120, 0.08, 0.18, 'square', 210)
  },
  cortar: () => {
    chiado(0.09, 0.5, 5400, 900)
    nota(900, 0.06, 0.12, 'square', 200)
    vibrar(25)
  },
  ledExato: () => nota(880, 0.14, 0.18, 'square', 1175),
  ledDeslocado: () => nota(440, 0.14, 0.18, 'square'),
  ledNada: () => nota(140, 0.1, 0.16, 'square', 100),
  erro: () => {
    chiado(0.3, 0.45, 5000, 500)
    nota(95, 0.35, 0.3, 'sawtooth', 45)
    vibrar([40, 30, 60])
  },
  bipe: (grave: boolean) => nota(grave ? 980 : 1320, 0.05, 0.1),
  coracao: () => {
    nota(62, 0.14, 0.7, 'sine', 40)
    nota(54, 0.16, 0.55, 'sine', 34, 0.2)
    vibrar([18, 160, 12])
  },
  desarmar: () => {
    ;[262, 330, 392, 523, 659].forEach((f, i) => {
      nota(f, 0.28, 0.16, 'square', f, i * 0.11)
      nota(f / 2, 0.28, 0.14, 'sawtooth', f / 2, i * 0.11)
    })
    vibrar([30, 60, 30])
  },
  pavio: () => nota(1320, 0.9, 0.16, 'square'),
  explodir: () => {
    chiado(2.4, 1, 3800, 60)
    chiado(0.5, 0.8, 1200, 200, 0.18)
    nota(120, 1.6, 0.6, 'sawtooth', 22)
    vibrar([200, 50, 400])
  },
}
