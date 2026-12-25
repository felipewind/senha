import { Fogo, letreiro, led, parede, pino, placa, rosto, ROSTO } from './arte'
import { menosMovimento, type Cena, type Jogo } from './cenas'
import { CenaPartida } from './partida'
import { larguraTexto, quebrar, texto } from './fonte'
import { anunciar, type Botao } from './palco'
import { guardarMeta, guardarModo, jaJogou, jaTerminou, lerMeta, lerModo, lerPartida, lerRecorde, marcarAbertura, type Salva } from './guarda'
import { aplicarVersaoNova, comoInstalar, instalar, temVersaoNova } from './instalar'
import { METAS, novoDuelo } from './duelo'
import { armar, retomarDuelo } from './telas-duelo'
import { CLASSICO, explicar, MODOS, type Modo } from './regras'
import { NIVEIS, relogio, tentativas, type Nivel } from './niveis'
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
    marcarAbertura()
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
    texto(g, 'TOQUE PARA PULAR', w / 2, h - 20, '#a8a8a8', { alinhar: 'centro' })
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
  /** Botão pequeno no topo, para avisos que não fazem parte da lista. */
  protected aviso(): Item | null {
    return null
  }
  private faixa: Item | null = null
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
    this.faixa = this.aviso()
    palco.botoes(this.faixa ? [...this.itens, this.faixa] : this.itens)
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
    const f = this.faixa
    if (f) {
      const aperta = pressionado === f.id
      g.drawImage(placa(f.w, f.h, 0.4, aperta), f.x, f.y)
      texto(g, f.texto, f.x + f.w / 2, f.y + Math.floor(f.h / 2) - 3 + (aperta ? 1 : 0), '#8dff7a', { alinhar: 'centro', sombra: '#120a02' })
    }

    const foco = (document.activeElement as HTMLElement | null)?.dataset?.id
    const ativo = this.itens.findIndex((b) => b.id === (pressionado ?? foco))
    if (ativo >= 0) this.escolhido = ativo
    this.itens.forEach((b, i) => {
      const sel = i === this.escolhido
      texto(g, b.texto, w / 2 + 8, b.y + 9, sel ? '#ffe36a' : '#e0452a', { escala: 2, alinhar: 'centro', sombra: '#1a0402' })
      // Uma nota comprida, com recorde, recua para não passar da borda.
      if (b.nota) texto(g, b.nota, Math.min(w / 2 + 8, w - 3 - larguraTexto(b.nota) / 2), b.y + 28, sel ? '#f4efe0' : '#a49e8a', { alinhar: 'centro', sombra: '#120402' })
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
  appMudou(): void {
    this.montar()
  }

  protected aviso(): Item | null {
    const { w } = this.jogo.palco
    const lugar = { x: Math.round(w / 2 - 90), y: 6, w: 180, h: 28 }
    if (temVersaoNova())
      return {
        ...lugar,
        id: 'atualizar',
        texto: 'VERSÃO NOVA: ATUALIZAR',
        rotulo: 'Atualizar para a versão nova',
        acao: () => {
          som.menu()
          void aplicarVersaoNova()
        },
      }
    const modo = jaTerminou() ? comoInstalar() : null
    if (!modo) return null
    return {
      ...lugar,
      id: 'instalar',
      texto: 'INSTALAR NO APARELHO',
      rotulo: 'Instalar no aparelho',
      acao: () => (modo === 'convite' ? void instalar() : this.abrir(new CenaInstalar(this.jogo))),
    }
  }

  protected opcoes() {
    const salva = lerPartida(false)
    const duelo = lerPartida(true)
    const aoMenu = () => this.jogo.ir(new CenaMenu(this.jogo), true)
    const ligado = somLigado()
    return [
      ...(salva ? [{ id: 'continuar', texto: 'CONTINUAR', rotulo: 'Continuar partida', acao: () => jogar(this.jogo, salva.modo, salva.nivel, salva) }] : []),
      ...(duelo ? [{ id: 'continuar-duelo', texto: 'VOLTAR AO DUELO', rotulo: 'Continuar duelo', acao: () => { som.menu(); tocarMusica(false); retomarDuelo(this.jogo, duelo, aoMenu) } }] : []),
      { id: 'jogar', texto: 'JOGAR SOZINHO', rotulo: 'Jogar sozinho', acao: () => (jaJogou() ? this.abrir(new CenaNiveis(this.jogo, false)) : jogar(this.jogo, CLASSICO, NIVEIS[0])) },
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
    const y = Math.max(38, Math.round(h * 0.1))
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
  /** Nível à espera do segundo toque, porque começar apaga a partida guardada. */
  private confirmar: Nivel | null = null
  private falta = 0

  constructor(
    jogo: Jogo,
    private readonly duelo: boolean,
  ) {
    super(jogo)
    this.escolhido = duelo ? 2 : 1
  }

  private comecar(n: Nivel): void {
    if (this.confirmar !== n && lerPartida(this.duelo)) {
      this.confirmar = n
      this.falta = 3
      som.retirar()
      anunciar(`Certeza? Começar apaga ${this.duelo ? 'o duelo guardado' : 'a partida guardada'}. Toque de novo para confirmar.`)
      return this.montar()
    }
    if (!this.duelo) return jogar(this.jogo, this.modo, n)
    som.menu()
    tocarMusica(false)
    armar(this.jogo, novoDuelo(this.modo, n, this.meta), () => this.jogo.ir(new CenaMenu(this.jogo), true))
  }

  desenhar(g: CanvasRenderingContext2D, dt: number): void {
    if (this.confirmar && (this.falta -= dt) <= 0) {
      this.confirmar = null
      this.montar()
    }
    super.desenhar(g, dt)
  }

  private proximo<T>(lista: T[], atual: T): T {
    this.confirmar = null
    som.menu()
    return lista[(lista.indexOf(atual) + 1) % lista.length]
  }

  protected opcoes() {
    const { modo, meta } = this
    return [
      {
        id: 'modo',
        texto: `< SENHA: ${modo.nome} >`,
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
              texto: `< ATÉ ${meta} ${meta === 1 ? 'PONTO' : 'PONTOS'} >`,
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
        if (n === this.confirmar)
          return {
            id: n.id,
            texto: 'CERTEZA?',
            nota: this.duelo ? 'APAGA O DUELO' : 'APAGA A GUARDADA',
            rotulo: `Certeza? Apaga ${this.duelo ? 'o duelo guardado' : 'a partida guardada'}. Começar em ${n.nome}`,
            acao: () => this.comecar(n),
          }
        return {
          id: n.id,
          texto: n.provocacao,
          nota: `${tentativas(modo, n)} TENTATIVAS · ${tempo}${r ? ` · RECORDE ${r.tentativas}` : ''}`,
          rotulo: `${n.nome}: ${tentativas(modo, n)} tentativas, ${n.tempo === null ? 'sem limite de tempo' : `${n.tempo / 60} minutos`}`,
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

const EXEMPLO = { exatos: 1, deslocados: 1 }

export class CenaAjuda implements Cena {
  private parede!: HTMLCanvasElement

  constructor(private readonly jogo: Jogo) {}

  montar(): void {
    const { palco } = this.jogo
    this.parede = parede(palco.w, palco.h)
    palco.botoes([{ id: 'voltar', rotulo: 'Voltar', x: 20, y: palco.h - 48, w: palco.w - 40, h: 36, acao: () => this.voltar() }])
    anunciar(
      'A senha tem 4 ou 6 cores, sem repetir. Cada erro gasta uma tentativa. A bomba explode se acabarem o tempo ou as tentativas. O número verde diz quantas cores estão no lugar certo. O número âmbar diz quantas estão na senha, mas no lugar errado. Eles não dizem quais cores são. Com 6 cores, só há o número verde. ' +
        `Exemplo de resposta: ${explicar(EXEMPLO)}`,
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
    const legenda = (tipo: 'exato' | 'deslocado', a: string, b: string) => {
      g.drawImage(led(tipo), x + 1, y + 4)
      texto(g, a, x + 20, y, claro)
      texto(g, b, x + 20, y + 12, '#a49e8a')
      y += 31
    }
    legenda('exato', 'COR CERTA,', 'LUGAR CERTO')
    legenda('deslocado', 'COR CERTA,', 'MAS NO LUGAR ERRADO')
    texto(g, 'O NÚMERO DIZ QUANTAS SÃO,', x, y + 2, '#ffb52a')
    texto(g, 'MAS NÃO QUAIS. DEDUZA!', x, y + 15, '#ffb52a')

    if (h > 330 + 62) {
      const f = rosto(1, 0, false, 'normal')
      g.drawImage(f, w - ROSTO.w - 16, 150)
    }
    // Um palpite já respondido, igual à linha da partida.
    const ey = y + 34
    const ex = Math.round(w / 2 - 94)
    ;(['vermelho', 'azul', 'rosa', 'amarelo'] as const).forEach((c, i) => g.drawImage(pino(c, 26), ex + i * 30, ey))
    ;(['exato', 'deslocado'] as const).forEach((tipo, i) => {
      g.drawImage(led(tipo), ex + 128 + i * 37, ey + 8)
      texto(g, '1', ex + 141 + i * 37, ey + 6, i ? '#ffb52a' : '#8dff7a', { escala: 2, sombra: '#0c0a08' })
    })
    quebrar(explicar(EXEMPLO), w - 32).forEach((s, i) => texto(g, s, x, ey + 34 + i * 13, claro))
    g.drawImage(placa(w - 40, 36, 0.45, pressionado === 'voltar'), 20, h - 48)
    texto(g, 'VOLTAR', w / 2, h - 37, '#ffe36a', { escala: 2, alinhar: 'centro', sombra: '#120a02' })
  }
}

/** O Safari não deixa o site abrir a instalação; só dá para explicar o caminho. */
export class CenaInstalar implements Cena {
  private parede!: HTMLCanvasElement

  constructor(private readonly jogo: Jogo) {}

  montar(): void {
    const { palco } = this.jogo
    this.parede = parede(palco.w, palco.h)
    palco.botoes([{ id: 'voltar', rotulo: 'Voltar', x: 20, y: palco.h - 48, w: palco.w - 40, h: 36, acao: () => this.voltar() }])
    anunciar('Para instalar no iPhone ou iPad: toque em Compartilhar, escolha Adicionar à Tela de Início e confirme em Adicionar.')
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
    texto(g, 'INSTALAR', w / 2, 22, '#ff4a2a', { escala: 2, alinhar: 'centro', sombra: '#1a0402' })
    texto(g, 'NO IPHONE OU IPAD', w / 2, 44, '#e8e2cc', { alinhar: 'centro' })

    const passos = [
      ['TOQUE EM COMPARTILHAR,', 'O QUADRADO COM A SETA'],
      ['ESCOLHA "ADICIONAR À', 'TELA DE INÍCIO"'],
      ['CONFIRME EM', '"ADICIONAR"'],
    ]
    passos.forEach((linhas, i) => {
      const y = 78 + i * 52
      texto(g, String(i + 1), 28, y, '#ffe36a', { escala: 3, alinhar: 'centro', sombra: '#1a0402' })
      linhas.forEach((s, k) => texto(g, s, 46, y + 2 + k * 13, '#f4efe0'))
    })
    // Ícone de compartilhar do sistema, em pixels.
    const x = w - 40
    const y = 80
    g.fillStyle = '#3d8cff'
    g.fillRect(x, y + 7, 2, 13)
    g.fillRect(x + 14, y + 7, 2, 13)
    g.fillRect(x, y + 18, 16, 2)
    g.fillRect(x, y + 7, 5, 2)
    g.fillRect(x + 11, y + 7, 5, 2)
    g.fillRect(x + 7, y, 2, 14)
    g.fillRect(x + 5, y + 2, 6, 2)
    g.fillRect(x + 3, y + 4, 3, 2)
    g.fillRect(x + 10, y + 4, 3, 2)

    texto(g, 'ABRE EM TELA CHEIA E', w / 2, 244, '#ffb52a', { alinhar: 'centro' })
    texto(g, 'FUNCIONA SEM INTERNET.', w / 2, 257, '#ffb52a', { alinhar: 'centro' })

    g.drawImage(placa(w - 40, 36, 0.45, pressionado === 'voltar'), 20, h - 48)
    texto(g, 'VOLTAR', w / 2, h - 37, '#ffe36a', { escala: 2, alinhar: 'centro', sombra: '#120a02' })
  }
}
