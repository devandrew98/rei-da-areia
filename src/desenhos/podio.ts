// O pódio em SVG: serve para a cerimônia na tela e para a foto quando ninguém colocou uma foto de verdade.
import { COR } from '../marca.ts'
import { POSES, VISUAIS, bonecoSvg } from './boneco.ts'
import { coroaSvg, svgParaUrl, trofeuSvg } from './ouro.ts'
import { areia, ceu } from './praia.ts'

/** Cada degrau: centro, topo (y) e cor. A base fica em y = 196. */
export const DEGRAUS = [
  { x: 0, topo: 74, cor: COR.sol, lateral: '#e0a200', letra: COR.tinta },
  { x: -112, topo: 116, cor: COR.mar, lateral: COR.marEscuro, letra: '#fff' },
  { x: 112, topo: 142, cor: COR.coral, lateral: COR.coralEscuro, letra: '#fff' },
]
const BASE = 196
const MEIA = 56

const NUMEROS = [
  '<path d="M-15-25 7-41H22V0H1V-23L-11-15Z"/>', // 1
  '<path d="M-20-27C-20-37-12-42 0-42 13-42 20-36 20-27 20-20 15-16 8-12L4-10H20V0H-20V-9L0-22C4-25 5-26 5-28 5-31 3-32 0-32-4-32-6-30-6-26Z"/>', // 2
  '<path d="M-20-30C-19-38-12-42 0-42 12-42 19-38 19-31 19-26 16-23 11-22 17-21 20-17 20-12 20-4 12 1 0 1-13 1-20-4-20-13H-6C-6-10-4-8 0-8 4-8 6-10 6-12 6-16 3-17-1-17H-6V-25H-1C3-25 5-26 5-29 5-32 3-33 0-33-4-33-6-32-6-30Z"/>', // 3
]

export function degrauSvg(i: number): string {
  const d = DEGRAUS[i]
  const alto = BASE - d.topo
  return `<g><path d="M${d.x - MEIA} ${d.topo + 7}V${BASE}H${d.x + MEIA}V${d.topo + 7}Z" fill="${d.cor}"/>
<path d="M${d.x + MEIA - 15} ${d.topo + 7}V${BASE}H${d.x + MEIA}V${d.topo + 7}Z" fill="${d.lateral}" opacity=".55"/>
<path d="M${d.x - MEIA - 4} ${d.topo}H${d.x + MEIA + 4}V${d.topo + 11}H${d.x - MEIA - 4}Z" fill="${d.lateral}"/>
<path d="M${d.x - MEIA - 4} ${d.topo}H${d.x + MEIA + 4}V${d.topo + 3.5}H${d.x - MEIA - 4}Z" fill="#fff" opacity=".45"/>
<g transform="translate(${d.x - 2} ${d.topo + 11 + (alto - 11) / 2 + 21 * (i ? 0.82 : 1.2)}) scale(${i ? 0.82 : 1.2})" fill="${d.letra}">${NUMEROS[i]}</g></g>`
}

/** Posição de cada pessoa em cima do degrau, conforme quantas são. */
export function lugares(i: number, quantos: number): { x: number; y: number; escala: number }[] {
  const n = Math.min(quantos, i === 0 ? 4 : 2)
  const escala = i === 0 ? [0.86, 0.86, 0.66, 0.56][n - 1] : [0.66, 0.6][n - 1]
  const passo = i === 0 ? [0, 58, 37, 29][n - 1] : [0, 40][n - 1]
  return Array.from({ length: n }, (_, k) => ({ x: DEGRAUS[i].x + (k - (n - 1) / 2) * passo, y: DEGRAUS[i].topo, escala }))
}

/** Onde a coroa assenta: em cima da cabeça da pose de festa. */
export const topoDaCabeca = (p: { x: number; y: number; escala: number }) => ({ x: p.x, y: p.y + (POSES.festa.cabeca[1] - 9) * p.escala, largura: 40 * p.escala })

export const visualDe = (i: number, k: number) => VISUAIS[(i * 2 + k) % VISUAIS.length]

/** Sozinho no topo, o campeão ergue o troféu com uma mão só (senão ele tampa a coroa). */
export const poseDoCampeao = (quantos: number) => (quantos === 1 ? POSES.pose : POSES.festa)

/** O troféu: na mão do campeão, entre os dois da dupla, ou acima do grupo quando são mais. */
export function lugarDoTrofeu(quantos: number) {
  const p = lugares(0, quantos)[0]
  const mao = poseDoCampeao(quantos).maoF
  const altura = 74
  const base = p.y + mao[1] * p.escala + (quantos <= 2 ? 5 : -8)
  const centro = quantos === 1 ? p.x + (mao[0] + 8) * p.escala : 0
  return { x: centro - altura * 0.4, y: base - altura, largura: altura * 0.8, altura }
}

/** O troféu como pedaço de outro SVG (imagem dentro de imagem não aparece no iPhone). */
const trofeuDentro = (t: { x: number; y: number; largura: number; altura: number }) =>
  trofeuSvg.replace('width="960" height="1200"', `x="${t.x}" y="${t.y}" width="${t.largura}" height="${t.altura}"`)

/** Raios de luz girando atrás do pódio. */
export const raios = Array.from({ length: 14 }, (_, i) => {
  const a = (i / 14) * Math.PI * 2
  const b = a + Math.PI / 14
  return `<path d="M0 0L${(Math.cos(a) * 900).toFixed(0)} ${(Math.sin(a) * 900).toFixed(0)}L${(Math.cos(b) * 900).toFixed(0)} ${(Math.sin(b) * 900).toFixed(0)}Z"/>`
}).join('')

/**
 * A cena pronta e parada, para usar no lugar da foto. "chao" é a altura do pódio na imagem (0 a 1).
 * Devolve também onde ficam as cabeças, para as coroas do editor caírem certinho.
 */
export function cenaDosCampeoes(quantos: number, largura: number, altura: number, chao: number) {
  const gente = lugares(0, quantos)
  const t = lugarDoTrofeu(quantos)
  const piso = DEGRAUS[0].topo
  // Do topo do troféu até o pódio tem que caber, com um respiro em cima.
  const alturaDaVista = Math.max((250 * altura) / largura, (piso - t.y + 16) / chao)
  const larguraDaVista = (alturaDaVista * largura) / altura
  const x0 = -larguraDaVista / 2
  const y0 = piso - alturaDaVista * chao
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${largura}" height="${altura}" viewBox="${x0} ${y0} ${larguraDaVista} ${alturaDaVista}">
<defs><clipPath id="so-no-ceu"><rect x="-900" y="-1500" width="1800" height="1500"/></clipPath></defs>
${ceu}<g clip-path="url(#so-no-ceu)"><g transform="translate(-6 -60)" fill="#fff6cf" opacity=".34">${raios}</g></g>
<rect x="-900" y="88" width="1800" height="70" fill="#1c78ee"/><g transform="translate(0 34)">${areia}</g>${degrauSvg(0)}
${gente.map((p, k) => `<g transform="translate(${p.x} ${p.y}) scale(${p.escala})">${bonecoSvg(poseDoCampeao(gente.length), visualDe(0, k))}</g>`).join('')}
${trofeuDentro(t)}</svg>`
  const cabecas = gente.map((p) => {
    const c = topoDaCabeca(p)
    return { u: (c.x - x0) / larguraDaVista, v: (c.y - y0) / alturaDaVista, tamanho: (c.largura * 1.08) / larguraDaVista, giro: 0 }
  })
  return { svg, cabecas }
}

export const COROA_URL = svgParaUrl(coroaSvg)
export const TROFEU_URL = svgParaUrl(trofeuSvg)
