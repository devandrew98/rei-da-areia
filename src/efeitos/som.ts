// Todos os sons são criados na hora pelo próprio celular (Web Audio): não tem arquivo para baixar.
import { lerDados } from '../estado/dados.ts'

let ctx: AudioContext | null = null
let mestre: GainNode
let chiado: AudioBuffer

/** Prepara o áudio. O navegador só libera depois do primeiro toque na tela. */
function preparar(): AudioContext | null {
  if (!lerDados().ajustes.sons || typeof AudioContext === 'undefined') return null
  if (!ctx) {
    ctx = new AudioContext()
    mestre = ctx.createGain()
    mestre.gain.value = 0.55
    // O compressor segura o volume quando vários sons tocam juntos.
    mestre.connect(ctx.createDynamicsCompressor()).connect(ctx.destination)
    chiado = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const canal = chiado.getChannelData(0)
    for (let i = 0; i < canal.length; i++) canal[i] = Math.random() * 2 - 1
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

interface Nota {
  quando?: number
  dura?: number
  volume?: number
  tipo?: OscillatorType
  /** Escorrega até esta frequência */
  ate?: number
  /** Abafa os agudos acima disto */
  abafa?: number
}

function nota(freq: number, { quando = 0, dura = 0.2, volume = 0.3, tipo = 'sine', ate, abafa }: Nota = {}) {
  const c = ctx!
  const t = c.currentTime + quando
  const osc = c.createOscillator()
  const ganho = c.createGain()
  osc.type = tipo
  osc.frequency.setValueAtTime(freq, t)
  if (ate) osc.frequency.exponentialRampToValueAtTime(ate, t + dura)
  ganho.gain.setValueAtTime(0.0001, t)
  ganho.gain.exponentialRampToValueAtTime(volume, t + 0.008)
  ganho.gain.exponentialRampToValueAtTime(0.0001, t + dura)
  let saida: AudioNode = osc
  if (abafa) {
    const filtro = c.createBiquadFilter()
    filtro.type = 'lowpass'
    filtro.frequency.value = abafa
    saida = osc.connect(filtro)
  }
  saida.connect(ganho).connect(mestre)
  osc.start(t)
  osc.stop(t + dura + 0.05)
}

function sopro(quando: number, dura: number, volume: number, de: number, ate: number, tipo: BiquadFilterType = 'bandpass') {
  const c = ctx!
  const t = c.currentTime + quando
  const fonte = c.createBufferSource()
  fonte.buffer = chiado
  fonte.loop = true
  const filtro = c.createBiquadFilter()
  filtro.type = tipo
  filtro.Q.value = 0.9
  filtro.frequency.setValueAtTime(de, t)
  filtro.frequency.exponentialRampToValueAtTime(ate, t + dura)
  const ganho = c.createGain()
  ganho.gain.setValueAtTime(0.0001, t)
  ganho.gain.exponentialRampToValueAtTime(volume, t + dura * 0.25)
  ganho.gain.exponentialRampToValueAtTime(0.0001, t + dura)
  fonte.connect(filtro).connect(ganho).connect(mestre)
  fonte.start(t, Math.random())
  fonte.stop(t + dura + 0.05)
}

/** Cria uma função de som que não faz nada se os sons estiverem desligados. */
const som =
  <A extends unknown[]>(tocar: (...args: A) => void) =>
  (...args: A) => {
    if (preparar()) tocar(...args)
  }

/** Tique do sorteio, quando um nome passa pela mira */
export const tique = som((agudo: number) => nota(1250 + agudo * 500, { dura: 0.035, volume: 0.1, tipo: 'square' }))

/** Ponto marcado: vai ficando mais agudo conforme o placar sobe */
export const ponto = som((lado: 'sol' | 'mar', valor: number) => {
  const base = (lado === 'sol' ? 523 : 440) * 2 ** (Math.min(valor, 20) / 26)
  nota(base, { dura: 0.12, volume: 0.32, tipo: 'triangle' })
  nota(base * 1.5, { quando: 0.07, dura: 0.22, volume: 0.32, tipo: 'triangle' })
  nota(120, { dura: 0.12, volume: 0.4, ate: 60 })
})

export const voltou = som(() => {
  nota(520, { dura: 0.12, volume: 0.22, tipo: 'triangle' })
  nota(350, { quando: 0.08, dura: 0.18, volume: 0.22, tipo: 'triangle' })
})

export const toque = som(() => nota(660, { dura: 0.05, volume: 0.1, tipo: 'triangle' }))

/** Apito do juiz. Cada número é a duração de um sopro. */
export const apito = som((...sopros: number[]) => {
  let quando = 0
  for (const dura of sopros) {
    // A bolinha dentro do apito faz o som tremer.
    const c = ctx!
    const t = c.currentTime + quando
    const tremor = c.createOscillator()
    const forca = c.createGain()
    const ganho = c.createGain()
    tremor.frequency.value = 38
    forca.gain.value = 0.07
    ganho.gain.setValueAtTime(0.0001, t)
    ganho.gain.linearRampToValueAtTime(0.11, t + 0.02)
    ganho.gain.setValueAtTime(0.11, t + dura - 0.03)
    ganho.gain.linearRampToValueAtTime(0.0001, t + dura)
    tremor.connect(forca).connect(ganho.gain)
    for (const f of [2310, 2465]) {
      const osc = c.createOscillator()
      osc.type = 'triangle'
      osc.frequency.value = f
      osc.connect(ganho)
      osc.start(t)
      osc.stop(t + dura)
    }
    ganho.connect(mestre)
    tremor.start(t)
    tremor.stop(t + dura)
    quando += dura + 0.09
  }
})

/** O sorteio começando a girar */
export const girar = som(() => {
  sopro(0, 1.4, 0.16, 300, 2600)
  nota(90, { dura: 1.3, volume: 0.2, tipo: 'sawtooth', ate: 260, abafa: 500 })
})

/** Nome revelado: pancada grave e um brilho */
export const impacto = som((lado: 'sol' | 'mar' | 'fora') => {
  nota(150, { dura: 0.6, volume: 0.8, ate: 38 })
  sopro(0, 0.45, 0.35, 3500, 180, 'lowpass')
  const raiz = lado === 'sol' ? 523 : lado === 'mar' ? 440 : 392
  ;[1, 1.25, 1.5, 2].forEach((m, i) => nota(raiz * m, { quando: 0.05 + i * 0.05, dura: 0.7, volume: 0.14, tipo: 'triangle' }))
})

/** Rufar de tambor, cada vez mais forte */
export const tambor = som((segundos: number) => {
  for (let t = 0; t < segundos; t += 0.045) {
    const forca = 0.05 + (t / segundos) * 0.2
    sopro(t, 0.05, forca, 420, 260)
    nota(150 + Math.random() * 14, { quando: t, dura: 0.05, volume: forca * 0.9, ate: 100 })
  }
})

/** Galera comemorando */
export const torcida = som((segundos: number) => {
  sopro(0, segundos, 0.2, 700, 1100)
  sopro(0.1, segundos * 0.9, 0.12, 1500, 900)
  for (let i = 0; i < segundos * 16; i++) sopro(Math.random() * segundos * 0.85, 0.04, 0.12, 1700, 1300) // palmas
})

/** Dupla venceu um jogo */
export const vitoria = som(() => {
  ;[523, 659, 784, 1047].forEach((f, i) => nota(f, { quando: i * 0.09, dura: 0.28 + (i === 3 ? 0.5 : 0), volume: 0.26, tipo: 'triangle' }))
  sopro(0.2, 1.8, 0.14, 700, 1100)
})

export const vaiA3 = som(() => {
  ;[0, 0.16, 0.32].forEach((q) => nota(196, { quando: q, dura: 0.14, volume: 0.4, tipo: 'sawtooth', abafa: 1200 }))
  nota(392, { quando: 0.48, dura: 0.7, volume: 0.42, tipo: 'sawtooth', abafa: 1600 })
  nota(110, { quando: 0.48, dura: 0.7, volume: 0.6, ate: 50 })
})

/** Fanfarra dos campeões */
export const fanfarra = som(() => {
  const melodia: [number, number, number][] = [
    [392, 0, 0.14], [392, 0.16, 0.14], [392, 0.32, 0.14], [523, 0.48, 0.5], [466, 0.98, 0.18], [523, 1.18, 0.18], [659, 1.38, 1.3],
  ]
  for (const [f, quando, dura] of melodia)
    for (const [m, v] of [[1, 0.16], [1.26, 0.09], [0.5, 0.14]] as const)
      nota(f * m, { quando, dura: dura + 0.1, volume: v, tipo: 'sawtooth', abafa: 1900 })
  nota(65, { quando: 1.38, dura: 1.2, volume: 0.7, ate: 40 })
  sopro(1.38, 1.2, 0.25, 6000, 3000, 'highpass')
})

/** Coroa caindo na cabeça */
export const coroa = som(() => {
  nota(1568, { dura: 0.5, volume: 0.16, tipo: 'triangle' })
  nota(2093, { quando: 0.06, dura: 0.7, volume: 0.14 })
  nota(2637, { quando: 0.12, dura: 0.8, volume: 0.1 })
})
