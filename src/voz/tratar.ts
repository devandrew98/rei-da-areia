// Deixa a gravação com cara de locutor: tira o ronco do vento e os silêncios das pontas,
// abaixa o chiado entre as palavras e põe todas as frases no mesmo volume.

/** Amostras por segundo em que a voz fica guardada: som bom de fala, ocupando pouco espaço. */
export const TAXA = 24000

/** Tamanho dos pedacinhos em que o volume é medido, em segundos. */
const PASSO = 0.01
/** Quanto de respiro fica antes e depois da fala, em segundos. */
const FOLGA_ANTES = 0.05
const FOLGA_DEPOIS = 0.14
/** Volume final da fala (0 a 1) e o máximo que uma gravação baixinha pode ser aumentada. */
const VOLUME = 0.15
const AUMENTO_MAXIMO = 20

const emOrdem = (v: Float32Array, parte: number) => Float32Array.from(v).sort()[Math.min(v.length - 1, Math.floor(v.length * parte))]

/** Volume de cada pedacinho do som. */
export function volumes(som: Float32Array, taxa: number): Float32Array {
  const n = Math.max(1, Math.round(taxa * PASSO))
  const saida = new Float32Array(Math.floor(som.length / n))
  for (let i = 0; i < saida.length; i++) {
    let soma = 0
    for (let k = i * n; k < (i + 1) * n; k++) soma += som[k] * som[k]
    saida[i] = Math.sqrt(soma / n)
  }
  return saida
}

/** Tira o que está abaixo da voz: vento no microfone, batida na mesa, mão no celular. */
function semRonco(som: Float32Array, taxa: number): Float32Array {
  const w = (2 * Math.PI * 85) / taxa
  const alfa = Math.sin(w) / Math.SQRT2
  const cos = Math.cos(w)
  const a0 = 1 + alfa
  const b0 = (1 + cos) / 2 / a0
  const a1 = (-2 * cos) / a0
  const a2 = (1 - alfa) / a0
  const saida = new Float32Array(som.length)
  let x1 = 0
  let x2 = 0
  let y1 = 0
  let y2 = 0
  for (let i = 0; i < som.length; i++) {
    const y = b0 * (som[i] - 2 * x1 + x2) - a1 * y1 - a2 * y2
    x2 = x1
    x1 = som[i]
    y2 = y1
    y1 = y
    saida[i] = y
  }
  return saida
}

/** Onde a fala começa e termina, em pedacinhos. Estalo solto nas pontas (o dedo no botão) não conta. */
function acharFala(v: Float32Array, limiar: number): [number, number] | null {
  const trechos: { de: number; ate: number; forca: number }[] = []
  for (let i = 0; i < v.length; i++) {
    if (v[i] < limiar) continue
    const ultimo = trechos.at(-1)
    if (ultimo && i - ultimo.ate <= 0.12 / PASSO) {
      ultimo.ate = i
      ultimo.forca += v[i] ** 2
    } else trechos.push({ de: i, ate: i, forca: v[i] ** 2 })
  }
  const total = trechos.reduce((s, t) => s + t.forca, 0)
  const fala = trechos.filter((t) => t.ate - t.de >= 0.05 / PASSO && t.forca > total * 0.01)
  if (!fala.length) return null
  return [fala[0].de, fala.at(-1)!.ate]
}

/** Muda a taxa do som sem deixar chiado (cada ponto novo é uma média bem calculada dos vizinhos). */
export function reamostrar(som: Float32Array, de: number, para: number): Float32Array {
  if (de === para) return som
  const razao = de / para
  const corte = Math.min(1, para / de) * 0.95
  const alcance = Math.ceil(16 / corte)
  const saida = new Float32Array(Math.floor(som.length / razao))
  for (let i = 0; i < saida.length; i++) {
    const centro = i * razao
    const meio = Math.floor(centro)
    let soma = 0
    let pesos = 0
    for (let k = Math.max(0, meio - alcance); k <= Math.min(som.length - 1, meio + alcance); k++) {
      const x = (k - centro) * corte
      const janela = 0.5 + 0.5 * Math.cos((Math.PI * (k - centro)) / (alcance + 1))
      const peso = (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)) * janela
      soma += som[k] * peso
      pesos += peso
    }
    saida[i] = pesos ? soma / pesos : 0
  }
  return saida
}

/** Trata uma gravação do microfone. Devolve null se não dá para ouvir nenhuma fala. */
export function tratarVoz(bruta: Float32Array, taxa: number): Int16Array | null {
  const limpa = semRonco(bruta, taxa)
  const v = volumes(limpa, taxa)
  if (!v.length) return null
  const chiado = emOrdem(v, 0.1)
  const forte = emOrdem(v, 0.97)
  if (forte < 0.003 || forte < chiado * 2) return null
  const limiar = Math.min(Math.max(chiado * 2.2, forte * 0.06, 0.0012), forte * 0.35)
  const onde = acharFala(v, limiar)
  if (!onde || (onde[1] - onde[0]) * PASSO < 0.07) return null

  const n = Math.round(taxa * PASSO)
  const de = Math.max(0, onde[0] * n - Math.round(FOLGA_ANTES * taxa))
  const ate = Math.min(limpa.length, (onde[1] + 1) * n + Math.round(FOLGA_DEPOIS * taxa))
  const fala = limpa.slice(de, ate)

  // Volume parelho: mede só onde tem voz. Entre as palavras, o chiado vai baixando.
  const dentro = v.subarray(onde[0], onde[1] + 1).filter((x) => x >= limiar)
  const media = Math.sqrt(dentro.reduce((s, x) => s + x * x, 0) / dentro.length)
  const ganho = Math.min(VOLUME / media, AUMENTO_MAXIMO)
  let porta = 0.3
  for (let i = 0; i < fala.length; i++) {
    const agora = v[Math.min(v.length - 1, Math.floor((de + i) / n))]
    const alvo = Math.min(1, Math.max(0.25, agora / limiar))
    // Abre rápido, para não comer o começo da palavra, e fecha devagar.
    porta += (alvo - porta) / (taxa * (alvo > porta ? 0.004 : 0.06))
    const x = fala[i] * ganho * porta
    // Grito não estoura: passou de 0,8, vai amassando.
    fala[i] = Math.abs(x) > 0.8 ? Math.sign(x) * (0.8 + 0.18 * Math.tanh((Math.abs(x) - 0.8) / 0.18)) : x
  }

  const pronta = reamostrar(fala, taxa, TAXA)
  const entra = TAXA * 0.004
  const sai = TAXA * 0.05
  return Int16Array.from(pronta, (x, i) => {
    const borda = Math.min(1, i / entra, (pronta.length - 1 - i) / sai)
    return Math.round(Math.max(-1, Math.min(1, x * borda)) * 32767)
  })
}
