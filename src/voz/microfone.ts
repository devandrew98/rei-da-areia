// Abre o microfone e entrega o som puro, em pedacinhos. O som não sai do aparelho.
import { microfoneAberto } from '../efeitos/audio.ts'
import captador from './captador.js?url&no-inline'

export interface Microfone {
  taxa: number
  fechar: () => void
}

/** Dá para gravar neste navegador? O de dentro do Instagram e do WhatsApp costuma não deixar. */
export const daParaGravar = () => !!navigator.mediaDevices?.getUserMedia && typeof AudioWorkletNode !== 'undefined'

/** Pede o microfone. "aoCair" avisa quando o celular toma o microfone de volta (ligação, outro app). */
export async function abrirMicrofone(aoOuvir: (som: Float32Array) => void, aoCair: () => void): Promise<Microfone> {
  microfoneAberto(true)
  let ctx: AudioContext | null = null
  let fluxo: MediaStream | null = null
  const fechar = () => {
    fluxo?.getTracks().forEach((t) => {
      t.onended = null
      t.stop()
    })
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => {})
    microfoneAberto(false)
  }
  try {
    // Sem cancelamento de eco: ele deixa a voz com som de ligação telefônica.
    fluxo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: false } })
    // Criado depois da permissão, já sai na taxa certa do microfone; com ele aberto, o navegador libera sem toque.
    ctx = new AudioContext()
    await ctx.audioWorklet.addModule(captador)
    const no = new AudioWorkletNode(ctx, 'captador')
    no.port.onmessage = (e: MessageEvent<Float32Array>) => aoOuvir(e.data)
    // Precisa chegar na saída para o navegador processar, mas mudo, senão daria microfonia.
    const mudo = ctx.createGain()
    mudo.gain.value = 0
    ctx.createMediaStreamSource(fluxo).connect(no).connect(mudo).connect(ctx.destination)
    // Se o navegador não acordar o áudio, é melhor avisar do que deixar a pessoa esperando para sempre.
    if (ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise((_, falhou) => setTimeout(() => falhou(new Error('o áudio não acordou')), 4000))])
    fluxo.getAudioTracks()[0].onended = aoCair
    ctx.onstatechange = () => {
      if (ctx?.state !== 'running' && ctx?.state !== 'closed') aoCair()
    }
    return { taxa: ctx.sampleRate, fechar }
  } catch (e) {
    fechar()
    throw e
  }
}
