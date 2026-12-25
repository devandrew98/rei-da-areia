// Jogadores desenhados com um "esqueleto": cada pose é a posição das juntas,
// e para animar basta passear de uma pose para outra.
import { COR } from '../marca.ts'

type Ponto = [number, number]

/** Chão = y 0, para cima é negativo. O boneco olha para a direita. F = lado da frente, T = lado de trás. */
export interface Pose {
  cabeca: Ponto
  ombro: Ponto
  quadril: Ponto
  cotoveloF: Ponto
  maoF: Ponto
  cotoveloT: Ponto
  maoT: Ponto
  joelhoF: Ponto
  peF: Ponto
  joelhoT: Ponto
  peT: Ponto
}

export const POSES = {
  /** Joelhos dobrados, pronto para receber */
  espera: {
    cabeca: [13, -139], ombro: [7, -114], quadril: [-4, -72],
    cotoveloF: [22, -92], maoF: [40, -100], cotoveloT: [-14, -94], maoT: [2, -78],
    joelhoF: [18, -42], peF: [8, -3], joelhoT: [-14, -38], peT: [-28, -3],
  },
  /** Sobe para cabecear */
  cabeceio: {
    cabeca: [24, -148], ombro: [10, -126], quadril: [-8, -84],
    cotoveloF: [-10, -108], maoF: [-30, -94], cotoveloT: [-14, -122], maoT: [-38, -116],
    joelhoF: [8, -50], peF: [-14, -22], joelhoT: [-22, -48], peT: [-44, -28],
  },
  /** Mata no peito */
  peito: {
    cabeca: [-16, -140], ombro: [-8, -116], quadril: [4, -74],
    cotoveloF: [10, -134], maoF: [30, -146], cotoveloT: [-32, -112], maoT: [-50, -126],
    joelhoF: [24, -42], peF: [18, -3], joelhoT: [-6, -36], peT: [-22, -3],
  },
  /** Levanta com o pé */
  pe: {
    cabeca: [-4, -141], ombro: [-6, -115], quadril: [-4, -73],
    cotoveloF: [14, -100], maoF: [34, -112], cotoveloT: [-30, -100], maoT: [-46, -114],
    joelhoF: [28, -62], peF: [52, -44], joelhoT: [-8, -36], peT: [-16, -3],
  },
  /** Shark attack: a sola lá no alto, por cima da rede */
  shark: {
    cabeca: [-48, -120], ombro: [-32, -104], quadril: [-2, -76],
    cotoveloF: [-22, -78], maoF: [-4, -62], cotoveloT: [-56, -90], maoT: [-72, -72],
    joelhoF: [20, -112], peF: [38, -156], joelhoT: [12, -38], peT: [0, -3],
  },
  /** Braços para cima: ganhou! */
  festa: {
    cabeca: [0, -140], ombro: [0, -115], quadril: [0, -72],
    cotoveloF: [27, -132], maoF: [34, -164], cotoveloT: [-27, -132], maoT: [-34, -164],
    joelhoF: [13, -38], peF: [15, -3], joelhoT: [-13, -38], peT: [-15, -3],
  },
  /** Um braço para cima, outro na cintura */
  pose: {
    cabeca: [0, -140], ombro: [0, -115], quadril: [0, -72],
    cotoveloF: [29, -128], maoF: [40, -160], cotoveloT: [-27, -96], maoT: [-9, -78],
    joelhoF: [14, -38], peF: [18, -3], joelhoT: [-9, -37], peT: [-13, -3],
  },
} satisfies Record<string, Pose>

export type NomeDaPose = keyof typeof POSES

export interface Visual {
  pele: string
  peleEscura: string
  camisa: string
  short: string
  cabelo: string
  /** viseira, coque ou cabelo curto */
  cabeca: 'viseira' | 'coque' | 'curto' | 'bone'
}

/** Quatro visuais para variar os jogadores. */
export const VISUAIS: Visual[] = [
  { pele: '#c98350', peleEscura: '#a9683a', camisa: COR.sol, short: COR.tinta, cabelo: '#2a1509', cabeca: 'viseira' },
  { pele: '#8f5530', peleEscura: '#734021', camisa: COR.sol, short: COR.tinta, cabelo: '#170b05', cabeca: 'coque' },
  { pele: '#e0a878', peleEscura: '#c0875a', camisa: COR.mar, short: COR.branco, cabelo: '#6b3a17', cabeca: 'coque' },
  { pele: '#7a4526', peleEscura: '#5f3319', camisa: COR.mar, short: COR.branco, cabelo: '#120904', cabeca: 'bone' },
]

/** Mistura duas poses: 0 = a primeira, 1 = a segunda. */
export function misturar(a: Pose, b: Pose, quanto: number): Pose {
  const saida = {} as Record<keyof Pose, Ponto>
  for (const junta of Object.keys(a) as (keyof Pose)[])
    saida[junta] = [a[junta][0] + (b[junta][0] - a[junta][0]) * quanto, a[junta][1] + (b[junta][1] - a[junta][1]) * quanto]
  return saida
}

const n = (v: number) => v.toFixed(1)
const linha = (...pontos: Ponto[]) => 'M' + pontos.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')
const entre = (a: Ponto, b: Ponto, t: number): Ponto => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

/** Os traços do boneco nesta pose, do fundo para a frente. */
export function tracos(p: Pose): string[] {
  const ladoOmbro = (d: number): Ponto => [p.ombro[0] + d, p.ombro[1] + 2]
  return [
    linha(ladoOmbro(-3), p.cotoveloT, p.maoT), // braço de trás
    linha(p.quadril, p.joelhoT, p.peT), // perna de trás
    linha(p.peT, [p.peT[0] + 11, p.peT[1] + 1]), // pé de trás
    linha(p.quadril, entre(p.quadril, p.joelhoT, 0.62)), // short, lado de trás
    linha(p.quadril, p.joelhoF, p.peF), // perna da frente
    linha(p.peF, pontaDoPe(p)), // pé da frente
    linha(p.ombro, p.cabeca), // pescoço
    linha(entre(p.ombro, p.quadril, 0.08), entre(p.ombro, p.quadril, 0.86)), // camisa
    linha(p.quadril, entre(p.quadril, p.joelhoF, 0.66)), // short, lado da frente
    linha(ladoOmbro(3), p.cotoveloF, p.maoF), // braço da frente
  ]
}

/** A ponta do pé acompanha a perna quando ela está no alto (na bicicleta, a sola vira para cima). */
function pontaDoPe(p: Pose): Ponto {
  const dx = p.peF[0] - p.joelhoF[0]
  const dy = p.peF[1] - p.joelhoF[1]
  if (dy > 10) return [p.peF[0] + 11, p.peF[1] + 1]
  const t = Math.hypot(dx, dy) || 1
  return [p.peF[0] + (-dy / t) * 11, p.peF[1] + (dx / t) * 11]
}

const LARGURAS = [10, 14, 9, 21, 15, 10, 11, 29, 22, 11]

const corDoTraco = (v: Visual) => [
  v.peleEscura, v.peleEscura, v.peleEscura, v.short, v.pele, v.pele, v.peleEscura, v.camisa, v.short, v.pele,
]

/** Cabeça com cabelo, desenhada em volta de (0,0). */
function cabecaSvg(v: Visual): string {
  const rosto = `<circle r="13.500" fill="${v.pele}"/>`
  const cabelo = `<path d="M-13.800 1C-15-10-7-15.500 1-15c8 .5 13 5 13 11-7-3-13-4-17-3-3 3-3 8-6 11-3 0-4.500-1-4.800-3Z" fill="${v.cabelo}"/>`
  if (v.cabeca === 'viseira')
    return `${rosto}${cabelo}<path d="M-13-5C-6-9 6-9 13-5l10 3c-6 2-13 2-20 0Q-6-3-13-1Z" fill="${COR.branco}"/>`
  if (v.cabeca === 'bone')
    return `${rosto}<path d="M-14 0C-15-11-7-16 1-15.500 9-15 14-9 14-4l11 3c-6 2.500-13 2-19 0Z" fill="${COR.coral}"/>`
  if (v.cabeca === 'coque') return `<circle cx="-13" cy="-12" r="6.500" fill="${v.cabelo}"/>${rosto}${cabelo}`
  return rosto + cabelo
}

/** Boneco parado, em texto SVG (para o pódio e a foto). */
export function bonecoSvg(pose: Pose, v: Visual): string {
  const cores = corDoTraco(v)
  return (
    tracos(pose)
      .map((d, i) => `<path d="${d}" fill="none" stroke="${cores[i]}" stroke-width="${LARGURAS[i]}" stroke-linecap="round" stroke-linejoin="round"/>`)
      .join('') + `<g transform="translate(${n(pose.cabeca[0])} ${n(pose.cabeca[1])})">${cabecaSvg(v)}</g>`
  )
}

/**
 * Boneco vivo: cria os elementos uma vez e só atualiza as posições a cada quadro
 * (muito mais leve do que redesenhar tudo).
 */
export function criarBoneco(pai: SVGGElement, v: Visual) {
  const ns = 'http://www.w3.org/2000/svg'
  const grupo = document.createElementNS(ns, 'g')
  const cores = corDoTraco(v)
  const linhas = LARGURAS.map((largura, i) => {
    const path = document.createElementNS(ns, 'path')
    path.setAttribute('fill', 'none')
    path.setAttribute('stroke', cores[i])
    path.setAttribute('stroke-width', String(largura))
    path.setAttribute('stroke-linecap', 'round')
    path.setAttribute('stroke-linejoin', 'round')
    grupo.append(path)
    return path
  })
  const cabeca = document.createElementNS(ns, 'g')
  cabeca.innerHTML = cabecaSvg(v)
  grupo.append(cabeca)
  pai.append(grupo)

  return {
    posar(pose: Pose, x: number, y: number, escala: number, virado: boolean) {
      tracos(pose).forEach((d, i) => linhas[i].setAttribute('d', d))
      cabeca.setAttribute('transform', `translate(${n(pose.cabeca[0])} ${n(pose.cabeca[1])})`)
      grupo.setAttribute('transform', `translate(${n(x)} ${n(y)}) scale(${virado ? -escala : escala} ${escala})`)
    },
  }
}
