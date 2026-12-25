import type { Cor } from './regras'
import { acaso, pintar, rampa, rgb, ruido, tom, type RGB } from './pixel'

const PAREDE = rampa('#0a0705', '#17100b', '#251a11', '#382818', '#4d3922', '#66502f')
const METAL = rampa('#0e0e0d', '#1f1f1c', '#33332f', '#4b4a43', '#68665c', '#8b887a', '#b5b19f')
const PELE = rampa('#2a120a', '#56291a', '#874a2d', '#b46f45', '#d6965f', '#efbd86')
const CAPACETE = rampa('#0c100a', '#1c2616', '#303f22', '#495c30', '#697d45', '#93a566')
const FULIGEM = rampa('#050505', '#121110', '#22201d', '#37332e', '#4e4840', '#6a6257')
const LETRA = rampa('#f4efe0', '#c9c2ae', '#8f8a7c', '#56544e', '#2f2a27', '#5a1a0c', '#a3260c', '#e2590f', '#ffb028')
const FOGO = rampa('#070303', '#2a0803', '#5c1204', '#8f2205', '#c23a07', '#e8650b', '#f99a1c', '#fdcf4a', '#fff6c0')

export const PINOS: Record<Cor, RGB[]> = {
  amarelo: rampa('#3a2a00', '#8a6500', '#d9a800', '#ffdc2e', '#fff9b8'),
  laranja: rampa('#3a1200', '#8a3200', '#d95a00', '#ff8a28', '#ffd2a0'),
  vermelho: rampa('#2c0000', '#6e0404', '#b50c0c', '#ec2f25', '#ffb0a0'),
  azul: rampa('#000a34', '#062a7a', '#0e52c8', '#3d8cff', '#c0e0ff'),
  verde: rampa('#002608', '#065216', '#0f8a28', '#36c84a', '#c4ffc0'),
  rosa: rampa('#34002a', '#7a0a62', '#c8309c', '#ff70cc', '#ffd6f2'),
}

// Símbolo 5x5 de cada cor, para quem não distingue os tons.
const SIMBOLOS: Record<Cor, string[]> = {
  amarelo: ['..#..', '..#..', '.###.', '.###.', '#####'],
  laranja: ['#####', '#...#', '#...#', '#...#', '#####'],
  vermelho: ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
  azul: ['.....', '#####', '.....', '#####', '.....'],
  verde: ['..#..', '..#..', '#####', '..#..', '..#..'],
  rosa: ['.#.#.', '#####', '#####', '.###.', '..#..'],
}

const memo = new Map<string, HTMLCanvasElement>()
function guardar(chave: string, criar: () => HTMLCanvasElement): HTMLCanvasElement {
  let c = memo.get(chave)
  if (!c) memo.set(chave, (c = criar()))
  return c
}

export function pino(cor: Cor, d: number): HTMLCanvasElement {
  return guardar(`pino${cor}${d}`, () => {
    const r = d / 2
    const escala = d >= 26 ? 2 : 1
    const canto = Math.floor((d - 5 * escala) / 2)
    return pintar(d, d, (x, y) => {
      const nx = (x + 0.5 - r) / r
      const ny = (y + 0.5 - r) / r
      const q = nx * nx + ny * ny
      if (q > 1) return null
      if (q > 1 - 2.2 / r) return PINOS[cor][0]
      const sx = Math.floor((x - canto) / escala)
      const sy = Math.floor((y - canto) / escala)
      if (SIMBOLOS[cor][sy]?.[sx] === '#') return PINOS[cor][0]
      const nz = Math.sqrt(1 - q)
      const luz = -nx * 0.45 - ny * 0.6 + nz * 0.66
      return tom(PINOS[cor], 0.12 + luz * 0.8, x, y)
    })
  })
}

export function encaixe(d: number, aceso = false): HTMLCanvasElement {
  return guardar(`encaixe${d}${aceso}`, () => {
    const r = d / 2
    return pintar(d, d, (x, y) => {
      const nx = (x + 0.5 - r) / r
      const ny = (y + 0.5 - r) / r
      const q = Math.sqrt(nx * nx + ny * ny)
      if (q > 1) return null
      if (q > 1 - 2 / r) return aceso ? rgb('#c98a1c') : tom(METAL, 0.45 + (nx + ny) * 0.3, x, y)
      return tom(METAL, 0.02 + (ny + 0.4) * 0.12, x, y)
    })
  })
}

/** LED: 'exato' é um disco verde cheio; 'deslocado' é um anel âmbar. */
export function led(tipo: 'exato' | 'deslocado' | 'nada' | 'apagado', d = 11): HTMLCanvasElement {
  return guardar(`led${tipo}${d}`, () =>
    pintar(d, d, (x, y) => {
      const meio = (d - 1) / 2
      const q = (Math.hypot(x - meio, y - meio) * 5) / meio
      if (q > 5.3) return null
      if (tipo === 'exato') return q > 4.4 ? rgb('#0b5c14') : q < 1.8 ? rgb('#e6ffd0') : rgb('#3dea46')
      if (tipo === 'deslocado') return q > 2.9 ? rgb('#ffb52a') : rgb('#1a0f00')
      if (tipo === 'nada') return q > 4.4 ? rgb('#7d776a') : rgb('#0b0a09')
      return q > 4.4 ? rgb('#1d1c19') : rgb('#121110')
    }),
  )
}

export function parede(w: number, h: number): HTMLCanvasElement {
  const n = ruido(7)
  const P = 60
  return pintar(w, h, (x, y) => {
    const linha = Math.floor(y / P)
    const px = (x + (linha & 1) * 30) % P
    const py = y % P
    let v = 0.42 + n(x / 9, y / 9) * 0.3 + n(x / 2, y / 2) * 0.16
    v -= Math.max(0, n(x / 3, y / 40 + 20) - 0.6) * 0.9 * (py / P)
    if (px === 0 || py === 0) v = 0.03
    else if (px === 1 || py === 1) v += 0.22
    else if (px === P - 1 || py === P - 1) v -= 0.25
    const rx = Math.min(px, P - px)
    const ry = Math.min(py, P - py)
    if (Math.hypot(rx - 7, ry - 7) < 2.3) v = rx + ry < 14 ? 0.95 : 0.2
    const borda = Math.abs(x / w - 0.5) * 2
    v *= 1 - borda * borda * 0.45
    v *= 0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, 0.12 + (y / h) * 0.85))
    return tom(PAREDE, v, x, y)
  })
}

/** Placa de metal com chanfro; afundada inverte a luz. */
export function placa(w: number, h: number, claro = 0.42, afundada = false): HTMLCanvasElement {
  return guardar(`placa${w}x${h}|${claro}|${afundada}`, () => {
    const n = ruido(w * 31 + h)
    const arranhoes = acaso(w + h * 7)
    const riscos = Array.from({ length: Math.ceil((w * h) / 1400) }, () => ({
      x: arranhoes() * w,
      y: arranhoes() * h,
      c: 4 + arranhoes() * 12,
    }))
    return pintar(w, h, (x, y) => {
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) return rgb('#060605')
      const sup = x === 1 || y === 1
      const inf = x === w - 2 || y === h - 2
      if (sup || inf) return tom(METAL, sup !== afundada ? claro + 0.34 : claro - 0.28, x, y)
      let v = claro + (n(x / 14, y / 3) - 0.5) * 0.2 + (0.5 - y / h) * 0.14
      for (const r of riscos) if (y === Math.floor(r.y + (x - r.x) * 0.3) && x > r.x && x < r.x + r.c) v += 0.16
      return tom(METAL, v, x, y)
    })
  })
}

// --- Letreiro -------------------------------------------------------------

type Poligono = [number, number][]
const A44: Record<string, Poligono[]> = {
  S: [[[4, 0], [44, 0], [37, 13], [15, 13], [15, 25], [41, 25], [41, 56], [32, 66], [0, 66], [6, 52], [28, 52], [28, 38], [2, 38], [2, 6]]],
  E: [[[2, 0], [44, 0], [37, 13], [15, 13], [15, 26], [35, 26], [29, 39], [15, 39], [15, 52], [43, 52], [36, 66], [2, 66]]],
  N: [[[2, 0], [16, 0], [29, 30], [29, 0], [42, 0], [42, 66], [30, 66], [15, 32], [15, 58], [2, 76]]],
  H: [[[2, 0], [15, 0], [15, 25], [29, 25], [29, 0], [42, 0], [42, 76], [29, 58], [29, 39], [15, 39], [15, 58], [2, 76]]],
  A: [[[2, 12], [12, 0], [32, 0], [42, 12], [42, 66], [29, 66], [29, 43], [15, 43], [15, 58], [2, 76]], [[15, 13], [29, 13], [29, 30], [15, 30]]],
}

function dentro(ps: Poligono[], x: number, y: number): boolean {
  let d = false
  for (const p of ps)
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [xi, yi] = p[i]
      const [xj, yj] = p[j]
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d
    }
  return d
}

export function letreiro(): HTMLCanvasElement {
  return guardar('letreiro', () => {
    const w = 5 * 46 + 4
    const n = ruido(3)
    const cheio = (x: number, y: number) => {
      const i = Math.floor((x - 2) / 46)
      const letra = 'SENHA'[i]
      return letra ? dentro(A44[letra], x - 2 - i * 46 + 0.5, y - 2 + 0.5) : false
    }
    return pintar(w, 82, (x, y) => {
      if (cheio(x, y)) {
        if (!cheio(x - 1, y - 1) || !cheio(x, y - 1)) return rgb('#fffbe8')
        if (!cheio(x + 1, y + 1) || !cheio(x, y + 1)) return rgb('#3a0d05')
        const chanfro = !cheio(x - 3, y - 3) ? -0.1 : !cheio(x + 3, y + 3) ? 0.12 : 0
        return tom(LETRA, y / 74 + (n(x / 5, y / 2) - 0.5) * 0.14 + chanfro, x, y)
      }
      for (let dy = -2; dy <= 1; dy++) for (let dx = -2; dx <= 1; dx++) if (cheio(x + dx, y + dy)) return rgb('#0a0202')
      return null
    })
  })
}

// --- Técnico antibombas ---------------------------------------------------

export type Expressao = 'normal' | 'alivio' | 'susto' | 'fuligem'
export const ROSTO = { w: 42, h: 46 }

/** Tensão vai de 0 (calmo) a 4 (desespero). Olhar: -1, 0 ou 1. */
export function rosto(tensao: number, olhar: number, piscando: boolean, exp: Expressao): HTMLCanvasElement {
  return guardar(`rosto${tensao}|${olhar}|${piscando}|${exp}`, () => {
    const preto = rgb('#0b0503')
    const branco = exp === 'fuligem' ? rgb('#f4f0e4') : rgb('#e8dfcf')
    const pele = exp === 'fuligem' ? FULIGEM : PELE
    const arregalado = exp === 'susto' || exp === 'fuligem' || tensao >= 3
    const n = ruido(11)
    const suor: [number, number][] = [[9, 24], [32, 21], [11, 32], [31, 30], [21, 18]].slice(0, exp === 'fuligem' ? 0 : tensao + 1 - (tensao === 0 ? 1 : 0)) as [number, number][]
    return pintar(ROSTO.w, ROSTO.h, (x, y) => {
      const mx = Math.abs(x - 20.5)
      const lado = x < 20.5 ? -1 : 1
      const luz = (20.5 - x) / 46

      for (const [sx, sy] of suor) {
        if (x === sx && y >= sy && y <= sy + 3) return rgb('#bfe8ff')
        if (x === sx + 1 && (y === sy + 2 || y === sy + 3)) return rgb('#5fa8d8')
      }

      // Capacete, com aba e lanterna.
      if (y < 15) {
        const dy = (y - 15) / 14
        const dx = mx / 18
        if (dx * dx + dy * dy <= 1) {
          if (mx < 4 && y > 5 && y < 12) {
            const q = Math.hypot(mx, y - 8.5)
            return q < 2 ? rgb('#fff6c0') : q < 3.4 ? rgb('#e8b83a') : preto
          }
          if (y === 14) return CAPACETE[0]
          if (exp === 'fuligem') return tom(FULIGEM, 0.45 + luz + dy * -0.25, x, y)
          return tom(CAPACETE, 0.42 + luz * 1.3 - dy * 0.35 + (n(x / 2, y / 2) - 0.5) * 0.15, x, y)
        }
        return null
      }
      if (y < 18 && mx <= 19) return y === 17 ? preto : tom(exp === 'fuligem' ? FULIGEM : CAPACETE, 0.6 + luz, x, y)

      // Protetores de ouvido.
      if (mx >= 15.5 && mx <= 19.5 && y >= 20 && y <= 31) {
        if (mx > 19 || y === 20 || y === 31) return preto
        return tom(METAL, 0.45 + luz * 0.8 + (y - 25) * -0.02, x, y)
      }

      // Pescoço e gola.
      const queixo = y < 32 ? 15 : 15 - (y - 32) * 0.95
      if (mx > queixo) {
        if (y >= 41) {
          const gola = 10 + (y - 41) * 2.4
          return mx < gola ? tom(exp === 'fuligem' ? FULIGEM : CAPACETE, 0.3 + luz - (mx < 8 ? 0.2 : 0), x, y) : null
        }
        if (y >= 36 && mx < 9) return tom(pele, 0.18, x, y)
        return null
      }
      if (mx > queixo - 1) return pele[0]

      // Sobrancelhas: caem para fora quando está com medo, para dentro quando concentrado.
      const inclina = tensao >= 2 || exp === 'susto' || exp === 'fuligem' ? (mx - 7.5) * 0.35 : (7.5 - mx) * 0.3
      const sy = (arregalado ? 19.5 : 21.5) + inclina
      if (mx >= 3 && mx <= 12 && y >= sy && y < sy + 2) return preto

      // Olhos.
      const cx = 7.5
      const alt = piscando ? 0.6 : arregalado ? 3.4 : 2.2
      const ex = (mx - cx) / 4.2
      const ey = (y - 25.5) / alt
      if (ex * ex + ey * ey <= 1) {
        if (piscando) return preto
        const pupila = mx * lado - cx * lado - olhar * 2
        const raio = arregalado ? 0.8 : 1.3
        if (Math.abs(pupila) <= raio && Math.abs(y - 25.5) <= raio + 0.3) return preto
        return branco
      }
      if (ex * ex + ey * ey <= 1.9 && !piscando) return pele[1]

      // Nariz.
      if (y >= 25 && y <= 32 && mx < 1.5 + (y - 25) * 0.35) {
        if (y === 32) return pele[0]
        return tom(pele, x < 20.5 ? 0.86 : 0.45, x, y)
      }

      // Boca.
      if (exp === 'alivio') {
        const curva = 37 - (mx * mx) / 22
        if (mx < 8 && y >= curva - 1.5 && y <= curva + 1.6) return y > curva + 0.8 || mx > 7 ? preto : branco
      } else if (exp === 'susto' || exp === 'fuligem') {
        const q = (mx / 4.5) ** 2 + ((y - 37.5) / 3.6) ** 2
        if (q <= 1) return q > 0.55 ? preto : rgb('#5a0d0d')
      } else if (tensao >= 3) {
        if (mx < 8 && y >= 35 && y <= 39) return y === 35 || y === 39 || mx > 7 || y === 37 || (x & 3) === 0 ? preto : branco
      } else if (mx < 6 && y === (tensao >= 1 && mx > 3 ? 37 : 36)) return preto

      // Barba por fazer e volume do rosto.
      let v = 0.66 + luz * 1.1 - Math.max(0, mx - 9) * 0.045 - Math.max(0, y - 34) * 0.03
      if (y < 20) v -= 0.25
      if (mx > 5 && mx < 11 && y >= 29 && y <= 31) v += 0.12
      if (y >= 33) v -= n(x, y) > 0.5 ? 0.22 : 0.08
      if (exp === 'fuligem') v += (n(x / 3, y / 3) - 0.5) * 0.5
      return tom(pele, v, x, y)
    })
  })
}

// --- Fogo -----------------------------------------------------------------

export class Fogo {
  private readonly calor: Uint8Array
  private readonly tela: HTMLCanvasElement
  private readonly g: CanvasRenderingContext2D
  private readonly img: ImageData
  private resto = 0

  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.calor = new Uint8Array(w * h)
    this.calor.fill(36, w * (h - 1))
    this.tela = document.createElement('canvas')
    this.tela.width = w
    this.tela.height = h
    this.g = this.tela.getContext('2d')!
    this.img = this.g.createImageData(w, h)
    for (let i = 0; i < h; i++) this.passo()
    this.pintar()
  }

  private passo(): void {
    const { w, h, calor } = this
    for (let y = 1; y < h; y++)
      for (let x = 0; x < w; x++) {
        const sorte = (Math.random() * 4) | 0
        const destino = (x - sorte + 1 + w) % w
        const perda = Math.random() < 34 / h ? sorte & 1 : 0
        calor[(y - 1) * w + destino] = Math.max(0, calor[y * w + x] - perda * 2)
      }
  }

  private pintar(): void {
    for (let i = 0; i < this.calor.length; i++) {
      const c = this.calor[i]
      const cor = FOGO[Math.min(8, c >> 2)]
      this.img.data.set([...cor, c < 3 ? 0 : 255], i * 4)
    }
    this.g.putImageData(this.img, 0, 0)
  }

  desenhar(g: CanvasRenderingContext2D, x: number, y: number, dt: number): void {
    this.resto += dt
    if (this.resto > 0.04) {
      this.resto = 0
      this.passo()
      this.pintar()
    }
    g.drawImage(this.tela, x, y)
  }
}

/** Bola de fogo da explosão; idade de 0 a 1. */
export function chama(raio: number, idade: number): HTMLCanvasElement {
  const fase = Math.min(7, Math.floor(idade * 8))
  const r = Math.max(2, Math.round(raio / 3) * 3)
  return guardar(`chama${r}|${fase}`, () => {
    const n = ruido(r + fase * 13)
    return pintar(r * 2, r * 2, (x, y) => {
      const q = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r + (n(x / 4, y / 4) - 0.5) * 0.5
      if (q > 1 - fase * 0.04) return null
      const v = 1.15 - q * 0.65 - fase * 0.12
      return fase >= 6 ? tom(FULIGEM, 0.6 - q * 0.4, x, y) : tom(FOGO, v, x, y)
    })
  })
}

// --- Mostrador de sete segmentos -------------------------------------------

const SEGMENTOS = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg']

export function seteSegmentos(g: CanvasRenderingContext2D, digito: number | null, x: number, y: number, w: number, h: number): void {
  const e = 3
  const m = Math.floor((h - e) / 2)
  const areas: Record<string, [number, number, number, number]> = {
    a: [x + 2, y, w - 4, e],
    b: [x + w - e, y + 2, e, m - 1],
    c: [x + w - e, y + m + 2, e, m - 1],
    d: [x + 2, y + h - e, w - 4, e],
    e: [x, y + m + 2, e, m - 1],
    f: [x, y + 2, e, m - 1],
    g: [x + 2, y + m, w - 4, e],
  }
  const ligados = digito === null ? '' : SEGMENTOS[digito]
  for (const s in areas) {
    const [sx, sy, sw, sh] = areas[s]
    const on = ligados.includes(s)
    g.fillStyle = on ? '#ff2414' : '#2a0604'
    g.fillRect(sx, sy, sw, sh)
    if (on) {
      g.fillStyle = '#ff9078'
      if (sw > sh) g.fillRect(sx + 1, sy + 1, sw - 2, 1)
      else g.fillRect(sx + 1, sy + 1, 1, sh - 2)
    }
  }
}
