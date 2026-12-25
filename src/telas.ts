import { Fogo, letreiro, led, parede, pino, placa, rosto, ROSTO } from './arte'
import { menosMovimento, type Cena, type Jogo } from './cenas'
import { CenaPartida } from './partida'
import { texto } from './fonte'
import { anunciar, type Botao } from './palco'
import { guardarMeta, guardarModo, lerMeta, lerModo, lerPartida, lerRecorde, type Salva } from './guarda'
import { METAS, novoDuelo } from './duelo'
import { armar, retomarDuelo } from './telas-duelo'
import { MODOS, type Modo } from './regras'
import { NIVEIS, relogio, type Nivel } from './niveis'
import { alternarSom, som, somLigado, tocarMusica } from './som'

const VERSAO = __VERSAO__
const RODAPE = 20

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

interface Item extends Botao {
  texto: string
  nota?: string
}

/** Lista de opções grandes sobre a parede, com fogo embaixo e a bomba como cursor. */
abstract class CenaLista implements Cena {
  protected t = 0
  protected escolhido = 0
  protected itens: Item[] = []
  private parede!: HTMLCanvasElement
  private fogo!: Fogo

  constructor(protected readonly jogo: Jogo) {}

  protected abstract opcoes(): Omit<Item, 'x' | 'y' | 'w' | 'h'>[]
  protected abstract cabecalho(g: CanvasRenderingContext2D, w: number, h: number): void
  protected passo = 34
  protected inicio = 0.42

  montar(): void {
    const { palco } = this.jogo
    tocarMusica(true)
    this.parede = parede(palco.w, palco.h)
    const y0 = Math.round(palco.h * this.inicio)
    const opcoes = this.opcoes()
    this.passo = Math.min(this.passo, Math.floor((palco.h - RODAPE - y0 - 6) / opcoes.length))
    this.itens = opcoes.map((b, i) => ({ ...b, x: 10, y: y0 + i * this.passo, w: palco.w - 20, h: this.passo - 2 }))
    const livre = palco.h - RODAPE - (y0 + this.itens.length * this.passo)
    this.fogo = new Fogo(palco.w, Math.max(36, Math.min(110, livre + 10)))
    palco.botoes(this.itens)
  }

  tecla(e: KeyboardEvent): void {
    const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (!d) return
    e.preventDefault()
    this.escolhido = (this.escolhido + d + this.itens.length) % this.itens.length
    document.querySelector<HTMLButtonElement>(`[data-id="${this.itens[this.escolhido].id}"]`)?.focus()
  }

  desenhar(g: CanvasRenderingContext2D, dt: number): void {
    this.t += dt
    const { w, h, pressionado } = this.jogo.palco
    g.drawImage(this.parede, 0, 0)
    this.fogo.desenhar(g, 0, h - RODAPE - this.fogo.h, menosMovimento() ? 0 : dt)
    this.cabecalho(g, w, h)

    const foco = (document.activeElement as HTMLElement | null)?.dataset?.id
    const ativo = this.itens.findIndex((b) => b.id === (pressionado ?? foco))
    if (ativo >= 0) this.escolhido = ativo
    this.itens.forEach((b, i) => {
      const sel = i === this.escolhido
      texto(g, b.texto, w / 2 + 8, b.y + 9, sel ? '#ffe36a' : '#e0452a', { escala: 2, alinhar: 'centro', sombra: '#1a0402' })
      if (b.nota) texto(g, b.nota, w / 2 + 8, b.y + 28, sel ? '#f4efe0' : '#a49e8a', { alinhar: 'centro', sombra: '#120402' })
      if (sel) this.bombinha(g, Math.round(w / 2 + 8 - b.texto.length * 6 - 20), b.y + 6)
    })

    g.fillStyle = '#0a0705'
    g.fillRect(0, h - RODAPE, w, RODAPE)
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

export class CenaMenu extends CenaLista {
  protected opcoes() {
    const salva = lerPartida(false)
    const duelo = lerPartida(true)
    const aoMenu = () => this.jogo.ir(new CenaMenu(this.jogo), true)
    const ligado = somLigado()
    return [
      ...(salva ? [{ id: 'continuar', texto: 'CONTINUAR', rotulo: 'Continuar partida', acao: () => jogar(this.jogo, salva.modo, salva.nivel, salva) }] : []),
      ...(duelo ? [{ id: 'continuar-duelo', texto: 'VOLTAR AO DUELO', rotulo: 'Continuar duelo', acao: () => { som.menu(); tocarMusica(false); retomarDuelo(this.jogo, duelo, aoMenu) } }] : []),
      { id: 'jogar', texto: 'JOGAR SOZINHO', rotulo: 'Jogar sozinho', acao: () => this.abrir(new CenaNiveis(this.jogo, false)) },
      { id: 'duelo', texto: 'DUELO A DOIS', rotulo: 'Duelo a dois', acao: () => this.abrir(new CenaNiveis(this.jogo, true)) },
      { id: 'ajuda', texto: 'COMO JOGAR', rotulo: 'Como jogar', acao: () => this.abrir(new CenaAjuda(this.jogo)) },
      {
        id: 'som',
        texto: ligado ? 'SOM: LIGADO' : 'SOM: DESLIGADO',
        rotulo: ligado ? 'Desligar som' : 'Ligar som',
        acao: () => {
          alternarSom()
          som.menu()
          this.montar()
        },
      },
    ]
  }

  private abrir(cena: Cena): void {
    som.menu()
    this.jogo.ir(cena)
  }

  protected cabecalho(g: CanvasRenderingContext2D, w: number, h: number): void {
    const l = letreiro()
    const y = Math.round(h * 0.1)
    g.drawImage(l, Math.round((w - l.width) / 2), y)
    texto(g, 'DESCUBRA OU EXPLODA', w / 2, y + 92, '#ffb52a', { alinhar: 'centro', sombra: '#2a0803' })
  }
}

function jogar(jogo: Jogo, modo: Modo, nivel: Nivel, salva?: Salva): void {
  som.menu()
  tocarMusica(false)
  jogo.ir(new CenaPartida(jogo, { modo, nivel, salva, aoSair: () => jogo.ir(new CenaMenu(jogo), true) }), true)
}

export class CenaNiveis extends CenaLista {
  protected passo = 44
  protected inicio = 0.23
  private modo = lerModo()
  private meta = lerMeta()

  constructor(
    jogo: Jogo,
    private readonly duelo: boolean,
  ) {
    super(jogo)
    this.escolhido = duelo ? 2 : 1
  }

  private comecar(n: Nivel): void {
    if (!this.duelo) return jogar(this.jogo, this.modo, n)
    som.menu()
    tocarMusica(false)
    armar(this.jogo, novoDuelo(this.modo, n, this.meta), () => this.jogo.ir(new CenaMenu(this.jogo), true))
  }

  private proximo<T>(lista: T[], atual: T): T {
    som.menu()
    return lista[(lista.indexOf(atual) + 1) % lista.length]
  }

  protected opcoes() {
    const { modo, meta } = this
    return [
      {
        id: 'modo',
        texto: `SENHA: ${modo.nome}`,
        nota: modo.soPosicao ? 'TODAS AS CORES, ACHE A ORDEM' : 'QUAIS CORES E EM QUE ORDEM',
        rotulo: `Senha de ${modo.tamanho} cores. Trocar`,
        acao: () => {
          guardarModo((this.modo = this.proximo(MODOS, modo)))
          this.montar()
        },
      },
      ...(this.duelo
        ? [
            {
              id: 'meta',
              texto: `ATÉ ${meta} ${meta === 1 ? 'PONTO' : 'PONTOS'}`,
              nota: 'MENOS TENTATIVAS VALE 1 PONTO',
              rotulo: `Duelo até ${meta} ${meta === 1 ? 'ponto' : 'pontos'}. Trocar`,
              acao: () => {
                guardarMeta((this.meta = this.proximo(METAS, meta)))
                this.montar()
              },
            },
          ]
        : []),
      ...NIVEIS.map((n) => {
        const r = this.duelo ? null : lerRecorde(modo, n)
        const tempo = n.tempo === null ? 'SEM LIMITE' : relogio(n.tempo)
        return {
          id: n.id,
          texto: n.provocacao,
          nota: `${n.tentativas} FIOS · ${tempo}${r ? ` · RECORDE ${r.tentativas}` : ''}`,
          rotulo: `${n.nome}: ${n.tentativas} tentativas, ${n.tempo === null ? 'sem limite de tempo' : `${n.tempo / 60} minutos`}`,
          acao: () => this.comecar(n),
        }
      }),
      { id: 'voltar', texto: 'VOLTAR', rotulo: 'Voltar', acao: () => this.voltar() },
    ]
  }

  private voltar(): void {
    som.menu()
    this.jogo.ir(new CenaMenu(this.jogo))
  }

  tecla(e: KeyboardEvent): void {
    if (e.key === 'Escape') this.voltar()
    else super.tecla(e)
  }

  protected cabecalho(g: CanvasRenderingContext2D, w: number, h: number): void {
    const y = Math.round(h * 0.07)
    texto(g, 'QUANTA CORAGEM', w / 2, y, '#f4efe0', { escala: 2, alinhar: 'centro', sombra: '#1a0402' })
    texto(g, 'VOCÊ TEM?', w / 2, y + 24, '#f4efe0', { escala: 2, alinhar: 'centro', sombra: '#1a0402' })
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
      'A senha tem 4 ou 6 cores, sem repetir. Cada erro gasta uma tentativa. A bomba explode se acabarem o tempo ou as tentativas. LED verde cheio: cor certa no lugar certo. Anel âmbar: cor certa no lugar errado. As luzes não dizem quais cores são. Com 6 cores, só aparecem as luzes verdes.',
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
    g.drawImage(this.parede, 0, 0)
    g.drawImage(placa(w - 12, h - 62, 0.2), 6, 6)
    const x = 16
    const claro = '#e8e2cc'
    texto(g, 'COMO JOGAR', w / 2, 20, '#ff4a2a', { escala: 2, alinhar: 'centro', sombra: '#1a0402' })
    const linhas = ['A SENHA TEM 4 OU 6 CORES.', 'NENHUMA SE REPETE.', '', 'MONTE UM PALPITE E CORTE O', 'FIO. SE ACABAREM O TEMPO OU', 'OS FIOS, ELA EXPLODE.']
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
