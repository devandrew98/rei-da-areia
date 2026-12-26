// Abre a foto escolhida e deixa em tamanhos que o celular aguenta editar.
import type { Foto } from './arte.ts'

/** Sobra resolução para achar rosto de longe e para dar zoom na dupla sem borrar. */
const MAIOR_LADO = 2048
/** Tamanhos menores: um para a tela do celular, outro para as miniaturas. */
const MENORES = [1100, 360]

/**
 * Copia a imagem num tamanho menor ("k" de 0 a 1). Encolhe no máximo pela metade de cada vez:
 * assim o jeito simples de desenhar não serrilha, e é 7 vezes mais rápido que o caprichado do navegador.
 */
function reduzir(origem: CanvasImageSource, l: number, a: number, k: number, paraLer = false): HTMLCanvasElement {
  const passos = Math.max(1, Math.ceil(-Math.log2(k) - 0.08))
  let anterior: HTMLCanvasElement | null = null
  for (let i = 1; ; i++) {
    const tela = document.createElement('canvas')
    tela.width = Math.max(1, Math.round(l * k ** (i / passos)))
    tela.height = Math.max(1, Math.round(a * k ** (i / passos)))
    // "willReadFrequently" deixa a foto na memória comum: o detector de rostos lê os pixels sem espera.
    const c = tela.getContext('2d', { willReadFrequently: paraLer })!
    c.imageSmoothingQuality = 'low'
    c.drawImage(anterior ?? origem, 0, 0, tela.width, tela.height)
    if (anterior) anterior.width = 0 // devolve a memória do passo do meio
    if (i === passos) return tela
    anterior = tela
  }
}

/** Completa com as cópias menores, cada uma feita a partir da anterior. */
function comMenores(maior: HTMLCanvasElement): HTMLCanvasElement[] {
  const tamanhos = [maior]
  for (const lado of MENORES) {
    const { width, height } = tamanhos.at(-1)!
    const k = lado / Math.max(width, height)
    if (k < 0.85) tamanhos.push(reduzir(tamanhos.at(-1)!, width, height, k))
  }
  return tamanhos
}

/**
 * Foto de celular costuma vir gravada deitada, com uma etiqueta dizendo para girar.
 * O jeito mais rápido de abrir nem sempre obedece à etiqueta: aqui testamos com uma fotinha de 2 pixels.
 */
let obedece: Promise<boolean> | null = null
function obedeceEtiqueta(): Promise<boolean> {
  return (obedece ??= (async () => {
    try {
      const fotinha = document.createElement('canvas')
      fotinha.width = 2
      fotinha.height = 1
      const jpeg = await new Promise<Blob>((r) => fotinha.toBlob((b) => r(b!), 'image/jpeg'))
      // Bloco EXIF com uma informação só: "Orientation = 6" (girar 90 graus)
      const etiqueta = new Uint8Array([0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0])
      const aberta = await createImageBitmap(new Blob([jpeg.slice(0, 2), etiqueta, jpeg.slice(2)], { type: 'image/jpeg' }))
      const { width, height } = aberta
      aberta.close()
      return width === 1 && height === 2
    } catch {
      return false
    }
  })())
}
/** Faz o teste antes de precisar, para a primeira foto não esperar por ele. */
export const prepararAbertura = () => void obedeceEtiqueta()

/** Abre pelo caminho rápido (a foto é decodificada fora da tela); se não der, pelo caminho que funciona em todo lugar. */
async function decodificar(arquivo: Blob): Promise<{ imagem: ImageBitmap | HTMLImageElement; l: number; a: number; soltar: () => void }> {
  if (await obedeceEtiqueta()) {
    try {
      const imagem = await createImageBitmap(arquivo)
      return { imagem, l: imagem.width, a: imagem.height, soltar: () => imagem.close() }
    } catch {
      /* formato ou tamanho que este caminho não aguenta: tenta o outro */
    }
  }
  const url = URL.createObjectURL(arquivo)
  const imagem = new Image()
  imagem.src = url
  try {
    await imagem.decode()
  } catch (e) {
    URL.revokeObjectURL(url)
    throw e
  }
  return { imagem, l: imagem.naturalWidth, a: imagem.naturalHeight, soltar: () => URL.revokeObjectURL(url) }
}

/** Lê o arquivo da câmera ou da galeria. */
export async function abrirFoto(arquivo: Blob): Promise<Foto> {
  const { imagem, l, a, soltar } = await decodificar(arquivo)
  try {
    const maior = reduzir(imagem, l, a, Math.min(1, MAIOR_LADO / Math.max(l, a)), true)
    return { width: maior.width, height: maior.height, tamanhos: comMenores(maior) }
  } finally {
    soltar()
  }
}

/**
 * Transforma um desenho SVG em "foto" (usado enquanto não colocaram a foto de verdade).
 * "escala" menor que 1 gasta menos: para a tela basta metade; o arquivo final pede o desenho inteiro.
 */
export async function abrirDesenho(svg: string, largura: number, altura: number, escala = 1): Promise<Foto> {
  const img = new Image()
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  await img.decode()
  return { width: largura, height: altura, tamanhos: [reduzir(img, largura, altura, escala)] }
}
