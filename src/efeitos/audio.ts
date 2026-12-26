// O motor de som do app: um só, usado pelos efeitos, pela voz gravada e pelo microfone.
// Tudo o que o iPhone exige está resolvido aqui:
//  - ele só libera o som logo depois de um toque, e pode calar de novo (ligação, tela bloqueada, outro app);
//  - no modo silencioso ele cala os sons comuns de um site;
//  - a voz do próprio aparelho abaixa todos os outros sons enquanto fala (por isso o locutor usa voz gravada).
import { useEffect } from 'react'

export interface Motor {
  ctx: AudioContext
  /** Entrada dos efeitos. Abaixa sozinha enquanto o locutor fala. */
  efeitos: GainNode
  /** Entrada da voz do locutor */
  voz: AudioNode
  /** Entrada do eco de ginásio */
  eco: AudioNode
  /** Chiado, matéria-prima dos sons de vento, torcida e tambor */
  chiado: AudioBuffer
}

/** Volume normal dos efeitos, com o locutor falando por cima, e no grito do nome (a pancada tem que aparecer). */
export const VOLUME = { efeitos: 0.55, comVoz: 0.2, comGrito: 0.42 }

let motor: Motor | null = null
/** Desde quando o áudio está parado, e desde quando algum toque tenta acordá-lo (0 = está acordado) */
let paradoDesde = 0
let acordandoDesde = 0
let conferida = { quando: 0, relogio: -1 }

function montar(): Motor {
  const ctx = new AudioContext()
  ctx.onstatechange = () => {
    if (ctx.state === 'running') paradoDesde = acordandoDesde = 0
  }
  // O compressor segura o volume quando vários sons tocam juntos.
  const saida = ctx.createDynamicsCompressor()
  saida.connect(ctx.destination)

  const efeitos = ctx.createGain()
  efeitos.gain.value = VOLUME.efeitos
  efeitos.connect(saida)

  // Voz de locutor: um pouco mais de peito, mais brilho nas palavras, e volume sempre parelho.
  const peito = ctx.createBiquadFilter()
  peito.type = 'lowshelf'
  peito.frequency.value = 170
  peito.gain.value = 3
  const brilho = ctx.createBiquadFilter()
  brilho.type = 'peaking'
  brilho.frequency.value = 3000
  brilho.Q.value = 0.8
  brilho.gain.value = 4
  const parelho = ctx.createDynamicsCompressor()
  parelho.threshold.value = -20
  parelho.ratio.value = 4
  peito.connect(brilho).connect(parelho).connect(saida)

  const ginasio = ctx.createConvolver()
  ginasio.buffer = ecoDeGinasio(ctx)
  ginasio.connect(saida)

  const chiado = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const canal = chiado.getChannelData(0)
  for (let i = 0; i < canal.length; i++) canal[i] = Math.random() * 2 - 1
  return { ctx, efeitos, voz: peito, eco: ginasio, chiado }
}

/** O som de um estalo num ginásio vazio, que vai sumindo e ficando abafado. É o que dá o eco de arena à voz. */
function ecoDeGinasio(ctx: AudioContext): AudioBuffer {
  const dura = 1.5
  const buffer = ctx.createBuffer(2, ctx.sampleRate * dura, ctx.sampleRate)
  for (let lado = 0; lado < 2; lado++) {
    const canal = buffer.getChannelData(lado)
    let abafado = 0
    for (let i = Math.floor(ctx.sampleRate * 0.03); i < canal.length; i++) {
      const t = i / canal.length
      abafado += (Math.random() * 2 - 1 - abafado) * (0.55 - t * 0.45)
      canal[i] = abafado * (1 - t) ** 3.2
    }
  }
  return buffer
}

/** O motor pronto para tocar, ou null se o navegador não tem. Pede para acordar se estiver parado. */
export function motorDeSom(): Motor | null {
  if (typeof AudioContext === 'undefined') return null
  motor ??= montar()
  // "suspended" é antes do primeiro toque; "interrupted" é do iPhone, depois de ligação ou tela bloqueada.
  if (motor.ctx.state !== 'running') {
    paradoDesde ||= performance.now()
    void motor.ctx.resume().catch(() => {})
  }
  return motor
}

/** Parado há mais tempo que o normal de acordar? O que for pedido agora ficaria na fila e sairia tudo junto depois. */
export const audioParado = () => paradoDesde > 0 && performance.now() - paradoDesde > 400

/** O áudio travou? Às vezes o iPhone diz que está tocando, mas o relógio do som parou, ou ele não acorda mais. */
function travou({ ctx }: Motor): boolean {
  const agora = performance.now()
  if (ctx.state !== 'running') return acordandoDesde > 0 && agora - acordandoDesde > 1200
  if (agora - conferida.quando < 500) return false
  const parado = conferida.relogio === ctx.currentTime
  conferida = { quando: agora, relogio: ctx.currentTime }
  return parado
}

/**
 * Acorda o som a cada toque na tela. O iPhone só libera o áudio nessa hora: um som pedido segundos depois
 * (como os do sorteio) sairia mudo. Se o áudio travou, começa outro do zero.
 */
export function acordarNosToques(podeTocar: () => boolean) {
  const acordar = () => {
    if (!podeTocar()) return
    if (motor && travou(motor)) {
      void motor.ctx.close().catch(() => {})
      motor = null
      paradoDesde = acordandoDesde = 0
    }
    const m = motorDeSom()
    if (m && m.ctx.state !== 'running') {
      // Este toque acabou de pedir para acordar: o som que ele vai tocar ainda pode esperar um instante.
      paradoDesde = performance.now()
      acordandoDesde ||= paradoDesde
    }
  }
  for (const toque of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(toque, acordar, { capture: true, passive: true })
  document.addEventListener('visibilitychange', () => {
    if (motor && document.visibilityState === 'visible') motorDeSom()
  })
}

// ---------------------------------------------------------------------------
// Modo do áudio no iPhone
// ---------------------------------------------------------------------------
/** Quantas telas abertas pedem som de show, e se o microfone está aberto */
let telasDeShow = 0
let gravando = false

function acertarModo() {
  const modo = gravando
    ? 'play-and-record'
    : telasDeShow
      ? 'playback' // toca mesmo com o iPhone no silencioso
      : 'auto' // respeita o silencioso e não para a música de quem está ouvindo
  const sessao = (navigator as { audioSession?: { type: string } }).audioSession
  try {
    if (sessao && sessao.type !== modo) sessao.type = modo
  } catch {
    /* iPhone antigo: fica no modo de sempre */
  }
}

export function microfoneAberto(aberto: boolean) {
  gravando = aberto
  acertarModo()
}

/** Enquanto esta tela estiver aberta, o som sai até com o iPhone no silencioso. Para o sorteio, o final e a voz gravada. */
export function useSomDeShow(ligado = true) {
  useEffect(() => {
    if (!ligado) return
    telasDeShow++
    acertarModo()
    return () => {
      telasDeShow--
      acertarModo()
    }
  }, [ligado])
}
