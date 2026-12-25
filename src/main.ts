import './style.css'
import { menosMovimento, type Cena, type Jogo } from './cenas'
import { reconhecerVeterano, viuAbertura } from './guarda'
import { aoMudarApp } from './instalar'
import { Palco } from './palco'
import { acordarSom, dormirSom } from './som'
import { CenaAbertura, CenaMenu } from './telas'

document.documentElement.dataset.versao = __VERSAO__

const palco = new Palco(() => cena.montar())

/** A imagem antiga escorre em colunas e revela a cena nova. */
class Derretimento {
  private readonly foto = document.createElement('canvas')
  private readonly colunas: number[] = []

  constructor(tela: HTMLCanvasElement) {
    this.foto.width = tela.width
    this.foto.height = tela.height
    this.foto.getContext('2d')!.drawImage(tela, 0, 0)
    let atraso = Math.random() * 16
    for (let x = 0; x < tela.width; x += 2) {
      atraso = Math.min(16, Math.max(0, atraso + (Math.random() - 0.5) * 9))
      this.colunas.push(-atraso)
    }
  }

  desenhar(g: CanvasRenderingContext2D, dt: number): boolean {
    let falta = false
    const { width, height } = this.foto
    this.colunas.forEach((y, i) => {
      const novo = y + dt * (y < 0 ? 40 : 60 + Math.min(y, 40) * 11)
      this.colunas[i] = novo
      if (novo >= height) return
      falta = true
      const d = Math.max(0, Math.floor(novo))
      const largura = Math.min(2, width - i * 2)
      g.drawImage(this.foto, i * 2, 0, largura, height - d, i * 2, d, largura, height - d)
    })
    return falta
  }
}

let cena: Cena
let derretendo: Derretimento | null = null

const jogo: Jogo = {
  palco,
  ir(nova, derreter = false) {
    derretendo = derreter && !menosMovimento() ? new Derretimento(palco.g.canvas) : null
    cena = nova
    cena.montar()
  },
}
reconhecerVeterano()
jogo.ir(viuAbertura() ? new CenaMenu(jogo) : new CenaAbertura(jogo))
aoMudarApp(() => cena.appMudou?.())

// O toque que pula uma espera não pode acionar o botão que aparecer por baixo.
let engolir = false
window.addEventListener(
  'pointerdown',
  (e) => {
    acordarSom()
    engolir = !!derretendo || !!cena.tocar?.()
    derretendo = null
    if (engolir) e.stopPropagation()
  },
  true,
)
window.addEventListener(
  'click',
  (e) => {
    // Teclado e leitor de tela geram cliques sem ponteiro (detail 0).
    if (engolir && e.detail > 0) e.stopPropagation()
    engolir = false
  },
  true,
)
window.addEventListener('keydown', (e) => {
  acordarSom()
  if (!e.ctrlKey && !e.metaKey && !e.altKey) cena.tecla?.(e)
})

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    cena.esconder?.()
    dormirSom()
  } else acordarSom()
})

let antes = performance.now()
function quadro(agora: number): void {
  const dt = Math.min(0.05, (agora - antes) / 1000)
  antes = agora
  cena.desenhar(palco.g, dt)
  if (derretendo && !derretendo.desenhar(palco.g, dt)) derretendo = null
  requestAnimationFrame(quadro)
}
requestAnimationFrame(quadro)
