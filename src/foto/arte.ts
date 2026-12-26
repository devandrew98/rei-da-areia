// Desenha a foto dos campeões pronta para postar: foto, coroas, moldura e textos, tudo num canvas.
// O mesmo desenho serve para a prévia na tela, para as miniaturas e para o arquivo final.
import { bolaSvg, svgParaUrl, trofeuSvg } from '../desenhos/ouro.ts'
import { DESENHO_DO_PREMIO, MEDIDAS } from '../desenhos/premios.ts'
import { COR, NOME_DO_APP } from '../marca.ts'
import { PREMIOS, reguaDoPremio, type Premio, type PremioNaFoto } from './premios.ts'
import type { LugarDaCoroa } from './procurar.ts'

export type Formato = 'story' | 'feed'
export type Moldura = 'praia' | 'figurinha' | 'arena'

/** Largura fixa de 1080, a do Instagram. */
export const L = 1080
export const ALTURA: Record<Formato, number> = { story: 1920, feed: 1350 }

export interface Enquadre {
  /** 1 = a foto cobre o quadro; menor que 1 mostra mais da foto, com o fundo desfocado em volta */
  zoom: number
  /** Deslocamento, em fração do quadro */
  x: number
  y: number
  /** Vão permitido no alto (fração do quadro), para a coroa caber quando a cabeça está na beira da foto */
  sobra: number
}

export const ENQUADRE_PADRAO: Enquadre = { zoom: 1, x: 0, y: 0, sobra: 0 }

/**
 * A mesma foto em alguns tamanhos, do maior para o menor. O maior serve para o arquivo final;
 * na tela do celular vai o menor que ainda fica nítido, para arrastar sem engasgar.
 */
export interface Foto {
  width: number
  height: number
  tamanhos: HTMLCanvasElement[]
}

export interface Arte {
  formato: Formato
  moldura: Moldura
  foto: Foto
  enquadre: Enquadre
  /** Coroas, medalhas e lanternas */
  premios: PremioNaFoto[]
  titulo: string
  nomes: string
  /** No desenho sem foto o campeão já segura um troféu; o da moldura sai para não repetir */
  comTrofeu: boolean
  /** Números para a figurinha: vitórias, seguidas e jogos (vazio se a foto não veio de uma noite marcada) */
  numeros: { rotulo: string; valor: string }[]
  /** "4 vitórias", ou vazio */
  feito: string
  /** "Futevôlei de quinta, 25/12/2026" */
  evento: string
  ano: string
}

type C = CanvasRenderingContext2D

// ---------------------------------------------------------------------------
// Imagens e letras (carregadas uma vez)
// ---------------------------------------------------------------------------
const imagem = (url: string) => {
  const img = new Image()
  img.src = url
  return img
}
const IMAGEM_DO_PREMIO = Object.fromEntries(PREMIOS.map((p) => [p, imagem(svgParaUrl(DESENHO_DO_PREMIO[p]))])) as Record<Premio, HTMLImageElement>
const TROFEU = imagem(svgParaUrl(trofeuSvg))
const BOLA = imagem(svgParaUrl(bolaSvg))

/** Espera desenhos e letras ficarem prontos; sem isso a primeira foto sairia com a letra errada. */
export async function prepararArte() {
  await Promise.all([
    ...[...Object.values(IMAGEM_DO_PREMIO), TROFEU, BOLA].map((i) => i.decode().catch(() => {})),
    document.fonts.load('900 100px Unbounded', 'Rei ção'),
    document.fonts.load('700 40px Figtree', 'Rei ção'),
  ])
}

/** Folga em volta do prêmio pronto, para a sombra caber (fração da largura). */
const FOLGA = 0.15

/** Prêmio já com a sombra, desenhado uma vez por tamanho. O desenho original é bonito, mas lento para refazer a cada quadro. */
const premiosProntos = new Map<string, HTMLCanvasElement>()
function premioPronto(tipo: Premio, largura: number) {
  const lado = [64, 128, 256, 512].find((d) => d >= largura) ?? 1024
  const chave = `${tipo}-${lado}`
  let t = premiosProntos.get(chave)
  if (!t) {
    const altura = (lado * MEDIDAS[tipo].altura) / MEDIDAS[tipo].largura
    t = document.createElement('canvas')
    t.width = lado * (1 + FOLGA * 2)
    t.height = altura + lado * FOLGA * 2
    const c = t.getContext('2d')!
    // a lanterna brilha; os outros fazem sombra
    c.shadowColor = tipo === 'lanterna' ? 'rgb(255 170 40 / .75)' : 'rgb(20 8 0 / .5)'
    c.shadowBlur = lado * (tipo === 'lanterna' ? 0.13 : 0.07)
    c.shadowOffsetY = tipo === 'lanterna' ? 0 : lado * 0.035
    c.drawImage(IMAGEM_DO_PREMIO[tipo], lado * FOLGA, lado * FOLGA, lado, altura)
    premiosProntos.set(chave, t)
  }
  return t
}

/** Escala do desenho que está sendo feito agora (1 = arquivo final). */
let escalaAtual = 1

/** Sombra embaixo do que for desenhado em seguida. O canvas não acompanha a escala sozinho, por isso a conta. */
function sombra(c: C, cor: string, desfoque: number, descida = 0) {
  c.shadowColor = cor
  c.shadowBlur = desfoque * escalaAtual
  c.shadowOffsetY = descida * escalaAtual
}

const FORTE = "Unbounded, 'Arial Black', sans-serif"
const TEXTO = 'Figtree, system-ui, sans-serif'

function letra(c: C, tamanho: number, familia = FORTE, peso = 900) {
  c.font = `${peso} ${tamanho}px ${familia}`
  // Letras grandes ficam melhores mais juntinhas (navegador antigo ignora).
  if ('letterSpacing' in c) c.letterSpacing = `${familia === FORTE ? -tamanho * 0.045 : 0}px`
}

/** Maior tamanho de letra (até o máximo) em que o texto cabe na largura. */
function caber(c: C, texto: string, largura: number, maximo: number, familia = FORTE, peso = 900): number {
  letra(c, 100, familia, peso)
  const tamanho = Math.min(maximo, (largura / Math.max(1, c.measureText(texto).width)) * 100)
  letra(c, tamanho, familia, peso)
  return tamanho
}

/** Quebra em linhas e acha o maior tamanho que cabe. Se numa linha só a letra quase não diminui, fica numa linha. */
function quebrar(c: C, texto: string, largura: number, linhasMax: number, maximo: number, minimo: number) {
  const numaSo = caber(c, texto, largura, maximo)
  if (numaSo >= maximo * 0.74) return { linhas: [texto], tamanho: numaSo }
  const palavras = texto.split(' ')
  for (let tamanho = maximo; ; tamanho -= 2) {
    letra(c, tamanho)
    const linhas: string[] = []
    let atual = ''
    for (const p of palavras) {
      const junto = atual ? `${atual} ${p}` : p
      if (atual && c.measureText(junto).width > largura) {
        linhas.push(atual)
        atual = p
      } else atual = junto
    }
    linhas.push(atual)
    const cabe = linhas.length <= linhasMax && linhas.every((l) => c.measureText(l).width <= largura)
    if (cabe || tamanho <= minimo) return { linhas: linhas.slice(0, linhasMax), tamanho }
  }
}

/** "Reis da Arena" vira ["Reis da", "Arena"]: a última palavra é a gigante. */
function partirTitulo(titulo: string): [string, string] {
  const palavras = titulo.trim().split(/\s+/)
  return [palavras.slice(0, -1).join(' '), palavras.at(-1) ?? '']
}

// ---------------------------------------------------------------------------
// Formas
// ---------------------------------------------------------------------------
function caixa(c: C, x: number, y: number, l: number, a: number, r: number | [number, number, number, number]) {
  const [a1, a2, a3, a4] = typeof r === 'number' ? [r, r, r, r] : r
  c.beginPath()
  c.moveTo(x + a1, y)
  c.arcTo(x + l, y, x + l, y + a, a2)
  c.arcTo(x + l, y + a, x, y + a, a3)
  c.arcTo(x, y + a, x, y, a4)
  c.arcTo(x, y, x + l, y, a1)
  c.closePath()
}

function girado(c: C, x: number, y: number, giro: number, desenho: () => void) {
  c.save()
  c.translate(x, y)
  c.rotate(giro)
  desenho()
  c.restore()
}

/** Enche de "y" para baixo com o topo ondulado. */
function onda(c: C, y: number, altura: number, fase: number, cor: string, fim: number) {
  c.beginPath()
  c.moveTo(0, fim)
  for (let x = 0; x <= L; x += 12) c.lineTo(x, y + Math.sin((x / L) * Math.PI * 2.6 + fase) * altura)
  c.lineTo(L, fim)
  c.closePath()
  c.fillStyle = cor
  c.fill()
}

function raios(c: C, x: number, y: number, quantos: number, cor: string, giro = 0) {
  c.fillStyle = cor
  for (let i = 0; i < quantos; i++) {
    const a = giro + (i / quantos) * Math.PI * 2
    const b = a + Math.PI / quantos
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + Math.cos(a) * 2600, y + Math.sin(a) * 2600)
    c.lineTo(x + Math.cos(b) * 2600, y + Math.sin(b) * 2600)
    c.fill()
  }
}

/** Sorteio com semente: o confete cai sempre no mesmo lugar, senão a foto ficaria tremendo. */
function semente(n: number) {
  return () => {
    n = (n + 0x6d2b79f5) | 0
    let t = Math.imul(n ^ (n >>> 15), 1 | n)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function confete(c: C, quantos: number, altura: number, cores: string[], fugir: (x: number, y: number) => boolean, sorte = semente(7)) {
  for (let i = 0; i < quantos; i++) {
    // Mais papel nas laterais e no alto, para não sujar o meio da foto.
    const lado = sorte() < 0.5 ? sorte() ** 1.6 * 0.42 : 1 - sorte() ** 1.6 * 0.42
    const x = lado * L
    const y = sorte() ** 1.3 * altura
    const tamanho = 12 + sorte() * 17
    const giro = sorte() * Math.PI
    const tomba = 0.35 + sorte() * 0.65
    const cor = cores[Math.floor(sorte() * cores.length)]
    const redondo = sorte() < 0.28
    if (fugir(x, y)) continue
    girado(c, x, y, giro, () => {
      c.fillStyle = cor
      if (redondo) {
        c.beginPath()
        c.ellipse(0, 0, tamanho * 0.42, tamanho * 0.42 * tomba, 0, 0, 7)
        c.fill()
      } else c.fillRect(-tamanho / 2, (-tamanho * tomba) / 3, tamanho, (tamanho * tomba) / 1.5)
    })
  }
}

/** Bola e nome do app. "x" é o centro. */
function marca(c: C, x: number, y: number, tamanho: number, cor: string) {
  letra(c, tamanho, FORTE, 800)
  const largura = c.measureText(NOME_DO_APP).width
  const bola = tamanho * 1.35
  const inicio = x - (bola + tamanho * 0.4 + largura) / 2
  c.drawImage(BOLA, inicio, y - tamanho * 0.36 - bola / 2, bola, bola)
  c.fillStyle = cor
  c.textAlign = 'left'
  c.fillText(NOME_DO_APP, inicio + bola + tamanho * 0.4, y)
}

// ---------------------------------------------------------------------------
// Onde a foto fica em cada moldura
// ---------------------------------------------------------------------------
export interface Quadro {
  /** Centro, largura, altura e inclinação do espaço da foto */
  cx: number
  cy: number
  l: number
  a: number
  giro: number
  /** Altura ideal dos rostos dentro do quadro (0 em cima, 1 embaixo) */
  foco: number
  /** Espaço livre acima da coroa mais alta, em pixels */
  respiro: number
}

/** Medidas do cartão da figurinha. */
const cartao = (formato: Formato) => (formato === 'story' ? { l: 884, a: 1330, cx: 540, cy: 915, giro: -0.035 } : { l: 836, a: 1168, cx: 540, cy: 632, giro: -0.03 })
const BORDA = 26

export function quadroDaFoto(moldura: Moldura, formato: Formato): Quadro {
  const H = ALTURA[formato]
  if (moldura === 'praia') {
    const a = H - (formato === 'story' ? 770 : 596)
    return { cx: 540, cy: a / 2, l: L, a, giro: 0, foco: formato === 'story' ? 0.47 : 0.42, respiro: formato === 'story' ? 120 : 34 }
  }
  if (moldura === 'arena') return { cx: 540, cy: H / 2, l: L, a: H, giro: 0, foco: formato === 'story' ? 0.35 : 0.28, respiro: formato === 'story' ? 200 : 40 }
  const k = cartao(formato)
  const a = k.a * 0.67
  // O espaço da foto é a parte de cima do cartão, que está inclinado.
  const desvio = -(k.a / 2) + BORDA + a / 2
  return { cx: k.cx - Math.sin(k.giro) * desvio, cy: k.cy + Math.cos(k.giro) * desvio, l: k.l - BORDA * 2, a, giro: k.giro, foco: 0.42, respiro: 14 }
}

/** Esta altura (0 a 1350 ou 1920) fica no letreiro, onde estão o título e os nomes? */
export function noLetreiro(moldura: Moldura, formato: Formato, y: number) {
  const q = quadroDaFoto(moldura, formato)
  return y > (moldura === 'arena' ? ALTURA[formato] * 0.7 : q.cy + q.a / 2 - 20)
}

/** No desenho sem foto: a que altura fica o pódio em cada moldura, para nada importante ficar atrás do texto. */
export const CHAO: Record<Moldura, number> = { praia: 0.84, figurinha: 0.83, arena: 0.55 }

/** Menor zoom possível: a foto inteira aparece. */
export function zoomMinimo(foto: { width: number; height: number }, q: Quadro) {
  return Math.min(q.l / foto.width, q.a / foto.height) / Math.max(q.l / foto.width, q.a / foto.height)
}

/** Como a foto está encaixada: escala e deslocamento, já sem deixar buraco no quadro. */
export function encaixe(foto: { width: number; height: number }, q: Quadro, e: Enquadre) {
  const escala = Math.max(q.l / foto.width, q.a / foto.height) * e.zoom
  const folgaX = Math.abs(foto.width * escala - q.l) / 2
  const folgaY = Math.abs(foto.height * escala - q.a) / 2
  const prender = (v: number, m: number) => Math.min(m, Math.max(-m, v))
  const dy = Math.min(folgaY + e.sobra * q.a, Math.max(-folgaY, e.y * q.a))
  return { escala, dx: prender(e.x * q.l, folgaX), dy }
}

/** Guarda o enquadre já no limite, para o dedo não "escorregar no vazio" depois de passar da beira. */
export function prenderEnquadre(foto: { width: number; height: number }, q: Quadro, e: Enquadre): Enquadre {
  const zoom = Math.min(5, Math.max(zoomMinimo(foto, q), e.zoom))
  const { dx, dy } = encaixe(foto, q, { ...e, zoom })
  return { ...e, zoom, x: dx / q.l, y: dy / q.a }
}

/** De um ponto da foto (0 a 1) para o canvas. */
export function daFotoParaTela(arte: Arte, u: number, v: number) {
  const q = quadroDaFoto(arte.moldura, arte.formato)
  const { escala, dx, dy } = encaixe(arte.foto, q, arte.enquadre)
  const x = (u - 0.5) * arte.foto.width * escala + dx
  const y = (v - 0.5) * arte.foto.height * escala + dy
  return { x: q.cx + x * Math.cos(q.giro) - y * Math.sin(q.giro), y: q.cy + x * Math.sin(q.giro) + y * Math.cos(q.giro), giro: q.giro, larguraDaFoto: arte.foto.width * escala }
}

/** Do canvas para a foto (0 a 1): o caminho de volta, para os dedos. */
export function daTelaParaFoto(arte: Arte, x: number, y: number) {
  const q = quadroDaFoto(arte.moldura, arte.formato)
  const { escala, dx, dy } = encaixe(arte.foto, q, arte.enquadre)
  const px = x - q.cx
  const py = y - q.cy
  const rx = px * Math.cos(q.giro) + py * Math.sin(q.giro) - dx
  const ry = -px * Math.sin(q.giro) + py * Math.cos(q.giro) - dy
  return { u: rx / (arte.foto.width * escala) + 0.5, v: ry / (arte.foto.height * escala) + 0.5 }
}

/** Enquadra sozinho: os coroados no centro, na altura boa, e ninguém cortado. */
export function enquadrarRostos(foto: { width: number; height: number }, q: Quadro, coroas: LugarDaCoroa[]): Enquadre {
  if (!coroas.length) return ENQUADRE_PADRAO
  const cobrir = Math.max(q.l / foto.width, q.a / foto.height)
  // Caixa em volta das cabeças, com sobra para a coroa e os ombros
  const esquerda = Math.min(...coroas.map((k) => k.u - k.tamanho * 0.95)) * foto.width
  const direita = Math.max(...coroas.map((k) => k.u + k.tamanho * 0.95)) * foto.width
  const zoom = Math.max(zoomMinimo(foto, q), Math.min(1, q.l / (direita - esquerda) / cobrir))
  const escala = cobrir * zoom
  // O meio dos rostos fica um pouco abaixo da base das coroas
  const meioY = coroas.reduce((s, k) => s + k.v * foto.height + k.tamanho * foto.width * 0.35, 0) / coroas.length
  const ideal: Enquadre = {
    zoom,
    x: ((foto.width / 2 - (esquerda + direita) / 2) * escala) / q.l,
    y: (q.a * (q.foco - 0.5) - (meioY - foto.height / 2) * escala) / q.a,
    sobra: 0,
  }
  // Se a ponta de alguma coroa ficar para fora, desce a foto o quanto precisar.
  const { dy } = encaixe(foto, q, ideal)
  const ponta = Math.min(...coroas.map((k) => (k.v - 0.5) * foto.height - k.tamanho * foto.width * 0.64)) * escala + dy + q.a / 2
  const falta = q.respiro - ponta
  if (falta <= 0) return { ...ideal, y: dy / q.a }
  const folgaY = Math.abs(foto.height * escala - q.a) / 2
  return { ...ideal, y: (dy + falta) / q.a, sobra: Math.max(0, dy + falta - folgaY) / q.a }
}

// ---------------------------------------------------------------------------
// A foto
// ---------------------------------------------------------------------------

/** O menor tamanho guardado que ainda fica bom nesta largura (em pixels de verdade). */
const noTamanho = (foto: Foto, largura: number) => foto.tamanhos.findLast((t) => t.width >= largura * 0.8) ?? foto.tamanhos[0]

/** Fundo desfocado para quando a foto não cobre o quadro: encolhe bem e estica de volta. */
const borroes = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>()
function borrao(foto: Foto) {
  const menor = foto.tamanhos.at(-1)!
  let b = borroes.get(menor)
  if (!b) {
    b = document.createElement('canvas')
    b.width = 18
    b.height = Math.max(8, Math.round((18 * foto.height) / foto.width))
    const c = b.getContext('2d')!
    c.imageSmoothingQuality = 'high'
    c.drawImage(menor, 0, 0, b.width, b.height)
    borroes.set(menor, b)
  }
  return b
}

/** Cópia da foto com alguns lados sumindo aos poucos, para emendar no fundo desfocado sem risco no meio. */
const esfumadas = new WeakMap<HTMLCanvasElement, { lados: string; copia: HTMLCanvasElement }>()
function esfumada(foto: HTMLCanvasElement, lados: string) {
  const pronta = esfumadas.get(foto)
  if (pronta?.lados === lados) return pronta.copia
  const copia = pronta?.copia ?? document.createElement('canvas')
  copia.width = foto.width // também limpa a cópia anterior
  copia.height = foto.height
  const c = copia.getContext('2d')!
  c.drawImage(foto, 0, 0)
  c.globalCompositeOperation = 'destination-in'
  const { width: l, height: a } = foto
  const faixa = Math.min(l, a) * 0.13
  const linhas: Record<string, [number, number, number, number]> = { cima: [0, 0, 0, faixa], baixo: [0, a, 0, a - faixa], esquerda: [0, 0, faixa, 0], direita: [l, 0, l - faixa, 0] }
  for (const lado of lados.split(' ')) {
    const g = c.createLinearGradient(...linhas[lado])
    g.addColorStop(0, 'transparent')
    g.addColorStop(1, '#000')
    c.fillStyle = g
    c.fillRect(0, 0, l, a)
  }
  esfumadas.set(foto, { lados, copia })
  return copia
}

function desenharFoto(c: C, arte: Arte, recorte: (c: C) => void) {
  const { foto } = arte
  const q = quadroDaFoto(arte.moldura, arte.formato)
  const { escala, dx, dy } = encaixe(foto, q, arte.enquadre)
  const tela = noTamanho(foto, foto.width * escala * escalaAtual)
  c.save()
  c.translate(q.cx, q.cy)
  c.rotate(q.giro)
  recorte(c)
  c.clip()
  // O capricho na hora de encolher só faz diferença no arquivo final.
  c.imageSmoothingQuality = escalaAtual === 1 ? 'high' : 'low'
  const meiaL = (foto.width * escala) / 2
  const meiaA = (foto.height * escala) / 2
  const vaos = [dy - meiaA > -q.a / 2 + 1 && 'cima', dy + meiaA < q.a / 2 - 1 && 'baixo', dx - meiaL > -q.l / 2 + 1 && 'esquerda', dx + meiaL < q.l / 2 - 1 && 'direita'].filter(Boolean).join(' ')
  if (vaos) {
    const cobrir = Math.max(q.l / foto.width, q.a / foto.height) * 1.1
    c.drawImage(borrao(foto), (-foto.width * cobrir) / 2, (-foto.height * cobrir) / 2, foto.width * cobrir, foto.height * cobrir)
    c.fillStyle = 'rgb(3 17 31 / .28)'
    c.fillRect(-q.l / 2, -q.a / 2, q.l, q.a)
  }
  c.drawImage(vaos ? esfumada(tela, vaos) : tela, dx - meiaL, dy - meiaA, meiaL * 2, meiaA * 2)
  c.restore()
}

// ---------------------------------------------------------------------------
// Os prêmios
// ---------------------------------------------------------------------------

/** O que está se mexendo: quando cada prêmio começou a cair. */
export interface Quedas {
  inicio: Map<number, number>
  agora: number
}

/** Quanto o prêmio ainda está no ar enquanto cai (0 = já assentou). */
export const TEMPO_DA_QUEDA = 750
function alturaDaQueda(t: number) {
  if (t >= 1) return 0
  // Cai acelerando, bate na cabeça e quica duas vezes
  if (t < 0.55) return 1 - (t / 0.55) ** 2
  if (t < 0.8) return 0.09 * (1 - ((t - 0.675) / 0.125) ** 2)
  return 0.025 * (1 - ((t - 0.9) / 0.1) ** 2)
}

/** A caixa em volta de um prêmio, no canvas: serve para desenhar, para o contorno de seleção e para saber em qual o dedo tocou. */
export function caixaDoPremio(arte: Arte, k: PremioNaFoto) {
  const apoio = daFotoParaTela(arte, k.u, k.v)
  const m = MEDIDAS[k.tipo]
  const l = k.tamanho * apoio.larguraDaFoto
  const a = (l * m.altura) / m.largura
  const giro = k.giro + apoio.giro
  const ateOMeio = (0.5 - m.ancora) * a
  return { apoio, l, a, giro, ancora: m.ancora, x: apoio.x - Math.sin(giro) * ateOMeio, y: apoio.y + Math.cos(giro) * ateOMeio }
}

const PENDURADOS: Premio[] = ['prata', 'bronze']
const NA_CABECA: Premio[] = ['lanterna', 'coroa']

/**
 * Coroa e lanterna passam por cima da moldura; a medalha faz parte da foto e é cortada junto com ela.
 * Tudo some se a pessoa saiu do quadro.
 */
function desenharPremios(c: C, arte: Arte, quais: Premio[], quedas?: Quedas) {
  const q = quadroDaFoto(arte.moldura, arte.formato)
  c.save()
  if (quais === PENDURADOS) {
    c.translate(q.cx, q.cy)
    c.rotate(q.giro)
    c.beginPath()
    c.rect(-q.l / 2, -q.a / 2, q.l, q.a)
    c.rotate(-q.giro)
    c.translate(-q.cx, -q.cy)
    c.clip()
  }
  for (const k of arte.premios) {
    if (!quais.includes(k.tipo)) continue
    const { apoio, l, a, giro, ancora } = caixaDoPremio(arte, k)
    const px = (apoio.x - q.cx) * Math.cos(q.giro) + (apoio.y - q.cy) * Math.sin(q.giro)
    const py = -(apoio.x - q.cx) * Math.sin(q.giro) + (apoio.y - q.cy) * Math.cos(q.giro)
    if (Math.abs(px) > q.l / 2 || Math.abs(py) > q.a / 2) continue
    const inicio = quedas?.inicio.get(k.id)
    const t = quedas && inicio !== undefined ? (quedas.agora - inicio) / TEMPO_DA_QUEDA : 1
    if (t < 0) continue
    const queda = alturaDaQueda(t) * (apoio.y + a)
    // Cai rodando; a medalha, depois de cair, ainda balança um pouco no pescoço.
    const balanco = t < 0.55 ? (0.55 - t) * 0.9 : quais === PENDURADOS && t < 1 ? Math.sin(((t - 0.55) / 0.45) * Math.PI * 2) * 0.17 * (1 - t) * 2.2 : 0
    girado(c, apoio.x, apoio.y - queda, giro + balanco, () => {
      c.drawImage(premioPronto(k.tipo, l * escalaAtual), -l * (0.5 + FOLGA), -a * ancora - l * FOLGA, l * (1 + FOLGA * 2), a + l * FOLGA * 2)
    })
  }
  c.restore()
}

/** Nada de confete em cima do rosto de quem ganhou prêmio. */
function pertoDeUmRosto(arte: Arte) {
  const zonas = arte.premios.map((k) => {
    const p = daFotoParaTela(arte, k.u, k.v)
    const regua = reguaDoPremio(k) * p.larguraDaFoto
    // A coroa fica acima do rosto; a medalha, abaixo.
    return { x: p.x, y: p.y + regua * (PENDURADOS.includes(k.tipo) ? -0.15 : 0.3), raio: regua * 1.15 }
  })
  return (x: number, y: number) => zonas.some((z) => Math.hypot(z.x - x, z.y - y) < z.raio)
}

// ---------------------------------------------------------------------------
// As molduras
// ---------------------------------------------------------------------------

/**
 * Um pedaço do desenho. Os fixos não mudam enquanto a pessoa arrasta: ficam guardados prontos
 * e só são carimbados a cada quadro. "de" e "ate" dizem a faixa que ele ocupa, de cima para baixo.
 */
interface Pedaco {
  fixo?: { de: number; ate: number }
  desenhar: (c: C) => void
}

/** Cartaz de praia: a foto em cima, uma onda, e o título gigante na areia amarela. */
function praia(arte: Arte, H: number, quedas?: Quedas): Pedaco[] {
  const story = arte.formato === 'story'
  const k = story ? 1 : 0.84
  const q = quadroDaFoto('praia', arte.formato)
  const y = q.a

  const foto = (c: C) => {
    desenharFoto(c, arte, (c) => c.rect(-q.l / 2, -q.a / 2, q.l, q.a))
    confete(c, 46, y * 0.8, [COR.sol, COR.branco, COR.coral, COR.marClaro], pertoDeUmRosto(arte))
    desenharPremios(c, arte, PENDURADOS, quedas)
  }

  const cartaz = (c: C) => {
    c.save()
    onda(c, y - 78, 22, 0, COR.branco, H)
    onda(c, y - 62, 22, 0.1, COR.mar, H)
    onda(c, y - 18, 20, 0.9, COR.coral, H)
    onda(c, y + 22, 18, 1.8, COR.sol, H)
    c.clip()
    raios(c, 540, H + 120, 26, 'rgb(255 243 196 / .34)')
    c.restore()

    const [antes, gigante] = partirTitulo(arte.titulo)
    c.textBaseline = 'alphabetic'
    c.textAlign = 'left'
    c.fillStyle = COR.tinta
    let base = y + (story ? 158 : 122)
    if (antes) {
      caber(c, antes, 610, 104 * k)
      c.fillText(antes, 60, base)
    } else base -= 60 * k
    const g = caber(c, gigante, 960, 286 * k)
    base += g * 0.74 + 26 * k
    c.fillText(gigante, 60 - g * 0.03, base)
    // o troféu apoia no canto, por cima da onda
    if (arte.comTrofeu) girado(c, 896, y - 20 * k, 0.13, () => {
      sombra(c, 'rgb(6 38 63 / .35)', 30, 12)
      c.drawImage(TROFEU, -148 * k, -210 * k, 296 * k, 370 * k)
    })

    // faixa com os nomes
    const faixa = 118 * k
    const topo = base + 40 * k
    c.fillStyle = COR.mar
    caixa(c, 60, topo, 960, faixa, 30 * k)
    c.fill()
    c.fillStyle = COR.branco
    c.textAlign = 'center'
    const n = caber(c, arte.nomes, 890, 74 * k, FORTE, 800)
    c.fillText(arte.nomes, 540, topo + faixa / 2 + n * 0.355)

    // vitórias, turma e data
    const linha = topo + faixa + 58 * k
    c.fillStyle = COR.tinta
    if (arte.feito) {
      c.textAlign = 'left'
      letra(c, 40 * k, FORTE, 800)
      c.fillText(arte.feito, 62, linha)
      const usado = c.measureText(arte.feito).width
      c.textAlign = 'right'
      caber(c, arte.evento, 960 - usado - 46, 40 * k, TEXTO, 700)
      c.fillText(arte.evento, 1018, linha)
    } else {
      c.textAlign = 'center'
      caber(c, arte.evento, 940, 44 * k, TEXTO, 700)
      c.fillText(arte.evento, 540, linha)
    }

    // mar no pé, com a marca
    onda(c, H - (story ? 118 : 70), 9, 2.4, COR.branco, H)
    onda(c, H - (story ? 108 : 62), 9, 2.5, COR.mar, H)
    marca(c, 540, H - (story ? 38 : 17), story ? 36 : 27, COR.branco)
  }

  return [{ desenhar: foto }, { fixo: { de: y - 270, ate: H }, desenhar: cartaz }, { desenhar: (c) => desenharPremios(c, arte, NA_CABECA, quedas) }]
}

/** Figurinha de álbum: cartão inclinado com borda branca, tarja e números. */
function figurinha(arte: Arte, H: number, quedas?: Quedas): Pedaco[] {
  const story = arte.formato === 'story'
  const k = cartao(arte.formato)
  const q = quadroDaFoto('figurinha', arte.formato)

  const fundo = (c: C) => {
    c.fillStyle = COR.mar
    c.fillRect(0, 0, L, H)
    raios(c, 540, k.cy, 22, 'rgb(76 151 255 / .38)', 0.1)
    // sem confete atrás da data e da marca, lá embaixo
    confete(c, 90, H, [COR.sol, COR.branco, COR.coral, COR.solClaro], (x, y) => y > (story ? 1630 : 1250) && x > 60 && x < 1020 && y < (story ? 1830 : 1350), semente(21))
    girado(c, k.cx, k.cy, k.giro, () => {
      c.save()
      sombra(c, 'rgb(3 17 31 / .55)', 60, 26)
      c.fillStyle = COR.branco
      caixa(c, -k.l / 2, -k.a / 2, k.l, k.a, 58)
      c.fill()
      c.restore()
      c.fillStyle = COR.sol
      caixa(c, -k.l / 2 + BORDA, -k.a / 2 + BORDA, k.l - BORDA * 2, k.a - BORDA * 2, 36)
      c.fill()
    })
  }

  const foto = (c: C) => {
    desenharFoto(c, arte, (c) => caixa(c, -q.l / 2, -q.a / 2, q.l, q.a, [36, 36, 0, 0]))
    girado(c, k.cx, k.cy, k.giro, () => {
      // tarja vertical, como nas figurinhas de seleção
      const x0 = -k.l / 2 + BORDA
      const y0 = -k.a / 2 + BORDA
      caixa(c, x0, y0, 78, q.a, [36, 0, 0, 0])
      c.fillStyle = COR.coral
      c.fill()
      girado(c, x0 + 39, y0 + q.a - 96, -Math.PI / 2, () => {
        c.fillStyle = COR.branco
        c.textBaseline = 'alphabetic'
        c.textAlign = 'left'
        letra(c, 40, FORTE, 800)
        c.fillText(`Futevôlei ${arte.ano}`, 0, 14)
      })
    })
    desenharPremios(c, arte, PENDURADOS, quedas)
    desenharPremios(c, arte, NA_CABECA, quedas)
  }

  const frente = (c: C) => {
    c.textBaseline = 'alphabetic'
    girado(c, k.cx, k.cy, k.giro, () => {
      const meia = k.l / 2 - BORDA
      const yFaixa = -k.a / 2 + BORDA + q.a - 74
      // faixa do título, por cima da borda da foto
      c.save()
      sombra(c, 'rgb(3 17 31 / .4)', 24, 8)
      c.beginPath()
      c.moveTo(-meia - 44, yFaixa + 8)
      c.lineTo(meia - 40, yFaixa - 14)
      c.lineTo(meia - 62, yFaixa + 116)
      c.lineTo(-meia - 44, yFaixa + 132)
      c.closePath()
      c.fillStyle = COR.tinta
      c.fill()
      c.restore()
      girado(c, -meia - 6, yFaixa + 92, -0.026, () => {
        c.fillStyle = COR.sol
        c.textAlign = 'left'
        const t = caber(c, arte.titulo, meia * 2 - 90, 84)
        c.fillText(arte.titulo, 0, -20 + t * 0.12)
      })

      // nomes e números (se tiver)
      const quantos = arte.numeros.length
      const espaco = k.a / 2 - BORDA - (yFaixa + 132)
      const alturaCelula = quantos ? (story ? 128 : 112) : 0
      const { linhas, tamanho } = quebrar(c, arte.nomes, meia * 2 - 60, 2, (story ? 78 : 66) * (quantos ? 1 : 1.3), 30)
      const alturaNomes = linhas.length * tamanho * 1.08
      const topoNomes = yFaixa + 132 + (espaco - alturaCelula - 26 - alturaNomes) / 2
      c.fillStyle = COR.tinta
      c.textAlign = 'center'
      linhas.forEach((l, i) => c.fillText(l, 0, topoNomes + tamanho * 0.86 + i * tamanho * 1.08))

      const vao = 14
      const lc = (meia * 2 - 48 - vao * (quantos - 1)) / quantos
      arte.numeros.forEach((n, i) => {
        const x = -meia + 24 + i * (lc + vao)
        const y = k.a / 2 - BORDA - 24 - alturaCelula
        c.fillStyle = COR.branco
        caixa(c, x, y, lc, alturaCelula, 22)
        c.fill()
        c.fillStyle = COR.tinta
        letra(c, alturaCelula * 0.46)
        c.fillText(n.valor, x + lc / 2, y + alturaCelula * 0.53)
        letra(c, 29, TEXTO, 700)
        c.fillText(n.rotulo, x + lc / 2, y + alturaCelula * 0.83)
      })

      // troféu saindo do cartão
      if (arte.comTrofeu) girado(c, k.l / 2 - 78, -k.a / 2 + 92, 0.16, () => {
        sombra(c, 'rgb(3 17 31 / .5)', 30, 14)
        const lt = story ? 236 : 190
        c.drawImage(TROFEU, -lt / 2, -lt * 0.66, lt, lt * 1.25)
      })
    })

    c.fillStyle = COR.branco
    if (story) {
      c.textAlign = 'center'
      caber(c, arte.evento, 900, 46, TEXTO, 700)
      c.fillText(arte.evento, 540, 1702)
      marca(c, 540, 1800, 46, COR.branco)
    } else {
      marca(c, 214, 1310, 32, COR.branco)
      c.textAlign = 'right'
      caber(c, arte.evento, 560, 36, TEXTO, 700)
      c.fillText(arte.evento, 1020, 1308)
    }
  }

  const tudo = { de: 0, ate: H }
  return [{ fixo: tudo, desenhar: fundo }, { desenhar: foto }, { fixo: tudo, desenhar: frente }]
}

/** Arena à noite: a foto inteira, refletores e título dourado. */
function arena(arte: Arte, H: number, quedas?: Quedas): Pedaco[] {
  const story = arte.formato === 'story'
  const k = story ? 1 : 0.86

  const luzes = (c: C) => {
    const escurece = c.createLinearGradient(0, 0, 0, H)
    escurece.addColorStop(0, 'rgb(3 17 31 / .5)')
    escurece.addColorStop(story ? 0.2 : 0.14, 'rgb(3 17 31 / 0)')
    escurece.addColorStop(story ? 0.47 : 0.4, 'rgb(3 17 31 / 0)')
    escurece.addColorStop(story ? 0.63 : 0.6, 'rgb(3 17 31 / .82)')
    escurece.addColorStop(story ? 0.72 : 0.7, 'rgb(3 17 31 / 1)')
    c.fillStyle = escurece
    c.fillRect(0, 0, L, H)
    // refletores cruzando de cima
    for (const lado of [-1, 1]) {
      const x = 540 + lado * 560
      for (const [abre, forca] of [[0.2, 0.34], [0.62, 0.22]] as const) {
        const luz = c.createRadialGradient(x, -40, 20, x, -40, H * 0.62)
        luz.addColorStop(0, `rgb(255 240 190 / ${forca})`)
        luz.addColorStop(1, 'rgb(255 240 190 / 0)')
        c.fillStyle = luz
        c.beginPath()
        c.moveTo(x, -60)
        c.lineTo(x - lado * H * abre * 0.62, H * 0.62)
        c.lineTo(x - lado * H * (abre + 0.17) * 0.62, H * 0.62)
        c.fill()
      }
    }
  }

  const festa = (c: C) => {
    confete(c, 80, H * 0.62, [COR.sol, COR.solClaro, '#fff6cf', '#e79b00'], pertoDeUmRosto(arte), semente(3))
    desenharPremios(c, arte, PENDURADOS, quedas)
    desenharPremios(c, arte, NA_CABECA, quedas)
  }

  const letreiro = (c: C) => {
    // de baixo para cima
    const [antes, gigante] = partirTitulo(arte.titulo)
    c.textBaseline = 'alphabetic'
    marca(c, 540, H - (story ? 74 : 34), story ? 38 : 28, 'rgb(255 255 255 / .92)')
    c.textAlign = 'center'
    c.fillStyle = COR.solClaro
    const linha = H - (story ? 168 : 92)
    const rodape = [arte.feito, arte.evento].filter(Boolean).join('  |  ')
    caber(c, rodape, 940, 40 * k, TEXTO, 700)
    c.fillText(rodape, 540, linha)
    const { linhas, tamanho } = quebrar(c, arte.nomes, 960, 2, 74 * k, 34)
    c.fillStyle = COR.branco
    let y = linha - 62 * k
    for (const l of [...linhas].reverse()) {
      c.fillText(l, 540, y)
      y -= tamanho * 1.06
    }
    y += tamanho * 1.06 - tamanho * 0.74 - 40 * k
    const g = caber(c, gigante, 980, 280 * k)
    const ouro = c.createLinearGradient(0, y - g * 0.74, 0, y)
    ouro.addColorStop(0, '#fff6cf')
    ouro.addColorStop(0.42, '#ffd23a')
    ouro.addColorStop(0.55, '#e08c00')
    ouro.addColorStop(1, '#ffe27a')
    c.save()
    sombra(c, 'rgb(255 180 30 / .5)', 46)
    c.fillStyle = ouro
    c.fillText(gigante, 540, y)
    c.restore()
    y -= g * 0.74 + 30 * k
    if (antes) {
      const a = caber(c, antes, 640, 74 * k)
      c.fillStyle = COR.branco
      c.fillText(antes, 540, y)
      y -= a * 0.74 + 24 * k
    }
    if (!arte.comTrofeu) return
    const lt = 176 * k
    c.save()
    sombra(c, 'rgb(3 17 31 / .7)', 40)
    c.drawImage(TROFEU, 540 - lt / 2, y - lt * 1.25, lt, lt * 1.25)
    c.restore()
  }

  return [
    { desenhar: (c) => desenharFoto(c, arte, (c) => c.rect(-L / 2, -H / 2, L, H)) },
    { fixo: { de: 0, ate: H }, desenhar: luzes },
    { desenhar: festa },
    { fixo: { de: H * 0.4, ate: H }, desenhar: letreiro },
  ]
}

const MOLDES = { praia, figurinha, arena }

// ---------------------------------------------------------------------------
// Desenho completo
// ---------------------------------------------------------------------------

/** Os pedaços fixos já desenhados para uma tela. Cada tela (a grande e as miniaturas) tem o seu. */
export interface Guardados {
  chave: string
  telas: Map<number, HTMLCanvasElement>
  prontos: Set<number>
}
export const nadaGuardado = (): Guardados => ({ chave: '', telas: new Map(), prontos: new Set() })

/**
 * Desenha a arte inteira. O canvas precisa estar na proporção do formato;
 * "escala" serve para a tela e as miniaturas (1 = tamanho final, de 1080 de largura).
 */
export function desenharArte(c: C, arte: Arte, escala = 1, guardados?: Guardados, quedas?: Quedas) {
  const H = ALTURA[arte.formato]
  escalaAtual = escala
  const chave = JSON.stringify([arte.moldura, arte.formato, escala, arte.titulo, arte.nomes, arte.comTrofeu, arte.numeros, arte.feito, arte.evento, arte.ano])
  if (guardados && guardados.chave !== chave) {
    guardados.chave = chave
    guardados.prontos.clear()
  }
  c.save()
  c.setTransform(escala, 0, 0, escala, 0, 0)
  c.clearRect(0, 0, L, H)
  MOLDES[arte.moldura](arte, H, quedas).forEach(({ fixo, desenhar }, i) => {
    if (!fixo || !guardados) {
      c.save()
      desenhar(c)
      c.restore()
      return
    }
    const de = Math.floor(fixo.de * escala)
    let tela = guardados.telas.get(i)
    if (!tela) guardados.telas.set(i, (tela = document.createElement('canvas')))
    if (!guardados.prontos.has(i)) {
      guardados.prontos.add(i)
      tela.width = Math.ceil(L * escala) // mudar o tamanho também limpa
      tela.height = Math.max(1, Math.ceil(fixo.ate * escala) - de)
      const g = tela.getContext('2d')!
      g.setTransform(escala, 0, 0, escala, 0, -de)
      desenhar(g)
    }
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.drawImage(tela, 0, de)
    c.setTransform(escala, 0, 0, escala, 0, 0)
  })
  c.restore()
}

/** O arquivo final, em tamanho cheio. */
export function gerarImagem(arte: Arte): Promise<Blob> {
  const tela = document.createElement('canvas')
  tela.width = L
  tela.height = ALTURA[arte.formato]
  desenharArte(tela.getContext('2d')!, arte)
  return new Promise((pronto, erro) => tela.toBlob((b) => (b ? pronto(b) : erro(new Error('não gerou a imagem'))), 'image/jpeg', 0.93))
}
