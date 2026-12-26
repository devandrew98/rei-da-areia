// Procura os campeões na foto, do mais fácil para o mais difícil, e diz onde vai cada coroa.
import type { Ponto, Rede, Rosto } from './rede.ts'

/** Lugar de uma coroa. Medidas em fração da foto, para valer em qualquer tamanho. */
export interface LugarDaCoroa {
  /** Centro da base da coroa: 0 a 1 da largura e da altura da foto */
  u: number
  v: number
  /** Largura da coroa, em fração da largura da foto */
  tamanho: number
  /** Inclinação, em radianos */
  giro: number
}

const media = (p: Ponto[]): Ponto => ({ x: p.reduce((s, a) => s + a.x, 0) / p.length, y: p.reduce((s, a) => s + a.y, 0) / p.length })

/** Dos 68 pontos do rosto para a posição da coroa: acompanha o tamanho e a inclinação da cabeça. */
export function coroaDoRosto(p: Ponto[], largura: number, altura: number): LugarDaCoroa {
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

/**
 * Confere se os pontos do rosto fazem sentido com a caixa em que ele foi achado.
 * Em rosto pequeno ou tampado eles às vezes saem espremidos; aí a coroa vai pela caixa mesmo.
 */
function coroaConferida(rosto: Rosto, pontos: Ponto[], l: number, a: number): LugarDaCoroa {
  const coroa = coroaDoRosto(pontos, l, a)
  const proporcao = (coroa.tamanho * l) / rosto.l
  const altura = (coroa.v * a - rosto.y) / rosto.a
  if (proporcao > 0.78 && proporcao < 1.6 && altura < 0.36) return coroa
  return { u: (rosto.x + rosto.l / 2) / l, v: (rosto.y - rosto.a * 0.14) / a, tamanho: (rosto.l * 1.02) / l, giro: 0 }
}

/** O mesmo rosto visto em duas passadas conta uma vez só: fica a de maior certeza. */
function semRepetir(rostos: Rosto[]): Rosto[] {
  const unicos: Rosto[] = []
  for (const r of [...rostos].sort((p, q) => q.nota - p.nota)) {
    const repetido = unicos.some((o) => Math.hypot(r.x + r.l / 2 - o.x - o.l / 2, r.y + r.a / 2 - o.y - o.a / 2) < Math.max(r.l, o.l) * 0.5)
    if (!repetido) unicos.push(r)
  }
  return unicos
}

/** Nota a partir da qual acreditamos que é mesmo um rosto. */
const CERTEZA = 0.5
/** Tamanho em que a rede olha a foto em cada passada: de perto primeiro, depois gente cada vez mais longe. */
const PASSADAS = [
  { maior: 512, minimo: CERTEZA },
  { maior: 832, minimo: 0.35 },
  { maior: 1344, minimo: CERTEZA },
  { maior: 2048, minimo: CERTEZA },
]
/** Não começa outra passada depois deste tempo (ms): melhor a pessoa pôr a coroa do que ficar esperando. */
const PACIENCIA = 2500

/**
 * Procura até achar "quantos" rostos (a foto já tem que estar aberta na rede).
 * Devolve todos os que viu, do mais importante para o menos: primeiro os certos e maiores (quem está na frente).
 */
export function procurarCoroas(rede: Rede, l: number, a: number, quantos: number, relogio = () => performance.now()): LugarDaCoroa[] {
  const inicio = relogio()
  let rostos: Rosto[] = []
  for (const { maior, minimo } of PASSADAS) {
    // Ampliar além do tamanho da foto não mostra nada novo.
    if (rostos.length && maior > Math.max(l, a) * 1.3) break
    rostos = semRepetir([...rostos, ...rede.procurar(maior, minimo)])
    if (rostos.filter((r) => r.nota >= CERTEZA).length >= quantos || relogio() - inicio > PACIENCIA) break
  }
  const peso = (r: Rosto) => r.l ** 2 * r.nota
  return rostos
    .sort((p, q) => Number(q.nota >= CERTEZA) - Number(p.nota >= CERTEZA) || peso(q) - peso(p))
    .filter((r, i) => i < quantos || (i < 8 && r.nota >= CERTEZA))
    .map((r) => coroaConferida(r, rede.marcar(r), l, a))
}
