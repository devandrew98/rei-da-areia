// O locutor. Fala com a voz que alguém gravou no app ou com a voz do próprio celular.
import { lerDados, usarDados, type Ajustes } from '../estado/dados.ts'
import type { Fala } from '../regras/falas.ts'
import { lerGravacoes, usarGravacoes, type Gravacoes } from '../voz/gravacoes.ts'
import { VOLUME } from './audio.ts'
import { ehApple } from './celular.ts'
import { duracaoDosPedacos, pararVoz, pedacosDe, tocarPedacos } from '../voz/tocar.ts'

const fala = typeof speechSynthesis === 'undefined' ? null : speechSynthesis
export const temVozDoCelular = () => fala !== null

export type Voz = 'gravada' | 'celular'

/**
 * Qual voz o locutor tem para usar, ou null se nenhuma. A gravada tem preferência.
 * No iPhone a voz do aparelho só entra se a pessoa escolher: enquanto ela fala, o iPhone abafa
 * todos os outros sons, e o sorteio fica sem roleta e sem impacto.
 */
export function vozDisponivel({ voz }: Ajustes, gravacoes: Gravacoes): Voz | null {
  if (voz !== 'celular' && gravacoes.size) return 'gravada'
  if (fala && (voz === 'celular' || !ehApple())) return 'celular'
  return gravacoes.size ? 'gravada' : null
}

/** A mesma pergunta, para usar dentro de um componente. */
export function useVozDisponivel(): Voz | null {
  const gravacoes = usarGravacoes()
  return vozDisponivel(usarDados().ajustes, gravacoes)
}

const vozLigada = () => {
  const { ajustes } = lerDados()
  return ajustes.narrador ? vozDisponivel(ajustes, lerGravacoes()) : null
}

/** Fala. A promessa termina quando a fala acaba (ou logo, se o locutor estiver desligado). */
export function narrar(oque: Fala): Promise<void> {
  const voz = vozLigada()
  if (voz === 'gravada') return tocarPedacos(pedacosDe(oque, lerGravacoes()), oque.grito ? VOLUME.comGrito : VOLUME.comVoz)
  if (voz === 'celular') return falarComOCelular(oque)
  return Promise.resolve()
}

/** Quantos segundos a fala vai durar. Só dá para saber da voz gravada; nos outros casos é 0. */
export const duracaoDaFala = (oque: Fala) => (vozLigada() === 'gravada' ? duracaoDosPedacos(pedacosDe(oque, lerGravacoes())) : 0)

export function calar() {
  pararVoz()
  fala?.cancel()
}

/** Escolhe a melhor voz em português do Brasil que o aparelho tiver. */
function vozBrasileira(): SpeechSynthesisVoice | null {
  const vozes = fala?.getVoices() ?? []
  const brasil = vozes.filter((v) => /pt[-_]BR/i.test(v.lang))
  return brasil.find((v) => /natural|google|luciana|premium|enhanced/i.test(v.name)) ?? brasil[0] ?? vozes.find((v) => /^pt/i.test(v.lang)) ?? null
}
// Alguns navegadores só carregam as vozes depois de alguém pedir.
fala?.getVoices()

function falarComOCelular({ texto, velocidade = 1.12 }: Fala): Promise<void> {
  return new Promise((pronto) => {
    const frase = new SpeechSynthesisUtterance(texto)
    const voz = vozBrasileira()
    if (voz) frase.voice = voz
    frase.lang = voz?.lang ?? 'pt-BR'
    frase.rate = velocidade
    frase.pitch = 1.05
    // Segurança: se o navegador "esquecer" de avisar que terminou, seguimos em frente.
    const limite = setTimeout(pronto, 1400 + texto.length * 85)
    frase.onend = frase.onerror = () => {
      clearTimeout(limite)
      pronto()
    }
    fala!.speak(frase)
  })
}
