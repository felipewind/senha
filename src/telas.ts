import { Fogo, letreiro, led, parede, pino, placa, rosto, ROSTO } from './arte'
import { menosMovimento, type Cena, type Jogo } from './cenas'
import { CenaPartida } from './partida'
import { texto } from './fonte'
import { anunciar, type Botao } from './palco'
import { lerRecorde } from './recorde'
import { alternarSom, som, somLigado } from './som'

const VERSAO = __VERSAO__

export class CenaAbertura implements Cena {
  private t = 0
  private saiu = false
  private readonly linhas = [
    'SENHA.EXE',
    VERSAO,
    '',
    'MEMÓRIA: 640K OK',
    'PLACA DE SOM: PORTA 220, IRQ 5',
    'CARREGANDO PAVIO........... OK',
    'LIGANDO FIOS............... OK',
    'SORTEANDO CORES............ OK',
    'TREINANDO TÉCNICO...... FALHOU',
    '',
    'BOA SORTE.',
  ]

  constructor(private readonly jogo: Jogo) {}

  montar(): void {
    const { palco } = this.jogo
    palco.botoes([{ id: 'pular', rotulo: 'Pular abertura', x: 0, y: 0, w: palco.w, h: palco.h, acao: () => this.sair() }])
  }

  private sair(): void {
    if (this.saiu) return
    this.saiu = true
    this.jogo.ir(new CenaMenu(this.jogo), true)
  }

  tecla(): void {
    this.sair()
  }

  desenhar(g: CanvasRenderingContext2D, dt: number): void {
    this.t += dt
    const { w, h } = this.jogo.palco
    g.fillStyle = '#000'
    g.fillRect(0, 0, w, h)
    const n = Math.min(this.linhas.length, Math.floor(this.t / 0.22))
    const x = Math.max(8, Math.floor((w - 186) / 2))
    for (let i = 0; i < n; i++) texto(g, this.linhas[i], x, 14 + i * 13, i < 2 ? '#ffffff' : '#a8a8a8')
    if (Math.floor(this.t * 3) % 2 === 0) {
      g.fillStyle = '#a8a8a8'
      g.fillRect(x, 14 + n * 13 + 5, 5, 2)
    }
    if (this.t > 3.4) this.sair()
  }
}

function fundo(g: CanvasRenderingContext2D, img: HTMLCanvasElement): void {
  g.drawImage(img, 0, 0)
}

export class CenaMenu implements Cena {
  private t = 0
  private escolhido = 0
  private parede!: HTMLCanvasElement
  private fogo!: Fogo
  private itens: (Botao & { texto: string })[] = []

  constructor(private readonly jogo: Jogo) {}

  montar(): void {
    const { palco } = this.jogo
    this.parede = parede(palco.w, palco.h)
    this.fogo = new Fogo(palco.w, 110)
    this.itens = [
      { id: 'jogar', texto: 'DESARMAR BOMBA', rotulo: 'Desarmar bomba', acao: () => this.jogar() },
      { id: 'ajuda', texto: 'COMO JOGAR', rotulo: 'Como jogar', acao: () => this.ajuda() },
      {
        id: 'som',
        texto: somLigado() ? 'SOM: LIGADO' : 'SOM: DESLIGADO',
        rotulo: somLigado() ? 'Desligar som' : 'Ligar som',
        acao: () => {
          alternarSom()
          som.menu()
          this.montar()
        },
      },
    ].map((b, i) => ({ ...b, x: 20, y: Math.round(palco.h * 0.42) + i * 34, w: palco.w - 40, h: 32 }))
    palco.botoes(this.itens)
  }

  private jogar(): void {
    som.menu()
    this.jogo.ir(new CenaPartida(this.jogo, () => this.jogo.ir(new CenaMenu(this.jogo), true)), true)
  }

  private ajuda(): void {
    som.menu()
    this.jogo.ir(new CenaAjuda(this.jogo))
  }

  tecla(e: KeyboardEvent): void {
    const passo = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (!passo) return
    e.preventDefault()
    this.escolhido = (this.escolhido + passo + this.itens.length) % this.itens.length
    document.querySelector<HTMLButtonElement>(`[data-id="${this.itens[this.escolhido].id}"]`)?.focus()
  }

  desenhar(g: CanvasRenderingContext2D, dt: number): void {
    this.t += dt
    const { w, h, pressionado } = this.jogo.palco
    fundo(g, this.parede)
    this.fogo.desenhar(g, 0, h - 110 - (lerRecorde() ? 34 : 20), menosMovimento() ? 0 : dt)

    const l = letreiro()
    const ly = Math.round(h * 0.1)
    g.drawImage(l, Math.round((w - l.width) / 2), ly)
    texto(g, 'DESCUBRA OU EXPLODA', w / 2, ly + 92, '#ffb52a', { alinhar: 'centro', sombra: '#2a0803' })

    const foco = (document.activeElement as HTMLElement | null)?.dataset?.id
    const ativo = this.itens.findIndex((b) => b.id === (pressionado ?? foco))
    if (ativo >= 0) this.escolhido = ativo
    this.itens.forEach((b, i) => {
      const sel = i === this.escolhido
      texto(g, b.texto, w / 2 + 8, b.y + 9, sel ? '#ffe36a' : '#e0452a', { escala: 2, alinhar: 'centro', sombra: '#1a0402' })
      if (sel) this.bombinha(g, Math.round(w / 2 + 8 - b.texto.length * 6 - 22), b.y + 6)
    })

    const r = lerRecorde()
    const faixa = r ? 34 : 20
    g.fillStyle = '#0a0705'
    g.fillRect(0, h - faixa, w, faixa)
    if (r) texto(g, `RECORDE: ${r} ${r === 1 ? 'TENTATIVA' : 'TENTATIVAS'}`, w / 2, h - 27, '#ffb52a', { alinhar: 'centro' })
    texto(g, VERSAO, w / 2, h - 13, '#e8e2cc', { alinhar: 'centro' })
  }

  private bombinha(g: CanvasRenderingContext2D, x: number, y: number): void {
    g.fillStyle = '#000'
    g.fillRect(x + 2, y + 5, 12, 14)
    g.fillRect(x, y + 7, 16, 10)
    g.fillStyle = '#4b4a43'
    g.fillRect(x + 3, y + 8, 4, 2)
    g.fillRect(x + 3, y + 10, 2, 3)
    g.fillRect(x + 7, y + 3, 3, 2)
    g.fillStyle = '#d81414'
    g.fillRect(x + 6, y + 12, 6, 2)
    g.fillStyle = '#b08a4a'
    g.fillRect(x + 9, y + 1, 4, 2)
    const f = Math.floor(this.t * 8) % 2
    g.fillStyle = f ? '#ffdc2e' : '#ff8a28'
    g.fillRect(x + 13, y - f, 3, 3)
    g.fillStyle = '#fff6c0'
    g.fillRect(x + 14, y + 1 - f, 1, 1)
  }
}

export class CenaAjuda implements Cena {
  private parede!: HTMLCanvasElement

  constructor(private readonly jogo: Jogo) {}

  montar(): void {
    const { palco } = this.jogo
    this.parede = parede(palco.w, palco.h)
    palco.botoes([{ id: 'voltar', rotulo: 'Voltar', x: 20, y: palco.h - 48, w: palco.w - 40, h: 36, acao: () => this.voltar() }])
    anunciar(
      'A senha tem 4 cores diferentes entre 6. Você tem 10 tentativas. LED verde cheio: cor certa no lugar certo. Anel âmbar: cor certa no lugar errado. As luzes não dizem quais cores são.',
    )
  }

  private voltar(): void {
    som.menu()
    this.jogo.ir(new CenaMenu(this.jogo))
  }

  tecla(e: KeyboardEvent): void {
    if (e.key === 'Escape') this.voltar()
  }

  desenhar(g: CanvasRenderingContext2D): void {
    const { w, h, pressionado } = this.jogo.palco
    fundo(g, this.parede)
    g.drawImage(placa(w - 12, h - 62, 0.2), 6, 6)
    const x = 16
    const claro = '#e8e2cc'
    texto(g, 'COMO JOGAR', w / 2, 20, '#ff4a2a', { escala: 2, alinhar: 'centro', sombra: '#1a0402' })
    const linhas = ['A BOMBA TEM UMA SENHA DE 4', 'CORES. NENHUMA SE REPETE.', '', 'MONTE UM PALPITE E CORTE O', 'FIO. CADA ERRO GASTA UMA', 'DAS 10 TENTATIVAS.']
    linhas.forEach((s, i) => texto(g, s, x, 50 + i * 13, claro))

    let y = 138
    const legenda = (tipo: 'exato' | 'deslocado' | 'nada', a: string, b: string) => {
      g.drawImage(led(tipo), x + 1, y + 4)
      texto(g, a, x + 20, y, claro)
      texto(g, b, x + 20, y + 12, '#a49e8a')
      y += 31
    }
    legenda('exato', 'COR CERTA', 'NO LUGAR CERTO')
    legenda('deslocado', 'COR CERTA', 'NO LUGAR ERRADO')
    legenda('nada', 'COR QUE NÃO', 'ESTÁ NA SENHA')
    texto(g, 'AS LUZES NÃO DIZEM QUAIS', x, y + 2, '#ffb52a')
    texto(g, 'CORES SÃO. DEDUZA!', x, y + 15, '#ffb52a')

    if (h > 330 + 62) {
      const f = rosto(1, 0, false, 'normal')
      g.drawImage(f, w - ROSTO.w - 16, 150)
    }
    ;(['vermelho', 'azul', 'rosa', 'amarelo'] as const).forEach((c, i) => {
      if (h - 62 > y + 62) g.drawImage(pino(c, 26), Math.round(w / 2 - 66 + i * 36), y + 36)
    })
    g.drawImage(placa(w - 40, 36, 0.45, pressionado === 'voltar'), 20, h - 48)
    texto(g, 'VOLTAR', w / 2, h - 37, '#ffe36a', { escala: 2, alinhar: 'centro', sombra: '#120a02' })
  }
}
