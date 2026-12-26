// Percebe sozinho quando a pessoa começou e terminou de falar, para gravar uma frase atrás da outra sem tocar na tela.

/** Tamanho dos pedacinhos em que o volume é medido, em segundos. */
const PASSO = 0.02
/** Quanto guardar de antes da fala, para não cortar a primeira letra. */
const ANTES = 0.35
/** Frase nenhuma passa disto (em segundos). */
const MAXIMO = 9

export type Estado = 'esperando' | 'falando' | 'pronto'

/** Quantos segundos calado querem dizer que a frase acabou. Frase com pausa no meio ("Atenção! Sorteando…") pede mais calma. */
export const silencioDoFim = (texto: string) => (/[!….]\s*\S/.test(texto.replace(/^…/, '')) ? 1.6 : 0.9)

export class Ouvinte {
  estado: Estado = 'esperando'
  /** Volume agora, de 0 a 1, para o desenho na tela */
  nivel = 0
  /** Barulho do lugar (0 = ainda não sabe). Passa de uma frase para a outra, para já começar sabendo. */
  piso: number
  private taxa: number
  private silencio: number
  private blocos: Float32Array[] = []
  private guardadas = 0
  private sobra = new Float32Array(0)
  private vizinhos: number[] = []
  private recentes: boolean[] = []
  private falou = 0
  private quieto = 0
  private desde = 0

  /** "silencio": veja silencioDoFim, aqui em cima. */
  constructor(taxa: number, silencio = 0.9, piso = 0) {
    this.taxa = taxa
    this.silencio = silencio
    this.piso = piso
  }

  /** Recebe o som do microfone, em pedaços de qualquer tamanho. */
  ouvir(pedaco: Float32Array) {
    if (this.estado === 'pronto') return
    const n = Math.round(this.taxa * PASSO)
    const tudo = new Float32Array(this.sobra.length + pedaco.length)
    tudo.set(this.sobra)
    tudo.set(pedaco, this.sobra.length)
    let i = 0
    for (; i + n <= tudo.length && (this.estado as Estado) !== 'pronto'; i += n) this.passo(tudo.slice(i, i + n))
    this.sobra = tudo.slice(i)
  }

  /**
   * Fim forçado: a pessoa tocou em "Pronto" ou passou do tempo. Vale o que foi falado até aqui.
   * Se ele não achou silêncio, é porque o lugar ficou mais barulhento: a próxima frase aprende o barulho de novo.
   */
  terminar() {
    this.estado = 'pronto'
    this.piso = 0
  }

  /** O som da frase, com uma folga antes do começo. */
  fala(): Float32Array {
    const som = new Float32Array(this.blocos.reduce((s, b) => s + b.length, 0))
    let i = 0
    for (const b of this.blocos) {
      som.set(b, i)
      i += b.length
    }
    return som
  }

  private passo(bloco: Float32Array) {
    const volume = Math.sqrt(bloco.reduce((s, x) => s + x * x, 0) / bloco.length)
    this.nivel = Math.max(this.nivel * 0.82, Math.min(1, Math.sqrt(volume * 14)))
    this.blocos.push(bloco)
    this.guardadas += bloco.length

    if (this.estado === 'esperando') {
      // Enquanto espera, aprende o barulho do lugar e joga fora o som velho.
      this.vizinhos.push(volume)
      if (this.vizinhos.length > 75) this.vizinhos.shift()
      if (this.vizinhos.length >= 10) this.piso = Math.max(1e-5, [...this.vizinhos].sort((a, b) => a - b)[Math.floor(this.vizinhos.length * 0.25)])
      while (this.guardadas > this.taxa * (ANTES + 0.12)) this.guardadas -= this.blocos.shift()!.length
      if (!this.piso) return
    }
    const limiar = Math.max(this.piso * 3, 0.0035)
    if (this.estado === 'esperando') {
      this.recentes = [...this.recentes, volume > limiar].slice(-6)
      if (this.recentes.filter(Boolean).length < 4) return
      this.estado = 'falando'
      this.falou = 4
      this.quieto = this.desde = 0
      return
    }

    this.desde += PASSO
    if (volume > limiar * 0.6) {
      this.falou++
      this.quieto = 0
    } else this.quieto += PASSO
    if (this.desde >= MAXIMO) return this.terminar()
    if (this.quieto < this.silencio) return
    // Foi só um barulho curto (porta, dedo na tela)? Volta a esperar.
    if (this.falou * PASSO < 0.14) {
      this.estado = 'esperando'
      this.recentes = []
    } else this.estado = 'pronto'
  }
}
