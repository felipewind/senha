// Fonte 5x7 própria: cada letra são 7 linhas de 5 bits.
const L: Record<string, string> = {
  A: '0E11111F111111', B: '1E11111E11111E', C: '0E11101010110E', D: '1E11111111111E',
  E: '1F10101E10101F', F: '1F10101E101010', G: '0E11101711110E', H: '1111111F111111',
  I: '0E04040404040E', J: '0702020202120C', K: '11121418141211', L: '1010101010101F',
  M: '111B1515111111', N: '11191513111111', O: '0E11111111110E', P: '1E11111E101010',
  Q: '0E11111115120D', R: '1E11111E141211', S: '0F10100E01011E', T: '1F040404040404',
  U: '1111111111110E', V: '11111111110A04', W: '11111115151B11', X: '11110A040A1111',
  Y: '11110A04040404', Z: '1F01020408101F',
  0: '0E11131519110E', 1: '040C040404040E', 2: '0E11010608101F', 3: '1E01010E01011E',
  4: '02060A121F0202', 5: '1F101E0101110E', 6: '0608101E11110E', 7: '1F010204080808',
  8: '0E11110E11110E', 9: '0E11110F01020C',
  '.': '00000000000C0C', ',': '000000000C0408', ':': '000C0C000C0C00', ';': '000C0C000C0408',
  '!': '04040404040004', '?': '0E110106040004', '-': '0000001F000000', '+': '0004041F040400',
  '/': '01010204081010', '(': '02040808080402', ')': '08040202020408', _: '0000000000001F',
  '%': '18190204081303', '>': '08040201020408', '<': '02040810080402', '·': '00000004000000',
  '#': '0A0A1F0A1F0A0A', "'": '04040800000000', '"': '0A0A0000000000', '=': '00001F001F0000',
  '*': '00150E1F0E1500', '\\': '10100804020101',
}

// Acentos: pares [x, y] relativos ao topo da letra.
const ACENTOS: Record<string, [number, number][]> = {
  '\u0301': [[3, -3], [2, -2]],
  '\u0300': [[1, -3], [2, -2]],
  '\u0302': [[2, -3], [1, -2], [3, -2]],
  '\u0303': [[1, -3], [2, -3], [4, -3], [0, -2], [3, -2]],
  '\u0327': [[2, 7], [1, 8]],
}

const TOPO = 3
const ALTURA = 12
const cache = new Map<string, HTMLCanvasElement>()

export const larguraTexto = (s: string, escala = 1) => (s.length * 6 - 1) * escala

/** Divide a frase em linhas que cabem na largura, sem cortar palavras. */
export function quebrar(s: string, largura: number): string[] {
  const linhas: string[] = []
  for (const palavra of s.split(' ')) {
    const ultima = linhas.at(-1)
    if (ultima !== undefined && larguraTexto(`${ultima} ${palavra}`) <= largura) linhas[linhas.length - 1] = `${ultima} ${palavra}`
    else linhas.push(palavra)
  }
  return linhas
}

function imagem(s: string, cor: string, escala: number): HTMLCanvasElement {
  const chave = `${escala}|${cor}|${s}`
  const pronta = cache.get(chave)
  if (pronta) return pronta
  if (cache.size > 500) cache.clear()
  const c = document.createElement('canvas')
  c.width = Math.max(1, larguraTexto(s, escala))
  c.height = ALTURA * escala
  const g = c.getContext('2d')!
  g.fillStyle = cor
  const ponto = (x: number, y: number) => g.fillRect(x * escala, (y + TOPO) * escala, escala, escala)
  ;[...s].forEach((letra, i) => {
    const [base, ...marcas] = letra.toUpperCase().normalize('NFD')
    const linhas = L[base]
    if (linhas) {
      for (let y = 0; y < 7; y++) {
        const bits = parseInt(linhas.slice(y * 2, y * 2 + 2), 16)
        for (let x = 0; x < 5; x++) if (bits & (16 >> x)) ponto(i * 6 + x, y)
      }
    }
    for (const m of marcas) for (const [x, y] of ACENTOS[m] ?? []) ponto(i * 6 + x, y)
  })
  cache.set(chave, c)
  return c
}

export interface OpcoesTexto {
  escala?: number
  alinhar?: 'esq' | 'centro' | 'dir'
  sombra?: string
}

export function texto(
  g: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  cor: string,
  { escala = 1, alinhar = 'esq', sombra }: OpcoesTexto = {},
): void {
  const w = larguraTexto(s, escala)
  const x0 = Math.round(alinhar === 'centro' ? x - w / 2 : alinhar === 'dir' ? x - w : x)
  const y0 = Math.round(y) - TOPO * escala
  if (sombra) g.drawImage(imagem(s, sombra, escala), x0 + escala, y0 + escala)
  g.drawImage(imagem(s, cor, escala), x0, y0)
}
