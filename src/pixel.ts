export type RGB = [number, number, number]
/** Devolve a cor do ponto, ou null para transparente. */
export type Pintor = (x: number, y: number) => RGB | null

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

export const rgb = (hex: string): RGB => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
]

export const rampa = (...cores: string[]): RGB[] => cores.map(rgb)

/** Escolhe um tom da rampa (0 = primeiro, 1 = último) com pontilhado ordenado. */
export function tom(r: RGB[], v: number, x: number, y: number): RGB {
  const p = Math.min(0.9999, Math.max(0, v)) * (r.length - 1)
  const limiar = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16
  return r[Math.min(r.length - 1, Math.floor(p) + (p % 1 > limiar ? 1 : 0))]
}

export function pintar(w: number, h: number, pintor: Pintor): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  const img = g.createImageData(w, h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const cor = pintor(x, y)
      if (!cor) continue
      const i = (y * w + x) * 4
      img.data[i] = cor[0]
      img.data[i + 1] = cor[1]
      img.data[i + 2] = cor[2]
      img.data[i + 3] = 255
    }
  g.putImageData(img, 0, 0)
  return c
}

export function acaso(semente: number): () => number {
  let a = semente
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Ruído suave em [0, 1). */
export function ruido(semente: number): (x: number, y: number) => number {
  const r = acaso(semente)
  const n = Array.from({ length: 4096 }, r)
  const em = (x: number, y: number) => n[(y & 63) * 64 + (x & 63)]
  return (x, y) => {
    const x0 = Math.floor(x)
    const y0 = Math.floor(y)
    const fx = x - x0
    const fy = y - y0
    const a = em(x0, y0) * (1 - fx) + em(x0 + 1, y0) * fx
    const b = em(x0, y0 + 1) * (1 - fx) + em(x0 + 1, y0 + 1) * fx
    return a * (1 - fy) + b * fy
  }
}
