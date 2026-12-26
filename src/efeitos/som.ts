// Todos os sons são criados na hora pelo próprio celular (Web Audio): não tem arquivo para baixar.
import { lerDados } from '../estado/dados.ts'
import { audioParado, motorDeSom, type Motor } from './audio.ts'

/** O motor de som, já acordado. Só vale dentro das funções criadas com "som", mais abaixo. */
let m: Motor
/** Por onde passam os sons da cena atual. Trocar de faixa cala de uma vez tudo o que ainda ia tocar. */
let faixa: GainNode | null = null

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
  const c = m.ctx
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
  saida.connect(ganho).connect(faixa!)
  osc.start(t)
  osc.stop(t + dura + 0.05)
}

function sopro(quando: number, dura: number, volume: number, de: number, ate: number, tipo: BiquadFilterType = 'bandpass') {
  const c = m.ctx
  const t = c.currentTime + quando
  const fonte = c.createBufferSource()
  fonte.buffer = m.chiado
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
  fonte.connect(filtro).connect(ganho).connect(faixa!)
  fonte.start(t, Math.random())
  fonte.stop(t + dura + 0.05)
}

/** Cria uma função de som que não faz nada se os sons estiverem desligados. */
const som =
  <A extends unknown[]>(tocar: (...args: A) => void) =>
  (...args: A) => {
    const pronto = lerDados().ajustes.sons ? motorDeSom() : null
    if (!pronto || audioParado()) return
    m = pronto
    if (faixa?.context !== m.ctx) {
      faixa = m.ctx.createGain()
      faixa.connect(m.efeitos)
    }
    tocar(...args)
  }

/** Cala os efeitos que estão tocando e os que já estavam marcados: a pessoa pulou a animação ou saiu da tela. */
export function cortarSons() {
  faixa?.gain.setTargetAtTime(0, faixa.context.currentTime, 0.03)
  faixa = null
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
    const c = m.ctx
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
    ganho.connect(m.efeitos)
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

/** Suspense do sorteio: coração batendo cada vez mais rápido, até o nome sair */
export const coracao = som((segundos: number) => {
  for (let t = 0.15; t < segundos - 0.2; ) {
    const quanto = t / segundos
    for (const [atraso, forca] of [[0, 1], [0.15, 0.6]]) nota(170, { quando: t + atraso, dura: 0.17, volume: (0.26 + quanto * 0.34) * forca, tipo: 'triangle', ate: 64 })
    t += 0.8 - quanto * 0.42
  }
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

/** Medalha batendo no peito */
export const medalha = som(() => {
  nota(1175, { dura: 0.35, volume: 0.16, tipo: 'triangle' })
  nota(1760, { quando: 0.05, dura: 0.5, volume: 0.1 })
  nota(2350, { quando: 0.16, dura: 0.3, volume: 0.05 })
})

/** Lanterna: o "uéééé" de quem ficou por último */
export const lanterna = som(() => {
  ;[311, 294, 277].forEach((f, i) => nota(f, { quando: i * 0.19, dura: 0.2, volume: 0.2, tipo: 'sawtooth', abafa: 900 }))
  nota(262, { quando: 0.57, dura: 0.7, volume: 0.24, tipo: 'sawtooth', abafa: 900, ate: 208 })
})

/** Coroa caindo na cabeça */
export const coroa = som(() => {
  nota(1568, { dura: 0.5, volume: 0.16, tipo: 'triangle' })
  nota(2093, { quando: 0.06, dura: 0.7, volume: 0.14 })
  nota(2637, { quando: 0.12, dura: 0.8, volume: 0.1 })
})
