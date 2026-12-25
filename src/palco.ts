export interface Botao {
  id: string
  rotulo: string
  x: number
  y: number
  w: number
  h: number
  acao: () => void
  inativo?: boolean
}

const LARGURA_MIN = 240
const ALTURA_MIN = 400

/** Canvas de baixa resolução ampliado, com botões HTML invisíveis por cima. */
export class Palco {
  w = LARGURA_MIN
  h = ALTURA_MIN
  readonly g: CanvasRenderingContext2D
  pressionado: string | null = null
  /** Momento do último toque ou clique com ponteiro. */
  ultimoPonteiro = -Infinity
  private readonly app = document.getElementById('app')!
  private readonly caixa = document.getElementById('palco')!
  private readonly tela = document.getElementById('tela') as HTMLCanvasElement
  private readonly camada = document.getElementById('botoes')!
  private readonly nos = new Map<string, HTMLButtonElement>()
  private acoes = new Map<string, () => void>()

  constructor(aoMudar: () => void) {
    this.g = this.tela.getContext('2d', { alpha: false })!
    this.medir()
    window.addEventListener('resize', () => {
      this.medir()
      aoMudar()
    })
    window.addEventListener('pointerup', () => (this.pressionado = null))
    // Segurar um botão não deve abrir o menu do navegador.
    this.caixa.addEventListener('contextmenu', (e) => e.preventDefault())
    window.addEventListener('pointercancel', () => (this.pressionado = null))
  }

  private medir(): void {
    const e = getComputedStyle(this.app)
    const cssW = this.app.clientWidth - parseFloat(e.paddingLeft) - parseFloat(e.paddingRight)
    const cssH = this.app.clientHeight - parseFloat(e.paddingTop) - parseFloat(e.paddingBottom)
    const dpr = window.devicePixelRatio || 1
    let escala = Math.min((cssW * dpr) / LARGURA_MIN, (cssH * dpr) / ALTURA_MIN)
    // Com pixels grandes, escala inteira deixa todos do mesmo tamanho.
    if (escala >= 3) escala = Math.floor(escala)
    escala = Math.max(escala, 0.5)
    this.w = Math.min(280, Math.floor((cssW * dpr) / escala))
    this.h = Math.min(600, Math.floor((cssH * dpr) / escala))
    this.tela.width = this.w
    this.tela.height = this.h
    this.caixa.style.width = `${(this.w * escala) / dpr}px`
    this.caixa.style.height = `${(this.h * escala) / dpr}px`
    this.g.imageSmoothingEnabled = false
  }

  /** Atualiza os botões mantendo os que já existem, para não perder o foco. */
  botoes(lista: Botao[]): void {
    this.acoes = new Map(lista.map((b) => [b.id, b.acao]))
    for (const [id, no] of this.nos)
      if (!this.acoes.has(id)) {
        no.remove()
        this.nos.delete(id)
      }
    for (const b of lista) {
      let no = this.nos.get(b.id)
      if (!no) {
        no = document.createElement('button')
        no.type = 'button'
        no.dataset.id = b.id
        no.addEventListener('pointerdown', () => {
          this.pressionado = b.id
          this.ultimoPonteiro = performance.now()
        })
        no.addEventListener('click', () => this.acoes.get(b.id)?.())
        this.nos.set(b.id, no)
        this.camada.append(no)
      }
      no.textContent = b.rotulo
      no.disabled = !!b.inativo
      no.style.left = `${(b.x / this.w) * 100}%`
      no.style.top = `${(b.y / this.h) * 100}%`
      no.style.width = `${(b.w / this.w) * 100}%`
      no.style.height = `${(b.h / this.h) * 100}%`
    }
  }
}

export function anunciar(s: string): void {
  document.getElementById('anuncio')!.textContent = s
}
