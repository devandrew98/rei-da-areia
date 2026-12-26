// O detector de rostos: duas redes neurais pequenas. A primeira diz onde estão os rostos;
// a segunda marca 68 pontos em cada um (olhos, queixo...), que dão a posição e a inclinação da coroa.
// Os pesos, que são o que elas "aprenderam", vêm do projeto face-api.js e ficam em public/modelos.
//
// Aqui só se monta a rede. As contas pesadas estão em WebAssembly (veja detector/contas.ts).
// Nada disto usa a tela: roda separado, num worker, e também nos testes.
import { COMUM, RAPIDA } from './contas.gerado.ts'

/** Foto em pixels: vermelho, verde, azul e transparência, de 0 a 255. */
export interface Pixels {
  dados: Uint8Array | Uint8ClampedArray
  l: number
  a: number
}

export interface Ponto {
  x: number
  y: number
}

/** Um rosto achado, em pixels da foto. */
export interface Rosto {
  x: number
  y: number
  l: number
  a: number
  /** Certeza, de 0 a 1 */
  nota: number
}

/** Um arquivo de pesos e a tabela que diz o que é cada parte dele. */
export interface Pesos {
  tabela: { name: string; shape: number[]; quantization: { scale: number; min: number } }[]
  bytes: Uint8Array
}

/** As funções que vêm do WebAssembly. Os números são endereços de memória e tamanhos. */
interface Contas {
  memory: WebAssembly.Memory
  porCanal(l0: number, l1: number, l2: number, n: number, canais: number, salto: number, pesos: number, saida: number): void
  mistura(entrada: number, n: number, ce: number, cs: number, pesos: number, soma: number, vaza: number, saida: number): void
  maiores(l0: number, l1: number, n: number, canais: number, salto: number, saida: number): void
  vizinhos(l0: number, l1: number, l2: number, n: number, salto: number, saida: number): void
  somarLinha(pixels: number, n: number, peso: number, linha: number): void
  juntarPixels(linha: number, n: number, receita: number, cabem: number, tr: number, tg: number, tb: number, saida: number): void
}

/** Pesos de uma camada, já na memória do WebAssembly. */
interface Camada {
  /** Canais que entram e que saem */
  ce: number
  cs: number
  canal: number
  pontos: number
  soma: number
}

/** Uma imagem que é calculada linha por linha, conforme alguém pede. Assim a foto grande quase não gasta memória. */
interface Linhas {
  l: number
  a: number
  c: number
  /** Endereço da linha "y". Antes da primeira e depois da última vem uma linha de zeros. */
  linha(y: number): number
}

/** Imagem inteira na memória, com uma borda de zeros em volta. */
interface Inteira {
  p: number
  l: number
  a: number
  c: number
}

/** Tamanhos de rosto que a primeira rede já espera, em casas de 32 pixels. */
const MOLDES = [[1.603231, 2.094468], [6.041143, 7.080126], [2.882459, 3.518061], [4.266906, 5.178857], [9.041765, 10.66308]]
/** Cor média das fotos com que cada rede treinou. */
const MEDIA_ROSTOS = [117.001, 114.697, 97.404]
const MEDIA_MARCOS = [122.782, 117.001, 104.298]
/** A segunda rede olha o rosto sempre neste tamanho. */
const LADO_DO_ROSTO = 112

const sigmoide = (x: number) => 1 / (1 + Math.exp(-x))
const arredondar = (n: number, de: number) => Math.ceil(n / de) * de
const deTexto = (t: string) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0))

export class Rede {
  /** true = o aparelho faz 4 contas de uma vez */
  readonly rapida: boolean
  private readonly w: Contas
  private readonly camadas: Record<string, Camada> = {}
  private numeros: Float32Array
  /** Até onde a memória está ocupada; os pesos ficam no começo e nunca saem */
  private topo = 65536
  private readonly fimDosPesos: number

  private constructor(w: Contas, rapida: boolean, rostos: Pesos, marcos: Pesos) {
    this.w = w
    this.rapida = rapida
    this.numeros = new Float32Array(w.memory.buffer)
    this.guardarPesos('', rostos)
    this.guardarPesos('marcos/', marcos)
    this.fimDosPesos = this.topo
  }

  static async criar(rostos: Pesos, marcos: Pesos, comum = false): Promise<Rede> {
    const bytes = deTexto(RAPIDA)
    const rapida = !comum && WebAssembly.validate(bytes)
    const { instance } = await WebAssembly.instantiate(rapida ? bytes : deTexto(COMUM), {})
    return new Rede(instance.exports as unknown as Contas, rapida, rostos, marcos)
  }

  // -------------------------------------------------------------------------
  // Memória
  // -------------------------------------------------------------------------
  /** Separa espaço para "n" números e devolve o endereço. */
  private reservar(n: number): number {
    const p = this.topo
    this.topo = arredondar(p + n * 4, 16)
    const { memory } = this.w
    const falta = this.topo - memory.buffer.byteLength
    if (falta > 0) {
      memory.grow(Math.ceil(falta / 65536))
      this.numeros = new Float32Array(memory.buffer)
    }
    return p
  }

  private encher(p: number, n: number, valor: number) {
    this.numeros.fill(valor, p >> 2, (p >> 2) + n)
  }

  private guardar(valores: ArrayLike<number>): number {
    const p = this.reservar(valores.length)
    this.numeros.set(valores, p >> 2)
    return p
  }

  /** Lê o arquivo de pesos (cada um ocupa só 1 byte) e arruma na ordem em que as contas leem. */
  private guardarPesos(prefixo: string, { tabela, bytes }: Pesos) {
    let lido = 0
    const camada = (nome: string) => (this.camadas[prefixo + nome] ??= { ce: 0, cs: 0, canal: 0, pontos: 0, soma: 0 })
    for (const { name, shape, quantization: q } of tabela) {
      const total = shape.reduce((t, n) => t * n, 1)
      const valores = Float32Array.from(bytes.subarray(lido, lido + total), (b) => q.min + q.scale * b)
      lido += total
      const parte = name.slice(name.lastIndexOf('/') + 1)
      const c = camada(name.slice(0, name.lastIndexOf('/')))
      if (parte === 'depthwise_filter') c.canal = this.guardar(valores)
      else if (parte === 'bias') {
        // O número de canais de saída anda sempre de 8 em 8; o que sobra fica zerado.
        const soma = new Float32Array(arredondar(total, 8))
        soma.set(valores)
        c.soma = this.guardar(soma)
      } else {
        const cs = shape.at(-1)!
        const ce = total / cs
        const blocos = new Float32Array(ce * arredondar(cs, 8))
        for (let e = 0; e < ce; e++) for (let s = 0; s < cs; s++) blocos[(s >> 3) * ce * 8 + e * 8 + (s & 7)] = valores[e * cs + s]
        c.pontos = this.guardar(blocos)
        c.ce = ce
        c.cs = arredondar(cs, 8)
      }
    }
  }

  // -------------------------------------------------------------------------
  // Foto reduzida
  // -------------------------------------------------------------------------
  /**
   * Para cada ponto da imagem reduzida: quais pixels da foto entram e com que peso.
   * "fator" é quantos pixels da foto cabem em um ponto; "sobra" é a faixa preta antes da imagem.
   */
  private receita(n: number, tamanho: number, fator: number, sobra: number) {
    const alcance = Math.max(1, fator)
    const cabem = Math.ceil(alcance * 2) + 1
    const p = this.reservar(n * (cabem + 2))
    const inteiros = new Int32Array(this.w.memory.buffer, p, n * (cabem + 2)).fill(0)
    const pesos = new Float32Array(this.w.memory.buffer, p, n * (cabem + 2))
    for (let i = 0; i < n; i++) {
      const centro = (i + 0.5 - sobra) * fator
      if (centro <= 0 || centro >= tamanho) continue // faixa preta
      const de = Math.max(0, Math.ceil(centro - alcance - 0.5))
      const ate = Math.min(tamanho - 1, Math.floor(centro + alcance - 0.5))
      const aqui = i * (cabem + 2)
      let soma = 0
      for (let k = de; k <= ate; k++) soma += pesos[aqui + 2 + k - de] = Math.max(0, 1 - Math.abs(k + 0.5 - centro) / alcance)
      for (let k = de; k <= ate; k++) pesos[aqui + 2 + k - de] /= soma
      inteiros[aqui] = de
      inteiros[aqui + 1] = ate - de + 1
    }
    return { p, cabem, inteiros, pesos }
  }

  /** Um recorte da foto no tamanho que a rede vai ver, com as cores já na escala dela. */
  private reduzida(foto: number, larguraDaFoto: number, r: { x: number; y: number; l: number; a: number }, escala: number, L: number, A: number, sobraX: number, sobraY: number, media: number[]): Linhas {
    const [tr, tg, tb] = media
    const colunas = this.receita(L, r.l, 1 / escala, sobraX)
    const fileiras = this.receita(A, r.a, 1 / escala, sobraY)
    const deitadas = { inteiros: fileiras.inteiros.slice(), pesos: fileiras.pesos.slice(), passo: fileiras.cabem + 2 }
    const soma = this.reservar(r.l * 4)
    // Um ponto a mais no fim, zerado: a segunda rede espia um vizinho além da borda.
    const zeros = this.reservar((L + 1) * 4)
    const anel = [0, 1, 2].map(() => this.reservar((L + 1) * 4))
    for (const p of [zeros, ...anel]) this.encher(p, (L + 1) * 4, 0)
    const tem = [-1, -1, -1]
    return {
      l: L, a: A, c: 4,
      linha: (y) => {
        if (y < 0 || y >= A) return zeros
        const k = y % 3
        if (tem[k] !== y) {
          tem[k] = y
          this.encher(soma, r.l * 4, 0)
          const aqui = y * deitadas.passo
          for (let i = 0; i < deitadas.inteiros[aqui + 1]; i++) {
            const daFoto = r.y + deitadas.inteiros[aqui] + i
            this.w.somarLinha(foto + (daFoto * larguraDaFoto + r.x) * 4, r.l, deitadas.pesos[aqui + 2 + i], soma)
          }
          this.w.juntarPixels(soma, L, colunas.p, colunas.cabem, tr, tg, tb, anel[k])
        }
        return anel[k]
      },
    }
  }

  // -------------------------------------------------------------------------
  // Primeira rede: onde estão os rostos
  // -------------------------------------------------------------------------
  /**
   * Uma camada: prepara a linha, mistura os canais e fica com o maior de cada quadradinho 2x2.
   * salto 2 encolhe a imagem pela metade; salto 1 mantém o tamanho.
   */
  private camada(l: number, a: number, preparar: (y: number, destino: number) => void, nome: string, salto: 1 | 2): Linhas {
    const { ce, cs, pontos, soma } = this.camadas[nome]
    const L = Math.ceil(l / salto)
    const A = Math.ceil(a / salto)
    const meio = this.reservar(l * ce + 1)
    // Um ponto a mais, menor que tudo, para a última coluna não comparar com lixo.
    const contas = [0, 1].map(() => this.reservar((l + 1) * cs))
    for (const p of contas) this.encher(p + l * cs * 4, cs, -Infinity)
    const zeros = this.reservar((L + 2) * cs)
    const anel = [0, 1, 2].map(() => this.reservar((L + 2) * cs))
    for (const p of [zeros, ...anel]) this.encher(p, (L + 2) * cs, 0)
    const temConta = [-1, -1]
    const temLinha = [-1, -1, -1]
    const conta = (y: number) => {
      const k = y & 1
      if (temConta[k] !== y) {
        temConta[k] = y
        preparar(y, meio)
        this.w.mistura(meio, l, ce, cs, pontos, soma, 0.1, contas[k])
      }
      return contas[k]
    }
    return {
      l: L, a: A, c: cs,
      linha: (y) => {
        if (y < 0 || y >= A) return zeros + cs * 4
        const k = y % 3
        if (temLinha[k] !== y) {
          temLinha[k] = y
          const uma = conta(y * salto)
          const outra = y * salto + 1 < a ? conta(y * salto + 1) : uma
          this.w.maiores(uma, outra, L, cs, salto, anel[k] + cs * 4)
        }
        return anel[k] + cs * 4
      },
    }
  }

  /** Camada comum: cada canal olha os vizinhos 3x3 antes de misturar. */
  private seguinte(antes: Linhas, nome: string, salto: 1 | 2): Linhas {
    const { l, a, c } = antes
    const { canal } = this.camadas[nome]
    const borda = c * 4
    return this.camada(l, a, (y, destino) => this.w.porCanal(antes.linha(y - 1) - borda, antes.linha(y) - borda, antes.linha(y + 1) - borda, l, c, 1, canal, destino), nome, salto)
  }

  /** Põe a foto na memória. Chame antes de procurar; vale até a próxima foto. */
  private foto = { p: 0, l: 0, a: 0, fim: 0 }
  abrir({ dados, l, a }: Pixels) {
    this.topo = this.fimDosPesos
    const p = this.reservar(l * a)
    new Uint8Array(this.w.memory.buffer, p, l * a * 4).set(dados)
    this.foto = { p, l, a, fim: this.topo }
  }

  /**
   * Procura rostos na foto aberta. "maior" é o tamanho do lado maior que a rede vai ver:
   * quanto maior, mais longe ela enxerga e mais demora. "minimo" é a certeza mínima.
   */
  procurar(maior: number, minimo: number, quadrada = false): Rosto[] {
    const { p, l, a, fim } = this.foto
    this.topo = fim
    const escala = maior / Math.max(l, a)
    const L = quadrada ? maior : arredondar(Math.max(64, l * escala), 32)
    const A = quadrada ? maior : arredondar(Math.max(64, a * escala), 32)
    const entrada = this.reduzida(p, l, { x: 0, y: 0, l, a }, escala, L, A, 0, 0, MEDIA_ROSTOS)
    let x = this.camada(L - 2, A - 2, (y, destino) => this.w.vizinhos(entrada.linha(y), entrada.linha(y + 1), entrada.linha(y + 2), L - 2, 1, destino), 'conv0', 2)
    for (const nome of ['conv1', 'conv2', 'conv3', 'conv4']) x = this.seguinte(x, nome, 2)
    x = this.seguinte(x, 'conv5', 1)

    // Última camada: em cada casa de 32 pixels, cinco palpites de rosto (posição, tamanho e certeza).
    const { ce, cs, pontos, soma } = this.camadas.conv8
    const saida = this.reservar(x.l * cs)
    const palpites: Rosto[] = []
    for (let y = 0; y < x.a; y++) {
      this.w.mistura(x.linha(y), x.l, ce, cs, pontos, soma, 1, saida)
      const v = this.numeros.subarray(saida >> 2, (saida >> 2) + x.l * cs)
      for (let casa = 0; casa < x.l; casa++)
        MOLDES.forEach(([ml, ma], m) => {
          const k = casa * cs + m * 5
          const nota = sigmoide(v[k + 4])
          if (nota <= minimo) return
          const largura = (Math.exp(v[k + 2]) * ml * 32) / escala
          const altura = (Math.exp(v[k + 3]) * ma * 32) / escala
          palpites.push({ x: ((casa + sigmoide(v[k])) * 32) / escala - largura / 2, y: ((y + sigmoide(v[k + 1])) * 32) / escala - altura / 2, l: largura, a: altura, nota })
        })
    }
    return semSobrepor(palpites)
  }

  // -------------------------------------------------------------------------
  // Segunda rede: os 68 pontos de um rosto
  // -------------------------------------------------------------------------
  private inteira(l: number, a: number, c: number): Inteira {
    const p = this.reservar((l + 2) * (a + 2) * c)
    this.encher(p, (l + 2) * (a + 2) * c, 0)
    return { p, l, a, c }
  }

  /** Olha os vizinhos 3x3 e mistura os canais, na imagem inteira. */
  private separavel(x: Inteira, nome: string, salto: 1 | 2): Inteira {
    const { ce, cs, canal, pontos, soma } = this.camadas[nome]
    const s = this.inteira(x.l / salto, x.a / salto, cs)
    const linha = (x.l + 2) * ce * 4
    const meio = this.reservar(s.l * ce)
    for (let y = 0; y < s.a; y++) {
      // Sem encolher, começa no vizinho de cima e da esquerda; encolhendo, começa no próprio ponto.
      const de = x.p + (y * salto + (salto - 1)) * linha + (salto - 1) * ce * 4
      this.w.porCanal(de, de + linha, de + linha * 2, s.l, ce, salto, canal, meio)
      this.w.mistura(meio, s.l, ce, cs, pontos, soma, 1, s.p + ((y + 1) * (s.l + 2) + 1) * cs * 4)
    }
    return s
  }

  /** Soma imagens do mesmo tamanho e troca o que ficou negativo por zero. */
  private somar(...x: Inteira[]): Inteira {
    const { l, a, c } = x[0]
    const n = (l + 2) * (a + 2) * c
    const s = this.inteira(l, a, c)
    const v = this.numeros
    for (let i = 0; i < n; i++) {
      let t = 0
      for (const { p } of x) t += v[(p >> 2) + i]
      v[(s.p >> 2) + i] = t > 0 ? t : 0
    }
    return s
  }

  /** Bloco da segunda rede: três camadas, em que cada uma soma o que as outras acharam. */
  private bloco(primeira: Inteira, nome: string): Inteira {
    const segunda = this.separavel(primeira, `${nome}/conv1`, 1)
    const terceira = this.separavel(this.somar(primeira, segunda), `${nome}/conv2`, 1)
    return this.somar(primeira, segunda, terceira)
  }

  /** Marca os 68 pontos do rosto (olhos, queixo, contorno...), em pixels da foto aberta. */
  marcar(rosto: Rosto): Ponto[] {
    const foto = this.foto
    this.topo = foto.fim
    const x0 = Math.max(0, Math.floor(rosto.x))
    const y0 = Math.max(0, Math.floor(rosto.y))
    const l = Math.max(1, Math.min(foto.l, Math.floor(rosto.x) + Math.floor(rosto.l)) - x0)
    const a = Math.max(1, Math.min(foto.a, Math.floor(rosto.y) + Math.floor(rosto.a)) - y0)
    const N = LADO_DO_ROSTO
    const escala = N / Math.max(l, a)
    const sobraX = (N - l * escala) / 2
    const sobraY = (N - a * escala) / 2
    const entrada = this.reduzida(foto.p, foto.l, { x: x0, y: y0, l, a }, escala, N, N, sobraX, sobraY, MEDIA_MARCOS)

    const { ce, cs, pontos, soma } = this.camadas['marcos/dense0/conv0']
    let x = this.inteira(N / 2, N / 2, cs)
    const meio = this.reservar((N / 2) * ce + 1)
    for (let y = 0; y < N / 2; y++) {
      this.w.vizinhos(entrada.linha(y * 2), entrada.linha(y * 2 + 1), entrada.linha(y * 2 + 2), N / 2, 2, meio)
      this.w.mistura(meio, N / 2, ce, cs, pontos, soma, 0, x.p + ((y + 1) * (N / 2 + 2) + 1) * cs * 4)
    }
    x = this.bloco(x, 'marcos/dense0')
    for (const nome of ['marcos/dense1', 'marcos/dense2']) x = this.bloco(this.somar(this.separavel(x, `${nome}/conv0`, 2)), nome)

    // Média de cada canal e uma última mistura, que já dá os 136 números (x e y de cada ponto).
    const media = new Float32Array(x.c)
    for (let i = 0; i < (x.l + 2) * (x.a + 2) * x.c; i++) media[i % x.c] += this.numeros[(x.p >> 2) + i] / (x.l * x.a)
    const fim = this.camadas['marcos/fc']
    const saida = this.reservar(fim.cs)
    this.w.mistura(this.guardar(media), 1, fim.ce, fim.cs, fim.pontos, fim.soma, 1, saida)
    const v = this.numeros.slice(saida >> 2, (saida >> 2) + 136)
    return Array.from({ length: 68 }, (_, i) => ({ x: x0 + (v[i * 2] * N - sobraX) / escala, y: y0 + (v[i * 2 + 1] * N - sobraY) / escala }))
  }
}

/** Vários palpites para o mesmo rosto: fica só o de maior certeza. */
function semSobrepor(palpites: Rosto[]): Rosto[] {
  const ficam: Rosto[] = []
  for (const p of palpites.sort((a, b) => b.nota - a.nota)) {
    const repetido = ficam.some((f) => {
      const l = Math.max(0, Math.min(p.x + p.l, f.x + f.l) - Math.max(p.x, f.x))
      const a = Math.max(0, Math.min(p.y + p.a, f.y + f.a) - Math.max(p.y, f.y))
      return (l * a) / (p.l * p.a + f.l * f.a - l * a) > 0.4
    })
    if (!repetido) ficam.push(p)
  }
  return ficam
}
