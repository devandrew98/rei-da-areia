// Toca os pedaços gravados um atrás do outro, com eco de ginásio, abaixando os efeitos enquanto o locutor fala.
import { VOLUME, audioParado, motorDeSom, type Motor } from '../efeitos/audio.ts'
import { montar, type Fala } from '../regras/falas.ts'
import type { Gravacoes } from './gravacoes.ts'
import { TAXA } from './tratar.ts'

/** Respiro entre pedaços do mesmo grupo ("contra…" + nome) e entre grupos, em segundos. */
const COLADO = 0.03
const RESPIRO = 0.12

interface Pedaco {
  som: Int16Array
  pausa: number
  /** Quanto vai para o eco: nome gritado ecoa mais */
  eco: number
}

export function pedacosDe(fala: Fala, gravacoes: Gravacoes): Pedaco[] {
  return montar(fala, (chave) => gravacoes.has(chave)).flatMap((grupo) =>
    grupo.map((chave, i) => ({ som: gravacoes.get(chave)!, pausa: i < grupo.length - 1 ? COLADO : RESPIRO, eco: fala.grito ? 0.5 : 0.14 })),
  )
}

export const duracaoDosPedacos = (pedacos: Pedaco[]) => pedacos.reduce((s, p) => s + p.som.length / TAXA + p.pausa, 0)

let atual: { parar: () => void } | null = null

/** Toca tudo em sequência, com os efeitos no volume pedido. A promessa termina junto com a fala, mesmo se o som falhar. */
export function tocarPedacos(pedacos: Pedaco[], efeitos = VOLUME.comVoz): Promise<void> {
  atual?.parar()
  const m = motorDeSom()
  if (!m || !pedacos.length || audioParado()) return Promise.resolve()
  const { ctx } = m
  const comeco = ctx.currentTime + 0.03
  let t = comeco
  const fontes = pedacos.map((p) => {
    const fonte = tocarUm(m, p, t)
    t += p.som.length / TAXA + p.pausa
    return fonte
  })
  const { gain } = m.efeitos
  gain.cancelScheduledValues(ctx.currentTime)
  gain.setTargetAtTime(efeitos, ctx.currentTime, 0.04)
  gain.setTargetAtTime(VOLUME.efeitos, t, 0.12)

  return new Promise((acabou) => {
    const minha = {
      parar() {
        clearTimeout(relogio)
        fontes.forEach((f) => f.stop())
        gain.cancelScheduledValues(ctx.currentTime)
        gain.setTargetAtTime(VOLUME.efeitos, ctx.currentTime, 0.08)
        if (atual === minha) atual = null
        acabou()
      },
    }
    // Pelo relógio, e não pelo aviso do som: assim o sorteio segue mesmo se o áudio travar no meio.
    const relogio = setTimeout(() => {
      if (atual === minha) atual = null
      acabou()
    }, (t - ctx.currentTime) * 1000)
    atual = minha
  })
}

function tocarUm(m: Motor, { som, eco }: Pedaco, quando: number) {
  const buffer = m.ctx.createBuffer(1, som.length, TAXA)
  const canal = buffer.getChannelData(0)
  for (let i = 0; i < som.length; i++) canal[i] = som[i] / 32768
  const fonte = m.ctx.createBufferSource()
  fonte.buffer = buffer
  fonte.connect(m.voz)
  const paraOEco = m.ctx.createGain()
  paraOEco.gain.value = eco
  fonte.connect(paraOEco).connect(m.eco)
  fonte.start(quando)
  return fonte
}

export const pararVoz = () => atual?.parar()
