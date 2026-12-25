import { chama, encaixe, Fogo, led, parede, pino, placa, rosto, ROSTO, seteSegmentos, type Expressao } from './arte'
import { menosMovimento, type Cena, type Jogo } from './cenas'
import { larguraTexto, quebrar, texto } from './fonte'
import { anunciar, type Botao } from './palco'
import { concluirTurno, nomeJogador, outro, type Duelo, type Turno } from './duelo'
import { apagarPartida, faltou, jaJogou, lerRecorde, marcarJogou, marcarTerminou, registrar, salvarPartida, type Salva } from './guarda'
import { relogio, tentativas, vizinho, type Nivel } from './niveis'
import { CLASSICO, CORES, esgotarTempo, explicar, novaPartida, palpitar, type Cor, type Modo, type Partida } from './regras'
import { alternarSom, som, somLigado } from './som'

type Fase = 'jogando' | 'revelando' | 'silencio' | 'pavio' | 'explodindo' | 'fim'

interface Fagulha {
  x: number
  y: number
  vx: number
  vy: number
  vida: number
}

interface Bola {
  x: number
  y: number
  r: number
  atraso: number
  dura: number
}

const PAINEL = 52
const LINHA_LEGENDA = 12
const FAIXA_GUIA = 28
const PASSO_LED = 0.24
const PAUSA_ULTIMO = 0.75

export interface Inicio {
  modo: Modo
  nivel: Nivel
  duelo?: Duelo | null
  /** Senha montada por uma pessoa; sem ela, o computador sorteia. */
  senha?: Cor[]
  salva?: Salva
  /** Senha recém-armada no duelo: o relógio espera, embora a partida já esteja salva. */
  nova?: boolean
  aoSair: () => void
  /** No duelo, chamado depois do resultado para seguir ao placar. */
  aoConcluir?: (t: Turno) => void
}

export class CenaPartida implements Cena {
  private readonly modo: Modo
  private readonly nivel: Nivel
  private readonly duelo: Duelo | null
  private readonly n: number
  /** Primeira partida solo: avisos explicam cada passo até a segunda jogada. */
  private readonly guiada: boolean
  private turno: Turno | null = null
  private readonly legenda: ['exato' | 'deslocado', string][]
  /** Segundos que faltam para o segundo toque em Recomeçar valer. */
  private confirmar = 0
  private partida: Partida
  private atual: (Cor | null)[]
  private decorrido = 0
  /** O relógio espera a primeira cor de uma partida nova. */
  private comecou: boolean
  private marca = 0
  private pausada = false
  private proximaBatida = 0
  private fase: Fase = 'jogando'
  private tFase = 0
  private t = 0
  private ledsVisiveis = 0
  private tremor = 0
  private clarao = 0
  private susto = 0
  private recorde: number | null
  private recordeNovo = false
  /** Frase da vitória que não bateu o recorde. */
  private objetivo: string | null = null
  private fagulhas: Fagulha[] = []
  private bolas: Bola[] = []
  private fundo!: HTMLCanvasElement
  private fogo!: Fogo
  private m = { visorH: 44, linhasY: 54, linhaH: 22, paletaY: 0, paletaH: 40, acaoY: 0, acaoH: 30, painelY: 0, guia: false, colX: 0, passoX: 30, d: 18 }

  constructor(
    private readonly jogo: Jogo,
    private readonly inicio: Inicio,
  ) {
    const { modo, nivel, salva } = inicio
    this.modo = modo
    this.nivel = nivel
    this.duelo = inicio.duelo ?? null
    this.n = modo.tamanho
    this.guiada = !this.duelo && modo === CLASSICO && !jaJogou()
    this.legenda = modo.soPosicao
      ? [['exato', 'COR NO LUGAR CERTO']]
      : [['exato', 'COR CERTA, LUGAR CERTO'], ['deslocado', 'COR CERTA, LUGAR ERRADO']]
    this.partida = salva?.partida ?? novaPartida(modo, tentativas(modo, nivel), inicio.senha)
    this.atual = salva?.partida ? [...salva.atual] : this.vazia()
    this.decorrido = salva?.decorrido ?? 0
    this.comecou = !!salva && !inicio.nova
    this.recorde = lerRecorde(modo, nivel)?.tentativas ?? null
    document.getElementById('historico')!.replaceChildren()
    this.partida.palpites.forEach((_, i) => this.listar(i))
    this.salvar()
    const tempo = nivel.tempo === null ? 'sem limite de tempo' : `${relogio(this.resta())} no relógio`
    anunciar(`Bomba armada. Você tem ${this.restam()} tentativas, ${tempo}.${this.guiada ? ` Toque em ${this.n} cores.` : this.comecou ? '' : ' Toque numa cor para começar.'}`)
  }

  private vazia = (): (Cor | null)[] => Array(this.modo.tamanho).fill(null)
  private restam = () => this.partida.tentativas - this.partida.palpites.length
  private resta = () => (this.nivel.tempo === null ? Infinity : Math.max(0, this.nivel.tempo - this.decorrido))
  private correndo = () => this.fase === 'jogando' && !this.pausada

  private salvar(): void {
    const { modo, nivel, duelo, partida, atual, decorrido } = this
    if (partida.estado === 'jogando') return salvarPartida({ modo, nivel, duelo, partida, atual, decorrido })
    marcarTerminou()
    if (!duelo) return apagarPartida(false)
    // O turno já está decidido: guarda o placar para continuar da próxima senha.
    this.turno ??= concluirTurno(duelo, partida.estado === 'desarmada' ? partida.palpites.length : null)
    if (this.turno.vencedor !== null) apagarPartida(true)
    else salvarPartida({ modo, nivel, duelo: this.turno.duelo, partida: null, atual: [], decorrido: 0 })
  }

  private listar(i: number): string {
    const { cores, resposta } = this.partida.palpites[i]
    const frase = `${cores.join(', ')}: ${resposta.exatos} no lugar certo${this.modo.soPosicao ? '' : `, ${resposta.deslocados} fora do lugar`}`
    const li = document.createElement('li')
    li.textContent = frase
    document.getElementById('historico')!.append(li)
    return frase
  }

  montar(): void {
    const { w, h } = this.jogo.palco
    const painelY = h - PAINEL
    const n = this.partida.tentativas
    const fixo = 6 + 42 + 4 + 5 + this.legenda.length * LINHA_LEGENDA + 32 + 4 + 27 + 4 + PAINEL
    // Doze linhas só cabem na menor tela com linhas mais baixas.
    const minimo = Math.min(20, Math.floor((h - fixo) / n))
    let sobra = h - fixo - n * minimo
    // Na partida guiada, a legenda continua visível se houver lugar para as duas.
    const guia = this.guiada && sobra >= FAIXA_GUIA
    if (guia) sobra -= FAIXA_GUIA
    const linhaH = minimo + Math.min(34 - minimo, Math.max(0, Math.floor(sobra / n)))
    sobra = Math.max(0, sobra - (linhaH - minimo) * n)
    const acaoH = 27 + Math.min(10, sobra)
    sobra -= acaoH - 27
    const paletaH = 32 + Math.min(20, sobra)
    sobra -= paletaH - 32
    const visorH = 42 + Math.min(16, sobra)
    const acaoY = painelY - acaoH - 4
    const paletaY = acaoY - paletaH - 4
    const leds = this.n > 4 ? 38 : 66
    const passoX = Math.min(34, Math.floor((w - 46 - leds) / this.n))
    const d = Math.min(linhaH - 3, 28, passoX - 2)
    this.m = { visorH, linhasY: 6 + visorH + 4, linhaH, paletaY, paletaH, acaoY, acaoH, painelY, guia, colX: 36, passoX, d }
    this.fundo = parede(w, h)
    this.fogo = new Fogo(w, 70)
    this.atualizarBotoes()
  }

  // --- Regras de interação --------------------------------------------------

  private atualizarBotoes(): void {
    const { palco } = this.jogo
    const { w } = palco
    const m = this.m
    const lista: Botao[] = []
    if (this.pausada) {
      const y = this.pausaY()
      lista.push({ id: 'continuar', rotulo: 'Continuar', x: 30, y, w: w - 60, h: 36, acao: () => this.pausar(false) })
      lista.push({ id: 'menu', rotulo: 'Sair para o menu', x: 30, y: y + 42, w: w - 60, h: 36, acao: () => this.sair() })
      lista.push({ id: 'som', rotulo: somLigado() ? 'Desligar som' : 'Ligar som', x: 30, y: y + 84, w: w - 60, h: 36, acao: () => this.trocarSom() })
    } else if (this.fase === 'jogando') {
      for (const b of this.atalhos()) lista.push(b)
      lista.push({ id: 'pausa', rotulo: 'Pausar', x: w - 38, y: 6, w: 32, h: m.visorH, inativo: !this.comecou, acao: () => this.pausar(true) })
      const linha = this.partida.palpites.length
      this.atual.forEach((c, i) => {
        lista.push({
          id: `encaixe${i}`,
          rotulo: c ? `Encaixe ${i + 1}: ${c}. Retirar` : `Encaixe ${i + 1}: vazio`,
          x: m.colX + i * m.passoX,
          y: m.linhasY + linha * m.linhaH,
          w: m.passoX,
          h: m.linhaH,
          inativo: !c,
          acao: () => this.retirar(i),
        })
      })
      const lp = this.larguraCor()
      CORES.forEach((c, i) => {
        lista.push({
          id: `cor-${c}`,
          rotulo: `Colocar ${c}`,
          x: 6 + i * lp,
          y: m.paletaY,
          w: lp,
          h: m.paletaH,
          inativo: this.atual.includes(c) || !this.atual.includes(null),
          acao: () => this.colocar(c),
        })
      })
      const la = Math.floor((w - 16) * 0.32)
      lista.push({ id: 'apagar', rotulo: 'Apagar última cor', x: 6, y: m.acaoY, w: la, h: m.acaoH, inativo: this.atual.every((c) => !c), acao: () => this.apagar() })
      lista.push({ id: 'cortar', rotulo: 'Cortar o fio', x: 10 + la, y: m.acaoY, w: w - 16 - la, h: m.acaoH, inativo: this.atual.includes(null), acao: () => this.cortar() })
    }
    if (this.fase === 'fim') {
      const y = m.acaoY
      const [a, b, c] = this.colunasFim()
      const outro = this.outroNivel()
      if (this.duelo) lista.push({ id: 'seguir', rotulo: 'Ver placar', ...a, y, h: m.acaoH, acao: () => this.seguir() })
      else lista.push({ id: 'denovo', rotulo: 'Jogar de novo', ...a, y, h: m.acaoH, acao: () => this.deNovo() })
      if (outro) lista.push({ id: 'nivel', rotulo: `${this.partida.estado === 'explodiu' ? 'Baixar' : 'Subir'} de nível: ${outro.nome}`, ...b, y, h: m.acaoH, acao: () => this.deNovo(outro) })
      lista.push({ id: 'menu', rotulo: 'Menu', ...(c ?? b), y, h: m.acaoH, acao: () => this.sair() })
    }
    palco.botoes(lista)
  }

  /** Nível oferecido no fim: acima depois da vitória, abaixo depois da derrota. */
  private outroNivel = () => (this.duelo ? null : vizinho(this.nivel, this.partida.estado === 'explodiu' ? -1 : 1))

  /** Posições dos dois ou três botões do fim; o primeiro é o principal. */
  private colunasFim(): { x: number; w: number }[] {
    const { w } = this.jogo.palco
    const partes = this.outroNivel() ? [0.43, 0.3, 0.27] : [0.62, 0.38]
    const livre = w - 12 - 4 * (partes.length - 1)
    let x = 6
    return partes.map((p, i) => {
      const larg = i === partes.length - 1 ? w - 6 - x : Math.floor(livre * p)
      const coluna = { x, w: larg }
      x += larg + 4
      return coluna
    })
  }

  private pausaY = () => this.m.linhasY + Math.floor((this.partida.tentativas * this.m.linhaH) / 2) - 10

  private pausar(sim: boolean): void {
    if (this.fase !== 'jogando' || !this.comecou || this.pausada === sim) return
    this.pausada = sim
    this.marca = performance.now()
    this.salvar()
    som.menu()
    anunciar(sim ? 'Jogo pausado' : 'Relógio correndo')
    this.atualizarBotoes()
  }

  private trocarSom(): void {
    alternarSom()
    som.menu()
    this.atualizarBotoes()
  }

  esconder(): void {
    this.pausar(true)
    this.salvar()
  }

  private larguraCor = () => Math.floor((this.jogo.palco.w - 12) / CORES.length)

  private colocar(c: Cor): void {
    const i = this.atual.indexOf(null)
    if (!this.correndo() || i < 0 || this.atual.includes(c)) return
    this.atual[i] = c
    this.comecou = true
    som.encaixar()
    if (this.guiada && !this.partida.palpites.length && !this.atual.includes(null)) anunciar('Agora corte o fio.')
    this.atualizarBotoes()
  }

  private retirar(i: number): void {
    if (!this.correndo() || !this.atual[i]) return
    this.atual[i] = null
    som.retirar()
    this.atualizarBotoes()
  }

  private apagar(): void {
    for (let i = this.n - 1; i >= 0; i--) if (this.atual[i]) return this.retirar(i)
  }

  private cortar(): void {
    if (!this.correndo() || this.atual.includes(null)) return
    const cores = this.atual as Cor[]
    this.partida = palpitar(this.partida, cores)
    this.atual = this.vazia()
    this.ledsVisiveis = 0
    this.salvar()
    som.cortar()
    this.faiscar(this.partida.palpites.length - 1, 14)
    this.mudar('revelando')
  }

  private mudar(f: Fase): void {
    this.fase = f
    this.tFase = 0
    this.atualizarBotoes()
  }

  private deNovo(nivel = this.nivel): void {
    som.menu()
    this.jogo.ir(new CenaPartida(this.jogo, { modo: this.modo, nivel, aoSair: this.inicio.aoSair }), true)
  }

  /** Menu e Recomeçar, no canto do painel, sem precisar pausar antes. */
  private atalhos(): Botao[] {
    const { w } = this.jogo.palco
    const lado = Math.floor((w - 54) / 2)
    const base = { x: w - lado, w: lado, h: PAINEL / 2 }
    const y = this.m.painelY
    const menu: Botao = { ...base, id: 'menu', rotulo: 'Sair para o menu', y, acao: () => this.sair() }
    // No duelo a senha foi montada por alguém: recomeçar seria perder o turno.
    if (this.duelo) return [menu]
    const rotulo = this.confirmar > 0 ? 'Toque de novo para recomeçar' : 'Recomeçar'
    return [menu, { ...base, id: 'recomecar', rotulo, y: y + PAINEL / 2, acao: () => this.recomecar() }]
  }

  private recomecar(): void {
    // Sem nenhum palpite não há o que perder.
    if (this.confirmar > 0 || !this.partida.palpites.length) return this.deNovo()
    this.confirmar = 3
    som.retirar()
    anunciar('Toque de novo em Recomeçar para trocar a senha e começar do zero.')
    this.atualizarBotoes()
  }

  private seguir(): void {
    som.menu()
    if (this.turno) this.inicio.aoConcluir?.(this.turno)
  }

  private sair(): void {
    this.salvar()
    som.menu()
    this.inicio.aoSair()
  }

  /** Pula a revelação da resposta ou a explosão. */
  tocar(): boolean {
    if (menosMovimento()) return false
    if (this.fase === 'revelando') {
      this.ledsVisiveis = this.n
      this.concluirPalpite()
      return true
    }
    if (this.fase !== 'pavio' && this.fase !== 'explodindo') return false
    this.tremor = this.clarao = 0
    this.fagulhas = []
    this.mostrarExplosao()
    return true
  }

  tecla(e: KeyboardEvent): void {
    if (e.key === 'Escape') return this.fase === 'jogando' ? this.pausar(!this.pausada) : this.fase === 'fim' ? this.sair() : undefined
    if (!this.correndo()) return
    const n = Number(e.key)
    if (n >= 1 && n <= CORES.length) this.colocar(CORES[n - 1])
    else if (e.key === 'Backspace') this.apagar()
    else if (e.key === 'Enter' && !(document.activeElement instanceof HTMLButtonElement)) this.cortar()
  }

  // --- Andamento ------------------------------------------------------------

  private leds(i: number): ('exato' | 'deslocado' | 'nada')[] {
    const { exatos, deslocados } = this.partida.palpites[i].resposta
    return Array.from({ length: this.n }, (_, k) => (k < exatos ? 'exato' : k < exatos + deslocados ? 'deslocado' : 'nada'))
  }

  private avancar(dt: number): void {
    const agora = performance.now()
    // O relógio usa o tempo real, e não o dos quadros, que pode ser menor em aparelhos lentos.
    const real = this.marca ? Math.min(1, (agora - this.marca) / 1000) : 0
    this.marca = agora
    if (this.pausada) return
    this.t += dt
    this.tFase += dt
    this.tremor = Math.max(0, this.tremor - dt * 3)
    this.clarao = Math.max(0, this.clarao - dt * 2)
    this.susto = Math.max(0, this.susto - dt)
    this.fagulhas = this.fagulhas.filter((f) => (f.vida -= dt) > 0)
    for (const f of this.fagulhas) {
      f.x += f.vx * dt
      f.y += f.vy * dt
      f.vy += 260 * dt
    }

    if (this.confirmar > 0) {
      this.confirmar = Math.max(0, this.confirmar - dt)
      if (this.confirmar === 0) this.atualizarBotoes()
    }
    if (this.fase === 'jogando') {
      if (this.comecou) this.decorrido += real
      if (this.resta() <= 0) {
        this.partida = esgotarTempo(this.partida)
        this.atual = this.vazia()
        this.salvar()
        this.susto = 0.9
        som.pavio()
        return this.mudar('pavio')
      }
      this.proximaBatida -= dt
      if (this.urgente() && this.proximaBatida <= 0) {
        som.coracao()
        this.proximaBatida = this.resta() < 10 ? 0.55 : 0.85
      }
    } else if (this.fase === 'revelando') {
      const quando = (k: number) => 0.35 + k * PASSO_LED + (k === this.n - 1 ? PAUSA_ULTIMO : 0)
      if (this.ledsVisiveis < this.n && this.tFase >= quando(this.ledsVisiveis)) {
        const tipo = this.leds(this.partida.palpites.length - 1)[this.ledsVisiveis++]
        if (tipo === 'exato') som.ledExato()
        else if (tipo === 'deslocado') som.ledDeslocado()
        else som.ledNada()
      }
      if (this.tFase >= quando(this.n - 1) + 0.35) this.concluirPalpite()
    } else if (this.fase === 'silencio' && this.tFase > 1) {
      som.desarmar()
      // No duelo a senha vem de uma pessoa, então não vale recorde.
      this.recordeNovo = !this.duelo && registrar(this.modo, this.nivel, { tentativas: this.partida.palpites.length, segundos: Math.floor(this.decorrido) })
      const recorde = lerRecorde(this.modo, this.nivel)
      this.recorde = recorde?.tentativas ?? this.partida.palpites.length
      if (!this.duelo && !this.recordeNovo && recorde) this.objetivo = faltou(recorde, this.partida.palpites.length)
      this.mudar('fim')
      anunciar(`Bomba desarmada em ${this.partida.palpites.length} tentativas. A senha era ${this.partida.senha.join(', ')}.${this.objetivo ? ` ${this.objetivo}.` : ''}`)
    } else if (this.fase === 'pavio' && this.tFase > 0.9) {
      this.explodir()
    } else if (this.fase === 'explodindo' && this.tFase > 2.1) {
      this.mostrarExplosao()
    }
  }

  private mostrarExplosao(): void {
    this.mudar('fim')
    anunciar(`A bomba explodiu. A senha era ${this.partida.senha.join(', ')}.`)
  }

  /** 1 no começo, 0 no fim: vale o que estiver mais perto de acabar. */
  private folga(): number {
    const fios = (this.restam() - 1) / (this.partida.tentativas - 1)
    return this.nivel.tempo === null ? fios : Math.min(fios, this.resta() / this.nivel.tempo)
  }

  private urgente = () => this.comecou && (this.restam() === 1 || this.resta() < 30)

  private concluirPalpite(): void {
    const { palpites, estado } = this.partida
    const frase = this.listar(palpites.length - 1)
    if (!this.duelo) marcarJogou()

    if (estado === 'desarmada') return this.mudar('silencio')
    som.erro()
    this.tremor = 1
    this.susto = 0.9
    this.faiscar(palpites.length - 1, 22)
    if (estado === 'explodiu') {
      som.pavio()
      return this.mudar('pavio')
    }
    const restam = this.restam()
    anunciar(`${frase}. ${restam === 1 ? 'Último fio!' : `Restam ${restam} tentativas.`}${this.guiada && palpites.length === 1 ? ` ${explicar(palpites[0].resposta)}` : ''}`)
    this.mudar('jogando')
  }

  private faiscar(linha: number, n: number): void {
    const x = this.fimDosEncaixes() + 5
    const y = this.m.linhasY + (linha + 0.5) * this.m.linhaH
    for (let i = 0; i < n; i++)
      this.fagulhas.push({ x, y, vx: (Math.random() - 0.5) * 190, vy: -Math.random() * 130, vida: 0.2 + Math.random() * 0.5 })
  }

  private explodir(): void {
    const { w, h } = this.jogo.palco
    som.explodir()
    this.clarao = 1
    this.tremor = 3
    this.bolas = Array.from({ length: 46 }, (_, i) => {
      const ang = Math.random() * Math.PI * 2
      const dist = Math.sqrt(i / 46)
      return {
        x: w / 2 + Math.cos(ang) * dist * w * 0.6,
        y: h * 0.42 + Math.sin(ang) * dist * h * 0.5,
        r: 26 + Math.random() * 40,
        atraso: dist * 0.7 + Math.random() * 0.2,
        dura: 0.7 + Math.random() * 0.6,
      }
    })
    this.mudar('explodindo')
  }

  // --- Desenho --------------------------------------------------------------

  private fimDosEncaixes = () => this.m.colX + this.m.passoX * this.n

  desenhar(g: CanvasRenderingContext2D, dt: number): void {
    this.avancar(dt)
    const { w, h } = this.jogo.palco
    const m = this.m
    const calmo = menosMovimento()
    const explodiu = this.partida.estado === 'explodiu' && this.fase === 'fim'

    g.save()
    if (this.tremor > 0 && !calmo) {
      const f = this.tremor * 3
      g.translate(Math.round((Math.random() - 0.5) * f), Math.round((Math.random() - 0.5) * f))
    }
    g.drawImage(this.fundo, 0, 0)
    this.desenharVisor(g)
    g.drawImage(placa(w - 12, m.linhaH * this.partida.tentativas + 4, 0.26), 6, m.linhasY - 2)
    const dica = this.dica()
    if (dica) this.desenharDica(g, dica)
    // No fim do modo solo, o resultado ocupa também o lugar da legenda.
    if (!this.pausada && (!dica || m.guia) && (this.fase !== 'fim' || this.duelo)) this.desenharLegenda(g)
    if (this.pausada) this.desenharPausa(g)
    else for (let i = 0; i < this.partida.tentativas; i++) this.desenharLinha(g, i)

    if (this.fase === 'fim') this.desenharFim(g, dt, explodiu)
    else this.desenharControles(g)

    for (const f of this.fagulhas) {
      g.fillStyle = f.vida > 0.35 ? '#fff6c0' : f.vida > 0.18 ? '#ffb028' : '#c23a07'
      g.fillRect(Math.round(f.x), Math.round(f.y), 2, 2)
    }

    if (this.fase === 'explodindo') {
      for (const b of this.bolas) {
        const idade = (this.tFase - b.atraso) / b.dura
        if (idade < 0 || idade >= 1) continue
        const c = chama(b.r * (0.5 + Math.min(1, idade * 2.5) * 0.6), idade)
        g.drawImage(c, Math.round(b.x - c.width / 2), Math.round(b.y - c.height / 2 - idade * 14))
      }
    }
    g.restore()

    this.desenharPainel(g)

    if ((this.correndo() && this.urgente()) || this.fase === 'pavio') {
      // Só nas bordas: vermelho sobre os pinos confundiria amarelo com laranja.
      const a = calmo ? 0.3 : 0.12 + 0.3 * Math.max(0, Math.sin(this.t * 6))
      g.fillStyle = `rgba(255,0,0,${a.toFixed(3)})`
      for (const e of [3, 6, 10]) {
        g.fillRect(0, 0, w, e)
        g.fillRect(0, h - e, w, e)
        g.fillRect(0, e, e, h - 2 * e)
        g.fillRect(w - e, e, e, h - 2 * e)
      }
    }
    if (this.clarao > 0 && !calmo) {
      g.fillStyle = `rgba(255,244,214,${this.clarao.toFixed(3)})`
      g.fillRect(0, 0, w, h)
    }
  }

  private desenharVisor(g: CanvasRenderingContext2D): void {
    const { w } = this.jogo.palco
    const { visorH } = this.m
    g.drawImage(placa(w - 12, visorH, 0.4), 6, 6)

    // Contador vermelho.
    const vy = 6 + Math.floor((visorH - 32) / 2)
    // Com limite, conta para baixo; no Recruta, só mostra o tempo gasto.
    g.drawImage(placa(66, 32, 0.02, true), 12, vy)
    const tempo = this.nivel.tempo === null ? this.decorrido : Math.ceil(this.resta())
    const [min, dez, uni] = relogio(tempo).replace(':', '').split('').map(Number)
    const aceso = !(this.correndo() && this.resta() < 30 && this.decorrido % 0.5 > 0.38)
    seteSegmentos(g, aceso ? min : null, 17, vy + 5, 15, 22)
    seteSegmentos(g, aceso ? dez : null, 40, vy + 5, 15, 22)
    seteSegmentos(g, aceso ? uni : null, 58, vy + 5, 15, 22)
    g.fillStyle = this.fase === 'jogando' && this.decorrido % 1 > 0.5 ? '#2a0604' : '#ff2414'
    g.fillRect(35, vy + 11, 2, 3)
    g.fillRect(35, vy + 19, 2, 3)

    // Pausa.
    const aperta = this.jogo.palco.pressionado === 'pausa'
    const pausavel = this.fase === 'jogando' && this.comecou
    g.drawImage(placa(26, 32, pausavel ? 0.46 : 0.2, aperta && pausavel), w - 38, vy)
    g.fillStyle = pausavel ? '#ffe36a' : '#5c584c'
    if (this.pausada) for (let i = 0; i < 6; i++) g.fillRect(w - 29 + i, vy + 10 + i, 1, 12 - i * 2)
    else {
      g.fillRect(w - 30, vy + 11, 3, 10)
      g.fillRect(w - 24, vy + 11, 3, 10)
    }

    // Cofre com a senha.
    const aberto = this.fase === 'fim'
    const cx = 82
    const cw = w - 42 - cx
    const ultimo = this.fase === 'jogando' && this.restam() === 1
    texto(g, aberto ? 'COFRE ABERTO' : ultimo ? 'ÚLTIMO FIO!' : 'COFRE LACRADO', cx + cw / 2, vy - 2, aberto ? '#a8ff9a' : ultimo ? '#ffe36a' : '#e8e2cc', { alinhar: 'centro', sombra: '#12100d' })
    g.drawImage(placa(cw, 24, 0.08, true), cx, vy + 9)
    const passo = Math.floor((cw - 6) / this.n)
    const dp = Math.min(18, passo - 1)
    for (let i = 0; i < this.n; i++) {
      const x = cx + 3 + i * passo
      if (aberto) g.drawImage(pino(this.partida.senha[i], dp), x + Math.floor((passo - dp) / 2), vy + 21 - Math.floor(dp / 2))
      else {
        g.drawImage(placa(passo - 2, 18, 0.5), x + 1, vy + 12)
        texto(g, '?', x + passo / 2, vy + 17, '#12100d', { alinhar: 'centro' })
      }
    }
  }

  /** Aviso curto entre o tabuleiro e a paleta. */
  private dica(): string | null {
    if (this.fase !== 'jogando' || this.pausada) return null
    if (this.guiada) {
      const { palpites } = this.partida
      if (!palpites.length) return this.atual.includes(null) ? `TOQUE EM ${this.n} CORES` : 'AGORA CORTE O FIO'
      if (palpites.length === 1 && this.atual.every((c) => !c)) return explicar(palpites[0].resposta)
    }
    return this.comecou ? null : 'TOQUE NUMA COR PARA COMEÇAR'
  }

  /** Sem faixa própria, ocupa o lugar da legenda, para não cobrir o tabuleiro nem a paleta. */
  private desenharDica(g: CanvasRenderingContext2D, s: string): void {
    const { w } = this.jogo.palco
    const y = this.m.guia ? this.m.paletaY - FAIXA_GUIA + 1 : this.m.linhasY + this.partida.tentativas * this.m.linhaH + 4
    const h = this.m.guia ? FAIXA_GUIA - 4 : this.legenda.length * LINHA_LEGENDA
    g.fillStyle = 'rgba(8,5,3,0.85)'
    g.fillRect(6, y, w - 12, h)
    const escala = h >= 20 && larguraTexto(s, 2) <= w - 20 ? 2 : 1
    const linhas = quebrar(s, w - 16)
    const y0 = y + Math.floor((h - (linhas.length - 1) * LINHA_LEGENDA - 7 * escala) / 2)
    linhas.forEach((l, i) => texto(g, l, w / 2, y0 + i * LINHA_LEGENDA, '#ffe36a', { escala, alinhar: 'centro', sombra: '#120402' }))
  }

  /** Explica as luzes logo abaixo do painel, durante toda a partida. */
  private desenharLegenda(g: CanvasRenderingContext2D): void {
    const { w } = this.jogo.palco
    const y = this.m.linhasY + this.partida.tentativas * this.m.linhaH + 4
    const x = Math.round((w - 14 - Math.max(...this.legenda.map(([, s]) => larguraTexto(s)))) / 2)
    g.fillStyle = 'rgba(8,5,3,0.75)'
    g.fillRect(6, y, w - 12, this.legenda.length * LINHA_LEGENDA)
    this.legenda.forEach(([tipo, s], i) => {
      g.drawImage(led(tipo, 9), x, y + 2 + i * LINHA_LEGENDA)
      texto(g, s, x + 14, y + 3 + i * LINHA_LEGENDA, '#f4efe0')
    })
  }

  private desenharPausa(g: CanvasRenderingContext2D): void {
    const { w, pressionado } = this.jogo.palco
    const y = this.pausaY()
    texto(g, 'PAUSADO', w / 2, y - 52, '#ff4a2a', { escala: 3, alinhar: 'centro', sombra: '#1a0402' })
    texto(g, 'A BOMBA ESPERA POR VOCÊ', w / 2, y - 20, '#e8e2cc', { alinhar: 'centro' })
    ;[['continuar', 'CONTINUAR'], ['menu', 'MENU'], ['som', somLigado() ? 'SOM: LIGADO' : 'SOM: DESLIGADO']].forEach(([id, s], i) => {
      g.drawImage(placa(w - 60, 36, 0.45, pressionado === id), 30, y + i * 42)
      texto(g, s, w / 2, y + 11 + i * 42, '#ffe36a', { escala: 2, alinhar: 'centro', sombra: '#120a02' })
    })
  }

  private desenharLinha(g: CanvasRenderingContext2D, i: number): void {
    const { w } = this.jogo.palco
    const m = this.m
    const y = m.linhasY + i * m.linhaH
    const cy = y + Math.floor(m.linhaH / 2)
    const usadas = this.partida.palpites.length
    const ativa = i === usadas && this.fase === 'jogando'
    const passada = i < usadas

    if (ativa) {
      g.fillStyle = 'rgba(255,150,30,0.17)'
      g.fillRect(8, y, w - 16, m.linhaH)
      if (Math.floor(this.t * 2.5) % 2 === 0) texto(g, '>', 10, cy - 3, '#ffe36a')
    }
    texto(g, String(i + 1), 32, cy - 3, ativa ? '#ffe36a' : passada ? '#b9b29c' : '#6f6a5c', { alinhar: 'dir' })

    // O fio atravessa a linha e fica cortado depois do palpite.
    const fim = this.fimDosEncaixes()
    g.fillStyle = '#120303'
    g.fillRect(m.colX, cy - 2, fim - m.colX, 5)
    g.fillStyle = passada ? '#4a1410' : '#b01c14'
    g.fillRect(m.colX, cy - 1, fim - m.colX, 3)
    g.fillStyle = passada ? '#6b241c' : '#ff6a50'
    g.fillRect(m.colX, cy - 1, fim - m.colX, 1)
    if (passada) {
      g.fillStyle = '#d98a3a'
      g.fillRect(fim - 2, cy - 3, 2, 2)
      g.fillRect(fim + 7, cy + 1, 2, 2)
    } else {
      g.fillStyle = '#b01c14'
      g.fillRect(fim, cy - 1, 10, 3)
      g.fillStyle = '#ff6a50'
      g.fillRect(fim, cy - 1, 10, 1)
    }

    for (let k = 0; k < this.n; k++) {
      const x = m.colX + k * m.passoX + Math.floor((m.passoX - m.d) / 2)
      const cor = passada ? this.partida.palpites[i].cores[k] : ativa ? this.atual[k] : null
      g.drawImage(encaixe(m.d, ativa), x, cy - Math.floor(m.d / 2))
      if (cor) g.drawImage(pino(cor, m.d - 2), x + 1, cy - Math.floor(m.d / 2) + 1)
    }

    // Um número por tipo de luz. Uma fileira de luzes parecia indicar a posição de cada cor.
    const revelando = i === usadas - 1 && this.fase === 'revelando'
    const acesas = passada ? this.leds(i).slice(0, revelando ? this.ledsVisiveis : undefined) : []
    // O símbolo vem antes do número: "1●" parecia "10".
    const tipos = this.modo.soPosicao ? (['exato'] as const) : (['exato', 'deslocado'] as const)
    const grupo = 23
    const vao = Math.max(8, Math.min(18, w - 10 - (fim + 12) - 2 * grupo))
    tipos.forEach((tipo, k) => {
      const x = w - 10 - grupo - (tipos.length - 1 - k) * (grupo + vao)
      const n = acesas.filter((a) => a === tipo).length
      g.drawImage(led(n || (passada && !revelando) ? tipo : 'apagado'), x, cy - 5)
      if (passada) texto(g, String(n), x + 13, cy - 7, !n ? '#7d776a' : tipo === 'exato' ? '#8dff7a' : '#ffb52a', { escala: 2, sombra: '#0c0a08' })
    })
  }

  private desenharControles(g: CanvasRenderingContext2D): void {
    const { w, pressionado } = this.jogo.palco
    const m = this.m
    const livre = this.correndo()
    const lp = this.larguraCor()
    CORES.forEach((c, i) => {
      const x = 6 + i * lp
      const usada = this.atual.includes(c)
      const aperta = pressionado === `cor-${c}` && !usada
      g.drawImage(placa(lp - 2, m.paletaH, usada ? 0.14 : 0.36, aperta), x + 1, m.paletaY)
      const d = 28
      const px = x + Math.floor((lp - d) / 2)
      const py = m.paletaY + Math.floor((m.paletaH - d) / 2) + (aperta ? 1 : 0)
      if (usada) g.drawImage(encaixe(d), px, py)
      else {
        g.globalAlpha = livre ? 1 : 0.45
        g.drawImage(pino(c, d), px, py)
        g.globalAlpha = 1
      }
    })
    const la = Math.floor((w - 16) * 0.32)
    this.botao(g, 'apagar', 'APAGAR', 6, la, livre && this.atual.some(Boolean), 1)
    this.botao(g, 'cortar', 'CORTAR FIO', 10 + la, w - 16 - la, livre && !this.atual.includes(null), 2)
  }

  private botao(g: CanvasRenderingContext2D, id: string, s: string, x: number, w: number, ativo: boolean, escala: number): void {
    const { acaoY: y, acaoH: h } = this.m
    const aperta = ativo && this.jogo.palco.pressionado === id
    g.drawImage(placa(w, h, ativo ? 0.44 : 0.18, aperta), x, y)
    const cor = !ativo ? '#7d776a' : escala === 2 ? '#ffe36a' : '#f4efe0'
    const linhas = s.split('\n')
    const y0 = y + Math.floor((h - 7 * escala - (linhas.length - 1) * 11) / 2) + (aperta ? 1 : 0)
    linhas.forEach((l, i) => texto(g, l, x + w / 2, y0 + i * 11, cor, { alinhar: 'centro', escala, sombra: '#0c0a08' }))
  }

  private desenharFim(g: CanvasRenderingContext2D, dt: number, explodiu: boolean): void {
    const { w } = this.jogo.palco
    const m = this.m
    if (explodiu) {
      g.fillStyle = 'rgba(10,3,0,0.45)'
      g.fillRect(0, m.linhasY - 2, w, m.linhaH * this.partida.tentativas + 4)
      this.fogo.desenhar(g, 0, m.acaoY + m.acaoH + 4 - 70, menosMovimento() ? 0 : dt)
    }
    const n = this.partida.palpites.length
    // O modo solo mostra mais uma linha (recorde ou senha) e usa também o lugar da legenda.
    const topo = this.duelo ? m.paletaY : m.linhasY + m.linhaH * this.partida.tentativas + 4
    const altura = m.paletaY + m.paletaH - topo
    const mostraSenha = explodiu && !this.duelo
    // Com muitas linhas no tabuleiro sobra pouco: os textos se apertam para a senha continuar grande.
    const apertado = altura < 50
    const dp = Math.min(28, altura - (apertado ? 14 : 27), Math.floor((w - 12 - 78) / this.n) - 1)
    const conteudo = mostraSenha ? (apertado ? 12 : 27) + dp : this.objetivo ? (apertado ? 45 : 48) : 36
    const y = topo + Math.floor((altura - conteudo) / 2) - (mostraSenha && !apertado ? 4 : 0)
    if (!explodiu) g.drawImage(placa(w - 12, altura, 0.16), 6, topo)
    const linha = explodiu
      ? this.resta() <= 0
        ? 'O TEMPO ACABOU'
        : 'OS FIOS ACABARAM'
      : this.recordeNovo
        ? `NOVO RECORDE: ${n} EM ${relogio(this.decorrido)}!`
        : `${n} ${n === 1 ? 'TENTATIVA' : 'TENTATIVAS'} EM ${relogio(this.decorrido)}`
    const quem = this.duelo ? `${nomeJogador(outro(this.duelo.arma))}: ` : ''
    if (mostraSenha && apertado) texto(g, `VOCÊ EXPLODIU: ${linha}`, w / 2, y + 1, '#ffe36a', { alinhar: 'centro', sombra: '#120402' })
    else {
      texto(g, explodiu ? 'VOCÊ EXPLODIU' : 'BOMBA DESARMADA', w / 2, y + 5, explodiu ? '#ffe36a' : '#8dff7a', { escala: 2, alinhar: 'centro', sombra: '#120402' })
      texto(g, quem + linha, w / 2, y + (mostraSenha ? 22 : apertado && this.objetivo ? 23 : 26), '#f4efe0', { alinhar: 'centro', sombra: '#120402' })
    }
    if (this.objetivo) texto(g, this.objetivo, w / 2, y + (apertado ? 34 : 39), '#ffb52a', { alinhar: 'centro', sombra: '#120402' })
    if (mostraSenha) {
      const rotulo = 'A SENHA ERA:'
      const x = Math.round((w - larguraTexto(rotulo) - 7 - this.n * (dp + 1)) / 2)
      const py = y + (apertado ? 12 : 32)
      texto(g, rotulo, x, py + Math.floor((dp - 7) / 2), '#ffe36a', { sombra: '#120402' })
      this.partida.senha.forEach((c, i) => g.drawImage(pino(c, dp), x + larguraTexto(rotulo) + 7 + i * (dp + 1), py))
    }
    const [a, b, c] = this.colunasFim()
    if (this.duelo) this.botao(g, 'seguir', 'PLACAR', a.x, a.w, true, 2)
    else this.botao(g, 'denovo', 'DE NOVO', a.x, a.w, true, 2)
    if (c) this.botao(g, 'nivel', explodiu ? 'BAIXAR DE\nNÍVEL' : 'SUBIR DE\nNÍVEL', b.x, b.w, true, 1)
    this.botao(g, 'menu', 'MENU', (c ?? b).x, (c ?? b).w, true, 1)
  }

  private desenharPainel(g: CanvasRenderingContext2D): void {
    const { w } = this.jogo.palco
    const y = this.m.painelY
    const meio = 54
    const lado = Math.floor((w - meio) / 2)
    g.drawImage(placa(lado, PAINEL, 0.34), 0, y)
    g.drawImage(placa(meio, PAINEL, 0.1, true), lado, y)
    const numero = (s: string, x: number) => {
      texto(g, s, x, y + 10, '#e0281a', { escala: 3, alinhar: 'centro', sombra: '#1c0402' })
    }
    numero(String(this.restam()), lado / 2)
    const placar = this.turno && this.fase === 'fim' ? this.turno.duelo.pontos : this.duelo?.pontos
    if (this.pausada || this.fase === 'fim') {
      g.drawImage(placa(w - lado - meio, PAINEL, 0.34), lado + meio, y)
      numero(placar ? placar.join('-') : this.recorde ? String(this.recorde) : '-', w - lado / 2)
      texto(g, placar ? 'PLACAR' : 'RECORDE', w - lado / 2, y + 39, '#d8d2bc', { alinhar: 'centro', sombra: '#12100d' })
    } else {
      const h = PAINEL / 2
      const livre = this.fase === 'jogando'
      const item = (id: string, s: string, yb: number, cor: string) => {
        const aperta = livre && this.jogo.palco.pressionado === id
        g.drawImage(placa(w - lado - meio, h, livre ? 0.44 : 0.2, aperta), lado + meio, yb)
        texto(g, s, w - lado / 2, yb + 10 + (aperta ? 1 : 0), livre ? cor : '#7d776a', { alinhar: 'centro', sombra: '#12100d' })
      }
      item('menu', 'MENU', y, '#ffe36a')
      if (!placar) item('recomecar', this.confirmar > 0 ? 'CERTEZA?' : 'RECOMEÇAR', y + h, this.confirmar > 0 ? '#ff6a50' : '#ffe36a')
      else {
        g.drawImage(placa(w - lado - meio, h, 0.3), lado + meio, y + h)
        texto(g, `PLACAR ${placar.join('-')}`, w - lado / 2, y + h + 10, '#d8d2bc', { alinhar: 'centro', sombra: '#12100d' })
      }
    }
    texto(g, 'RESTAM', lado / 2, y + 39, '#d8d2bc', { alinhar: 'centro', sombra: '#12100d' })

    const tensao = Math.min(4, Math.floor((1 - this.folga()) * 4.6))
    let exp: Expressao = 'normal'
    if (this.partida.estado === 'explodiu' && (this.fase === 'explodindo' || this.fase === 'fim')) exp = 'fuligem'
    else if (this.partida.estado === 'desarmada' && this.fase === 'fim') exp = 'alivio'
    else if (this.susto > 0 || this.fase === 'pavio') exp = 'susto'
    const olhar = this.fase === 'revelando' ? 1 : [0, 0, -1, 0, 1, 0][Math.floor(this.t / 1.3) % 6]
    const piscando = exp !== 'susto' && this.t % 3.1 < 0.12
    const f = rosto(tensao, olhar, piscando, exp)
    g.drawImage(f, lado + Math.floor((meio - ROSTO.w) / 2), y + PAINEL - ROSTO.h - 2)
  }
}
