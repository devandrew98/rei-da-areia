// O locutor: usa a voz do próprio celular para narrar o sorteio e os momentos do jogo.
import { lerDados } from '../estado/dados.ts'

const fala = typeof speechSynthesis === 'undefined' ? null : speechSynthesis

/** Escolhe a melhor voz em português do Brasil que o aparelho tiver. */
function vozBrasileira(): SpeechSynthesisVoice | null {
  const vozes = fala?.getVoices() ?? []
  const brasil = vozes.filter((v) => /pt[-_]BR/i.test(v.lang))
  return brasil.find((v) => /natural|google|luciana|premium|enhanced/i.test(v.name)) ?? brasil[0] ?? vozes.find((v) => /^pt/i.test(v.lang)) ?? null
}
// Alguns navegadores só carregam as vozes depois de alguém pedir.
fala?.getVoices()

export const temNarrador = () => fala !== null

/** Fala o texto. A promessa termina quando a fala acaba (ou logo, se o locutor estiver desligado). */
export function narrar(texto: string, velocidade = 1.12): Promise<void> {
  if (!fala || !lerDados().ajustes.narrador) return Promise.resolve()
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
    fala.speak(frase)
  })
}

export const calar = () => fala?.cancel()
