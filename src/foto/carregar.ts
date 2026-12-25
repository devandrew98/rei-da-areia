// Abre a foto escolhida e deixa num tamanho que o celular aguenta editar.

/** Sobra resolução para achar rosto de longe e para dar zoom na dupla sem borrar. */
const MAIOR_LADO = 2600

function paraCanvas(origem: HTMLImageElement, l: number, a: number) {
  const k = Math.min(1, MAIOR_LADO / Math.max(l, a))
  const tela = document.createElement('canvas')
  tela.width = Math.max(1, Math.round(l * k))
  tela.height = Math.max(1, Math.round(a * k))
  const c = tela.getContext('2d')!
  c.imageSmoothingQuality = 'high'
  c.drawImage(origem, 0, 0, tela.width, tela.height)
  return tela
}

/** Lê o arquivo da câmera ou da galeria. O navegador já endireita fotos tiradas deitadas. */
export async function abrirFoto(arquivo: Blob): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(arquivo)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return paraCanvas(img, img.naturalWidth, img.naturalHeight)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Transforma um desenho SVG em "foto" (usado quando ainda não colocaram a foto de verdade). */
export async function abrirDesenho(svg: string, largura: number, altura: number): Promise<HTMLCanvasElement> {
  const img = new Image()
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  await img.decode()
  return paraCanvas(img, largura, altura)
}
