// Riff original do menu, tocado por osciladores e agendado um pouco à frente.
const BPM = 132
const PASSO = 60 / BPM / 4
const RE = 73.42

// Semitons a partir do ré grave; null é pausa. Cada linha é um compasso.
const RIFF: (number | null)[] = [
  0, null, null, 0, null, 3, null, 5, null, null, 6, 5, 3, null, 0, null,
  0, null, null, 0, null, 3, null, 5, null, 8, null, 7, null, 5, 3, null,
  0, null, null, 0, null, 3, null, 5, null, null, 6, 5, 3, null, 0, null,
  -4, null, null, null, -4, null, -4, null, -2, null, null, null, -2, null, -1, null,
]
const SOLO: Record<number, number> = {
  64: 24, 68: 27, 72: 29, 75: 30, 76: 29, 78: 27, 80: 24, 86: 22, 88: 24,
  96: 24, 100: 27, 104: 31, 107: 29, 108: 27, 112: 20, 116: 24, 120: 22, 124: 26,
}

export class Musica {
  private readonly volume: GainNode
  private readonly guitarra: AudioNode
  private readonly estouro: AudioBuffer
  private relogio = 0
  private passo = 0
  private quando = 0

  constructor(
    private readonly ctx: AudioContext,
    destino: AudioNode,
  ) {
    this.volume = ctx.createGain()
    this.volume.gain.value = 0
    this.volume.connect(destino)

    const curva = new Float32Array(257)
    for (let i = 0; i < 257; i++) curva[i] = Math.tanh((i / 128 - 1) * 5)
    const distorcao = ctx.createWaveShaper()
    distorcao.curve = curva
    const caixa = ctx.createBiquadFilter()
    caixa.type = 'lowpass'
    caixa.frequency.value = 2400
    const nivel = ctx.createGain()
    nivel.gain.value = 0.2
    distorcao.connect(caixa).connect(nivel).connect(this.volume)
    this.guitarra = distorcao

    this.estouro = ctx.createBuffer(1, 4410, 22050)
    const d = this.estouro.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }

  tocar(): void {
    if (this.relogio) return
    const t = this.ctx.currentTime
    this.volume.gain.cancelScheduledValues(t)
    this.volume.gain.setValueAtTime(0.55, t)
    this.passo = 0
    this.quando = t + 0.08
    this.relogio = window.setInterval(() => this.agendar(), 60)
  }

  parar(): void {
    if (!this.relogio) return
    clearInterval(this.relogio)
    this.relogio = 0
    const t = this.ctx.currentTime
    this.volume.gain.cancelScheduledValues(t)
    this.volume.gain.setValueAtTime(this.volume.gain.value, t)
    this.volume.gain.linearRampToValueAtTime(0, t + 0.5)
  }

  private agendar(): void {
    // Se o navegador atrasou o temporizador, retoma sem despejar notas acumuladas.
    if (this.quando < this.ctx.currentTime) this.quando = this.ctx.currentTime + 0.05
    while (this.quando < this.ctx.currentTime + 0.25) {
      this.tocarPasso(this.passo, this.quando)
      this.passo = (this.passo + 1) % (RIFF.length * 2)
      this.quando += PASSO
    }
  }

  private tocarPasso(p: number, t: number): void {
    const i = p % RIFF.length
    const n = RIFF[i]
    if (n !== null) {
      let dura = 1
      while (dura < 4 && RIFF[(i + dura) % RIFF.length] === null) dura++
      const f = RE * 2 ** (n / 12)
      const s = dura * PASSO * 0.92
      this.nota(f, t, s, 0.4, 'sawtooth', this.guitarra)
      this.nota(f * 1.4983, t, s, 0.3, 'sawtooth', this.guitarra)
      this.nota(f / 2 < 36 ? f : f / 2, t, s, 0.3, 'square', this.volume)
    }
    const solo = SOLO[p]
    if (solo !== undefined) this.nota(RE * 2 ** (solo / 12), t, PASSO * 3, 0.09, 'square', this.volume)

    const tempo = i % 16
    if (tempo === 0 || tempo === 6 || tempo === 10) this.bumbo(t)
    if (tempo === 4 || tempo === 12 || i === 62) this.ruido(t, 0.16, 0.4, 1500)
    if (i % 2 === 0) this.ruido(t, 0.035, 0.13, 7000)
  }

  private nota(f: number, t: number, dura: number, vol: number, tipo: OscillatorType, para: AudioNode): void {
    const o = this.ctx.createOscillator()
    const v = this.ctx.createGain()
    o.type = tipo
    o.frequency.value = f
    v.gain.setValueAtTime(vol, t)
    v.gain.setValueAtTime(vol * 0.8, t + dura * 0.7)
    v.gain.linearRampToValueAtTime(0, t + dura)
    o.connect(v).connect(para)
    o.start(t)
    o.stop(t + dura)
  }

  private bumbo(t: number): void {
    const o = this.ctx.createOscillator()
    const v = this.ctx.createGain()
    o.frequency.setValueAtTime(150, t)
    o.frequency.exponentialRampToValueAtTime(42, t + 0.11)
    v.gain.setValueAtTime(0.75, t)
    v.gain.exponentialRampToValueAtTime(0.001, t + 0.16)
    o.connect(v).connect(this.volume)
    o.start(t)
    o.stop(t + 0.16)
  }

  private ruido(t: number, dura: number, vol: number, corte: number): void {
    const s = this.ctx.createBufferSource()
    s.buffer = this.estouro
    const f = this.ctx.createBiquadFilter()
    f.type = 'highpass'
    f.frequency.value = corte
    const v = this.ctx.createGain()
    v.gain.setValueAtTime(vol, t)
    v.gain.exponentialRampToValueAtTime(0.001, t + dura)
    s.connect(f).connect(v).connect(this.volume)
    s.start(t)
    s.stop(t + dura)
  }
}
