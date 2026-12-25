import { encaixe, parede, pino, placa, rosto, ROSTO, type Expressao } from './arte'
import type { Cena, Jogo } from './cenas'
import { metaCurta, metaDaRodada, nomeJogador, novoDuelo, outro, type Duelo, type Turno } from './duelo'
import { quebrar, texto } from './fonte'
import { salvarPartida, type Salva } from './guarda'
import { tentativas } from './niveis'
import { anunciar, type Botao } from './palco'
import { CenaPartida } from './partida'
import { CORES, novaPartida, type Cor } from './regras'
import { som } from './som'

const falado = (j: 0 | 1) => `Jogador ${j + 1}`

export function armar(jogo: Jogo, duelo: Duelo, aoSair: () => void): void {
  salvarPartida({ modo: duelo.modo, nivel: duelo.nivel, duelo, partida: null, atual: [], decorrido: 0 })
  jogo.ir(new CenaArmar(jogo, duelo, aoSair), true)
}

/** Uma partida já armada volta pela tela de passar o celular, para não pegar a pessoa errada. */
export function retomarDuelo(jogo: Jogo, s: Salva, aoSair: () => void): void {
  if (!s.duelo) return
  if (s.partida) jogo.ir(new CenaPasse(jogo, s.duelo, s, false, aoSair), true)
  else armar(jogo, s.duelo, aoSair)
}

function botaoGrande(g: CanvasRenderingContext2D, b: Botao, s: string, pressionado: string | null, escala = 2): void {
  const aperta = !b.inativo && pressionado === b.id
  g.drawImage(placa(b.w, b.h, b.inativo ? 0.18 : 0.45, aperta), b.x, b.y)
  const cor = b.inativo ? '#7d776a' : escala === 2 ? '#ffe36a' : '#f4efe0'
  texto(g, s, b.x + b.w / 2, b.y + Math.floor((b.h - 7 * escala) / 2) + (aperta ? 1 : 0), cor, { escala, alinhar: 'centro', sombra: '#120a02' })
}

class CenaArmar implements Cena {
  private senha: (Cor | null)[]
  private parede!: HTMLCanvasElement
  private lista: Botao[] = []
  /** 0 aberto, 1 fechado: as portas cobrem a senha antes de trocar de tela. */
  private porta = 0
  private fechando = false

  constructor(
    private readonly jogo: Jogo,
    private readonly duelo: Duelo,
    private readonly aoSair: () => void,
  ) {
    this.senha = this.vazia()
    document.getElementById('historico')!.replaceChildren()
    anunciar(`${falado(duelo.arma)}, monte a senha. ${falado(outro(duelo.arma))}, não olhe.`)
  }

  private vazia = (): (Cor | null)[] => Array(this.duelo.modo.tamanho).fill(null)

  private get cofre() {
    const { w, h } = this.jogo.palco
    const n = this.senha.length
    const passo = Math.min(48, Math.floor((w - 36) / n))
    return { x: Math.round((w - passo * n) / 2), y: Math.round(h * 0.42), passo, d: Math.min(36, passo - 4), h: 50 }
  }

  montar(): void {
    const { palco } = this.jogo
    const { w, h } = palco
    this.parede = parede(w, h)
    const c = this.cofre
    const lp = Math.floor((w - 12) / CORES.length)
    const yAcao = h - 48
    const yPaleta = yAcao - 56
    const la = Math.floor((w - 16) * 0.32)
    const vazia = this.senha.every((x) => !x)
    this.lista = this.fechando
      ? []
      : [
          ...this.senha.map((cor, i) => ({
            id: `encaixe${i}`,
            rotulo: cor ? `Encaixe ${i + 1}: ${cor}. Retirar` : `Encaixe ${i + 1}: vazio`,
            x: c.x + i * c.passo,
            y: c.y,
            w: c.passo,
            h: c.h,
            inativo: !cor,
            acao: () => this.mudar(i, null),
          })),
          ...CORES.map((cor, i) => ({
            id: `cor-${cor}`,
            rotulo: `Colocar ${cor}`,
            x: 6 + i * lp,
            y: yPaleta,
            w: lp - 2,
            h: 48,
            inativo: this.senha.includes(cor) || !this.senha.includes(null),
            acao: () => this.mudar(this.senha.indexOf(null), cor),
          })),
          // No começo o botão da esquerda sai para o menu; depois, limpa.
          vazia
            ? { id: 'menu', rotulo: 'Menu', x: 6, y: yAcao, w: la, h: 40, acao: () => this.sair() }
            : { id: 'apagar', rotulo: 'Limpar senha', x: 6, y: yAcao, w: la, h: 40, acao: () => this.limpar() },
          { id: 'armar', rotulo: 'Armar bomba', x: 10 + la, y: yAcao, w: w - 16 - la, h: 40, inativo: this.senha.includes(null), acao: () => this.fechar() },
        ]
    palco.botoes(this.lista)
  }

  private mudar(i: number, cor: Cor | null): void {
    if (i < 0) return
    this.senha[i] = cor
    if (cor) som.encaixar()
    else som.retirar()
    this.montar()
  }

  private limpar(): void {
    this.senha = this.vazia()
    som.retirar()
    this.montar()
  }

  private fechar(): void {
    if (this.fechando || this.senha.includes(null)) return
    this.fechando = true
    som.cortar()
    this.montar()
  }

  private sair(): void {
    som.menu()
    this.aoSair()
  }

  /** Se o app sair da tela no meio, a senha não fica exposta. */
  esconder(): void {
    if (!this.fechando) this.limpar()
  }

  tecla(e: KeyboardEvent): void {
    if (this.fechando) return
    const n = Number(e.key)
    const cor = CORES[n - 1]
    if (e.key === 'Escape') this.sair()
    else if (e.key === 'Backspace') this.limpar()
    else if (cor && !this.senha.includes(cor)) this.mudar(this.senha.indexOf(null), cor)
    else if (e.key === 'Enter' && !(document.activeElement instanceof HTMLButtonElement)) this.fechar()
  }

  desenhar(g: CanvasRenderingContext2D, dt: number): void {
    const { w, h, pressionado } = this.jogo.palco
    const c = this.cofre
    g.drawImage(this.parede, 0, 0)

    texto(g, nomeJogador(this.duelo.arma), w / 2, h * 0.07, '#ffe36a', { escala: 2, alinhar: 'centro', sombra: '#1a0402' })
    texto(g, 'ARME A BOMBA', w / 2, h * 0.07 + 24, '#ff4a2a', { escala: 2, alinhar: 'centro', sombra: '#1a0402' })
    texto(g, `${nomeJogador(outro(this.duelo.arma))}, VIRE O ROSTO!`, w / 2, h * 0.07 + 56, '#f4efe0', { alinhar: 'centro', sombra: '#000000' })
    texto(g, `PLACAR ${this.duelo.pontos.join(' - ')}`, w / 2, h * 0.07 + 74, '#a49e8a', { alinhar: 'centro', sombra: '#000000' })

    const lw = c.passo * this.senha.length + 16
    g.drawImage(placa(lw, c.h + 28, 0.4), c.x - 8, c.y - 20)
    texto(g, 'COFRE', w / 2, c.y - 13, '#e8e2cc', { alinhar: 'centro', sombra: '#12100d' })
    g.drawImage(placa(lw - 10, c.h, 0.04, true), c.x - 3, c.y)
    this.senha.forEach((cor, i) => {
      const x = c.x + i * c.passo + Math.floor((c.passo - c.d) / 2)
      const y = c.y + Math.floor((c.h - c.d) / 2)
      g.drawImage(encaixe(c.d, !cor), x, y)
      if (cor) g.drawImage(pino(cor, c.d - 2), x + 1, y + 1)
    })
    const meia = Math.floor(((lw - 10) / 2) * this.porta)
    if (meia > 2) {
      g.drawImage(placa(Math.ceil((lw - 10) / 2), c.h, 0.5), 0, 0, meia, c.h, c.x - 3, c.y, meia, c.h)
      g.drawImage(placa(Math.ceil((lw - 10) / 2), c.h, 0.5), 0, 0, meia, c.h, c.x - 3 + lw - 10 - meia, c.y, meia, c.h)
    }

    for (const b of this.lista) {
      if (b.id.startsWith('cor-')) {
        const cor = b.id.slice(4) as Cor
        const usada = this.senha.includes(cor)
        g.drawImage(placa(b.w, b.h, usada ? 0.14 : 0.36, pressionado === b.id && !b.inativo), b.x, b.y)
        g.drawImage(usada ? encaixe(28) : pino(cor, 28), b.x + Math.floor((b.w - 28) / 2), b.y + 10)
      } else if (b.id === 'armar') botaoGrande(g, b, 'ARMAR', pressionado)
      else if (b.id === 'menu') botaoGrande(g, b, 'MENU', pressionado, 1)
      else if (b.id === 'apagar') botaoGrande(g, b, 'LIMPAR', pressionado, 1)
    }

    if (this.fechando) {
      this.porta = Math.min(1, this.porta + dt * 2.2)
      if (this.porta === 1) this.concluir()
    }
  }

  private concluir(): void {
    const { modo, nivel } = this.duelo
    const salva: Salva = {
      modo,
      nivel,
      duelo: this.duelo,
      partida: novaPartida(modo, tentativas(modo, nivel), this.senha as Cor[]),
      atual: this.vazia(),
      decorrido: 0,
    }
    salvarPartida(salva)
    // Sem derretimento: a imagem anterior é a tela em que a senha foi montada.
    this.jogo.ir(new CenaPasse(this.jogo, this.duelo, salva, true, this.aoSair))
  }
}

class CenaPasse implements Cena {
  private parede!: HTMLCanvasElement
  private botoes: Botao[] = []
  private pressao = 0
  private t = 0
  private foi = false

  constructor(
    private readonly jogo: Jogo,
    private readonly duelo: Duelo,
    private readonly salva: Salva,
    private readonly nova: boolean,
    private readonly aoSair: () => void,
  ) {
    const meta = metaCurta(duelo)
    anunciar(`Bomba armada. Passe o celular para ${falado(outro(duelo.arma))}.${meta ? ` ${meta}.` : ''}`)
  }

  montar(): void {
    const { palco } = this.jogo
    const { w, h } = palco
    this.parede = parede(w, h)
    this.botoes = [
      // Toque precisa segurar; teclado e leitor de tela acionam direto (sem ponteiro).
      { id: 'iniciar', rotulo: 'Segure para iniciar', x: 16, y: h - 128, w: w - 32, h: 60, acao: () => this.semPonteiro() },
      { id: 'menu', rotulo: 'Menu', x: Math.round(w / 2 - 45), y: h - 52, w: 90, h: 36, acao: () => this.sair() },
    ]
    palco.botoes(this.botoes)
  }

  private semPonteiro(): void {
    if (performance.now() - this.jogo.palco.ultimoPonteiro > 3000) this.iniciar()
  }

  private sair(): void {
    som.menu()
    this.aoSair()
  }

  private iniciar(): void {
    if (this.foi) return
    this.foi = true
    som.cortar()
    const { modo, nivel } = this.duelo
    this.jogo.ir(
      new CenaPartida(this.jogo, {
        modo,
        nivel,
        duelo: this.duelo,
        salva: this.salva,
        nova: this.nova,
        aoSair: this.aoSair,
        aoConcluir: (t) => this.jogo.ir(new CenaPlacar(this.jogo, t, this.aoSair), true),
      }),
      true,
    )
  }

  tecla(e: KeyboardEvent): void {
    if (e.key === 'Escape') this.sair()
  }

  desenhar(g: CanvasRenderingContext2D, dt: number): void {
    this.t += dt
    const { w, h, pressionado } = this.jogo.palco
    const segurando = pressionado === 'iniciar'
    this.pressao = segurando ? this.pressao + dt : 0

    g.drawImage(this.parede, 0, 0)
    const quem = outro(this.duelo.arma)
    const y = Math.round(h * 0.1)
    texto(g, 'BOMBA ARMADA', w / 2, y, '#ff4a2a', { escala: 2, alinhar: 'centro', sombra: '#1a0402' })
    texto(g, 'PASSE O CELULAR PARA', w / 2, y + 34, '#f4efe0', { alinhar: 'centro', sombra: '#000000' })
    texto(g, nomeJogador(quem), w / 2, y + 52, '#ffe36a', { escala: 3, alinhar: 'centro', sombra: '#1a0402' })

    const f = rosto(1, [0, -1, 0, 1][Math.floor(this.t * 1.2) % 4], this.t % 2.7 < 0.12, 'normal')
    const fy = y + 88
    g.drawImage(placa(ROSTO.w * 2 + 12, ROSTO.h * 2 + 8, 0.1, true), Math.round(w / 2) - ROSTO.w - 6, fy)
    g.drawImage(f, Math.round(w / 2) - ROSTO.w, fy + 5, ROSTO.w * 2, ROSTO.h * 2)

    const { nivel } = this.duelo
    const restam = tentativas(this.duelo.modo, nivel) - (this.salva.partida?.palpites.length ?? 0)
    const meta = metaCurta(this.duelo)
    const ty = fy + ROSTO.h * 2 + (h > 430 ? 18 : 14)
    if (meta) texto(g, meta, w / 2, ty, '#8dff7a', { alinhar: 'centro', sombra: '#000000' })
    if (h > 430 || meta) texto(g, `${restam} ${restam === 1 ? 'TENTATIVA' : 'TENTATIVAS'}${nivel.tempo ? ' E O RELÓGIO CORRENDO' : ''}`, w / 2, ty + (meta ? 14 : 0), '#ffb52a', { alinhar: 'centro', sombra: '#000000' })

    const [ini, menu] = this.botoes
    g.drawImage(placa(ini.w, ini.h, 0.4, segurando), ini.x, ini.y)
    const cheio = Math.floor((ini.w - 12) * Math.min(1, this.pressao / 0.9))
    g.fillStyle = '#120303'
    g.fillRect(ini.x + 6, ini.y + ini.h - 16, ini.w - 12, 8)
    g.fillStyle = '#ff2414'
    g.fillRect(ini.x + 6, ini.y + ini.h - 16, cheio, 8)
    texto(g, 'SEGURE AQUI', w / 2, ini.y + 10, '#ffe36a', { escala: 2, alinhar: 'centro', sombra: '#120a02' })
    texto(g, 'PARA COMEÇAR', w / 2, ini.y + 30, '#e8e2cc', { alinhar: 'centro', sombra: '#120a02' })
    botaoGrande(g, menu, 'MENU', pressionado, 1)

    if (this.pressao >= 0.9) this.iniciar()
  }
}

class CenaPlacar implements Cena {
  private parede!: HTMLCanvasElement
  private botoes: Botao[] = []

  constructor(
    private readonly jogo: Jogo,
    private readonly turno: Turno,
    private readonly aoSair: () => void,
  ) {
    const [a, b] = turno.duelo.pontos
    const meta = turno.rodada === null ? metaDaRodada(turno.duelo).map((s) => ` ${s}.`).join('') : ''
    anunciar(`${this.titulo().join(' ').replace('!', '')}. Placar: ${a} a ${b}.${meta}`)
  }

  private titulo(): string[] {
    const { rodada, vencedor, jogador, desempenho } = this.turno
    if (vencedor !== null) return [nomeJogador(vencedor), 'VENCEU!']
    if (rodada === 'empate') return ['EMPATE', 'NINGUÉM PONTUA']
    if (rodada !== null) return [nomeJogador(rodada), 'MARCA 1 PONTO']
    return [nomeJogador(jogador), desempenho === null ? 'EXPLODIU' : `DESARMOU EM ${desempenho}`]
  }

  montar(): void {
    const { palco } = this.jogo
    const { w, h } = palco
    this.parede = parede(w, h)
    const revanche = this.turno.vencedor !== null
    this.botoes = [
      { id: 'seguir', rotulo: revanche ? 'Revanche' : 'Próxima bomba', x: 16, y: h - 100, w: w - 32, h: 42, acao: () => this.seguir() },
      { id: 'menu', rotulo: 'Menu', x: Math.round(w / 2 - 45), y: h - 50, w: 90, h: 36, acao: () => this.sair() },
    ]
    palco.botoes(this.botoes)
  }

  private seguir(): void {
    som.menu()
    const { duelo: d, vencedor } = this.turno
    armar(this.jogo, vencedor === null ? d : novoDuelo(d.modo, d.nivel, d.meta), this.aoSair)
  }

  private sair(): void {
    som.menu()
    this.aoSair()
  }

  tecla(e: KeyboardEvent): void {
    if (e.key === 'Escape') this.sair()
  }

  private expressao(j: 0 | 1): Expressao {
    const { rodada, jogador, desempenho } = this.turno
    if (rodada === null) return j !== jogador ? 'normal' : desempenho === null ? 'fuligem' : 'alivio'
    if (rodada === 'empate') return desempenho === null ? 'fuligem' : 'normal'
    return rodada === j ? 'alivio' : 'fuligem'
  }

  desenhar(g: CanvasRenderingContext2D): void {
    const { w, h, pressionado } = this.jogo.palco
    const { duelo, rodada, vencedor } = this.turno
    g.drawImage(this.parede, 0, 0)
    const y = Math.round(h * 0.08)
    const [a, b] = this.titulo()
    texto(g, a, w / 2, y, '#ffe36a', { escala: 2, alinhar: 'centro', sombra: '#1a0402' })
    texto(g, b, w / 2, y + 24, '#ff4a2a', { escala: 2, alinhar: 'centro', sombra: '#1a0402' })

    const py = y + (h > 450 ? 62 : 46)
    ;([0, 1] as const).forEach((j) => {
      const cx = Math.round(w * (j === 0 ? 0.27 : 0.73))
      g.drawImage(placa(100, 142, 0.3), cx - 50, py)
      texto(g, nomeJogador(j), cx, py + 9, '#e8e2cc', { alinhar: 'centro', sombra: '#12100d' })
      g.drawImage(placa(ROSTO.w + 10, ROSTO.h + 8, 0.08, true), cx - ROSTO.w / 2 - 5, py + 23)
      g.drawImage(rosto(1, 0, false, this.expressao(j)), cx - ROSTO.w / 2, py + 27)
      texto(g, String(duelo.pontos[j]), cx, py + 90, '#e0281a', { escala: 5, alinhar: 'centro', sombra: '#1c0402' })
    })

    const meta = `${duelo.meta} ${duelo.meta === 1 ? 'PONTO' : 'PONTOS'}`
    const nota =
      vencedor !== null
        ? ['FIM DO DUELO']
        : rodada === null
          ? ['AGORA TROQUEM OS PAPÉIS:', `${nomeJogador(duelo.arma)} ARMA A BOMBA`]
          : [`VENCE QUEM CHEGAR A ${meta}`, `${nomeJogador(duelo.arma)} ARMA A PRÓXIMA`]
    const linhas = nota.map((s) => [s, '#f4efe0'])
    if (rodada === null) for (const frase of metaDaRodada(duelo)) for (const s of quebrar(frase, w - 24)) linhas.push([s, '#8dff7a'])
    const passo = h > 450 ? 14 : 12
    linhas.forEach(([s, cor], i) => texto(g, s, w / 2, py + (h > 450 ? 154 : 150) + i * passo, cor, { alinhar: 'centro', sombra: '#000000' }))

    const [seguir, menu] = this.botoes
    botaoGrande(g, seguir, vencedor !== null ? 'REVANCHE' : 'PRÓXIMA BOMBA', pressionado)
    botaoGrande(g, menu, 'MENU', pressionado, 1)
  }
}
