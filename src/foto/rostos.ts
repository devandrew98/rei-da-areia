// Acha os rostos na foto para pôr a coroa na cabeça certa.
// Tudo acontece dentro do aparelho: a foto nunca é enviada para lugar nenhum.

/** Uma coroa presa na foto. Medidas em fração da foto, para valer em qualquer tamanho. */
export interface CoroaNaFoto {
  id: number
  /** Centro da base da coroa: 0 a 1 da largura e da altura da foto */
  u: number
  v: number
  /** Largura da coroa, em fração da largura da foto */
  tamanho: number
  /** Inclinação, em radianos */
  giro: number
}

export type LugarDaCoroa = Omit<CoroaNaFoto, 'id'>

type Ponto = { x: number; y: number }
type FaceApi = typeof import('@vladmandic/face-api')

let carregando: Promise<FaceApi> | null = null

/** Baixa o detector só na primeira foto (são uns 600 KB; quem não usa não paga). */
function carregarDetector(): Promise<FaceApi> {
  carregando ??= (async () => {
    // O pacote tem uma versão pronta para navegador; os tipos são os mesmos.
    // @ts-ignore: este arquivo não traz os tipos junto
    const api = (await import('@vladmandic/face-api/dist/face-api.esm.js')) as unknown as FaceApi
    const tf = api.tf as unknown as { setBackend(n: string): Promise<boolean>; ready(): Promise<void> }
    // A placa de vídeo é bem mais rápida; se o aparelho não deixar, vai no processador mesmo.
    if (!(await tf.setBackend('webgl').catch(() => false))) await tf.setBackend('cpu')
    await tf.ready()
    await Promise.all([api.nets.tinyFaceDetector.loadFromUri('modelos'), api.nets.faceLandmark68TinyNet.loadFromUri('modelos')])
    return api
  })()
  carregando.catch(() => (carregando = null)) // sem internet na hora? tenta de novo na próxima foto
  return carregando
}

/**
 * Deixa o detector pronto enquanto a pessoa ainda está escolhendo a foto.
 * A primeira detecção é a demorada (o aparelho "aquece"); as outras são instantâneas.
 */
export async function aquecerDetector() {
  try {
    const api = await carregarDetector()
    const vazio = document.createElement('canvas')
    vazio.width = vazio.height = 64
    vazio.getContext('2d')!.fillRect(0, 0, 64, 64)
    await api.detectAllFaces(vazio, new api.TinyFaceDetectorOptions({ inputSize: 512 })).withFaceLandmarks(true)
  } catch {
    /* sem internet na primeira vez: a pessoa ainda pode pôr a coroa com o dedo */
  }
}

const media = (p: Ponto[]): Ponto => ({ x: p.reduce((s, a) => s + a.x, 0) / p.length, y: p.reduce((s, a) => s + a.y, 0) / p.length })

/** Dos 68 pontos do rosto para a posição da coroa: acompanha o tamanho e a inclinação da cabeça. */
function coroaDoRosto(p: Ponto[], largura: number, altura: number): LugarDaCoroa {
  const olhoE = media(p.slice(36, 42))
  const olhoD = media(p.slice(42, 48))
  const olhos = media([olhoE, olhoD])
  const queixo = p[8]
  const giro = Math.atan2(olhoD.y - olhoE.y, olhoD.x - olhoE.x)
  const altoDoRosto = Math.hypot(queixo.x - olhos.x, queixo.y - olhos.y)
  const larguraDoRosto = Math.hypot(p[16].x - p[0].x, p[16].y - p[0].y)
  // Do meio dos olhos até o começo do cabelo, seguindo a inclinação da cabeça.
  const sobe = altoDoRosto * 0.72
  return {
    u: (olhos.x + Math.sin(giro) * sobe) / largura,
    v: (olhos.y - Math.cos(giro) * sobe) / altura,
    tamanho: (Math.max(larguraDoRosto, altoDoRosto * 1.05) * 1.38) / largura,
    giro,
  }
}

interface Achado {
  coroa: LugarDaCoroa
  /** Centro e largura do rosto, em pixels da foto */
  x: number
  y: number
  largura: number
  /** Certeza do detector, de 0 a 1 */
  nota: number
}

/** Um pedaço quadrado (ou a foto inteira), em pixels da foto. */
interface Janela { x: number; y: number; l: number; a: number }

/** Procura rostos em uma janela da foto e devolve as medidas na foto inteira. */
async function olhar(api: FaceApi, foto: HTMLCanvasElement, janela: Janela, entrada: number, minimo: number): Promise<Achado[]> {
  let alvo = foto
  let escala = 1
  if (janela.l !== foto.width || janela.a !== foto.height) {
    escala = janela.l / Math.min(janela.l, 1024)
    alvo = document.createElement('canvas')
    alvo.width = janela.l / escala
    alvo.height = janela.a / escala
    alvo.getContext('2d')!.drawImage(foto, janela.x, janela.y, janela.l, janela.a, 0, 0, alvo.width, alvo.height)
  }
  const rostos = await api.detectAllFaces(alvo, new api.TinyFaceDetectorOptions({ inputSize: entrada, scoreThreshold: minimo })).withFaceLandmarks(true)
  return rostos.map((r) => {
    const { box, score } = r.detection
    const pontos = r.landmarks.positions.map((p) => ({ x: janela.x + p.x * escala, y: janela.y + p.y * escala }))
    return {
      coroa: coroaDoRosto(pontos, foto.width, foto.height),
      x: janela.x + (box.x + box.width / 2) * escala,
      y: janela.y + (box.y + box.height / 2) * escala,
      largura: box.width * escala,
      nota: score,
    }
  })
}

/** Pedaços que cobrem a foto toda, com sobra entre um e outro para não cortar ninguém no meio. */
function pedacos(L: number, A: number): Janela[] {
  const lado = Math.round(Math.min(L, A) * 0.5)
  const lugares = (total: number) => {
    const n = Math.ceil((total - lado) / (lado * 0.62)) + 1
    return Array.from({ length: n }, (_, i) => Math.round(((total - lado) * i) / (n - 1)))
  }
  return lugares(A).flatMap((y) => lugares(L).map((x) => ({ x, y, l: lado, a: lado })))
}

/** O mesmo rosto visto duas vezes conta uma só: fica a detecção com mais certeza. */
function semRepetir(achados: Achado[]): Achado[] {
  const unicos: Achado[] = []
  for (const a of [...achados].sort((p, q) => q.nota - p.nota)) {
    if (!unicos.some((b) => Math.hypot(a.x - b.x, a.y - b.y) < Math.max(a.largura, b.largura) * 0.5)) unicos.push(a)
  }
  return unicos
}

/** Nota a partir da qual acreditamos que é mesmo um rosto. */
const CERTEZA = 0.5

/**
 * Procura até "quantos" rostos e devolve onde vai cada coroa, da esquerda para a direita.
 * Se tiver mais gente na foto, ficam os rostos maiores (quem está na frente).
 */
export async function acharCoroas(foto: HTMLCanvasElement, quantos: number): Promise<LugarDaCoroa[]> {
  const api = await carregarDetector()
  const inicio = performance.now()
  const inteira = { x: 0, y: 0, l: foto.width, a: foto.height }
  let achados = await olhar(api, foto, inteira, 512, CERTEZA)
  const falta = () => achados.filter((a) => a.nota >= CERTEZA).length < quantos

  // Faltou alguém? Olha a foto inteira com mais cuidado.
  if (falta()) achados = semRepetir([...achados, ...(await olhar(api, foto, inteira, 832, 0.35))])
  // Ainda falta? É gente longe da câmera (corpo inteiro na areia): olha em pedaços ampliados.
  // A última passada é mais fina e só acontece se o celular estiver dando conta.
  for (const entrada of [512, 832]) {
    if (!falta() || performance.now() - inicio > 5000) break
    for (const janela of pedacos(foto.width, foto.height)) achados.push(...(await olhar(api, foto, janela, entrada, CERTEZA)))
    achados = semRepetir(achados)
  }
  const peso = (a: Achado) => a.largura ** 2 * a.nota
  return achados
    .sort((a, b) => Number(b.nota >= CERTEZA) - Number(a.nota >= CERTEZA) || peso(b) - peso(a))
    .slice(0, quantos)
    .map((a) => a.coroa)
    .sort((a, b) => a.u - b.u)
}

/** Não achou ninguém (óculos, boné, de costas...): deixa as coroas à mão, no alto da foto. */
export function coroasNoMeio(quantos: number): LugarDaCoroa[] {
  const n = Math.min(quantos, 5)
  return Array.from({ length: n }, (_, i) => ({ u: (i + 1) / (n + 1), v: 0.34, tamanho: Math.min(0.26, 0.8 / n), giro: 0 }))
}
