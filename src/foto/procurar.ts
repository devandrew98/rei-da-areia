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

/** Uma pessoa achada na foto: onde vai a coroa dela, e o queixo, que diz onde pendurar a medalha. */
export interface Cabeca extends LugarDaCoroa {
  queixo: { u: number; v: number }
}

const media = (p: Ponto[]): Ponto => ({ x: p.reduce((s, a) => s + a.x, 0) / p.length, y: p.reduce((s, a) => s + a.y, 0) / p.length })

/** Dos 68 pontos do rosto para a posição da coroa: acompanha o tamanho e a inclinação da cabeça. */
export function coroaDoRosto(p: Ponto[], largura: number, altura: number): Cabeca {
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
    queixo: { u: queixo.x / largura, v: queixo.y / altura },
  }
}

/**
 * Confere se os pontos do rosto fazem sentido com a caixa em que ele foi achado.
 * Em rosto pequeno ou tampado eles às vezes saem espremidos; aí a coroa vai pela caixa mesmo.
 */
function coroaConferida(rosto: Rosto, pontos: Ponto[], l: number, a: number): Cabeca {
  const coroa = coroaDoRosto(pontos, l, a)
  const proporcao = (coroa.tamanho * l) / rosto.l
  const altura = (coroa.v * a - rosto.y) / rosto.a
  if (proporcao > 0.78 && proporcao < 1.6 && altura < 0.36) return coroa
  return { u: (rosto.x + rosto.l / 2) / l, v: (rosto.y - rosto.a * 0.14) / a, tamanho: (rosto.l * 1.02) / l, giro: 0, queixo: { u: (rosto.x + rosto.l / 2) / l, v: (rosto.y + rosto.a * 0.97) / a } }
}

/** Um rosto e em quantas passadas ele apareceu. Rosto de verdade costuma aparecer em mais de uma. */
interface Visto extends Rosto {
  vezes: number
  ultima: number
}

const meio = (r: Rosto): Ponto => ({ x: r.x + r.l / 2, y: r.y + r.a / 2 })

/** O mesmo rosto visto em duas passadas conta uma vez só: fica a posição de maior certeza. */
function juntar(vistos: Visto[], novos: Rosto[], passada: number) {
  for (const r of novos) {
    const o = vistos.find((v) => Math.hypot(meio(r).x - meio(v).x, meio(r).y - meio(v).y) < Math.max(r.l, v.l) * 0.5)
    if (!o) {
      vistos.push({ ...r, vezes: 1, ultima: passada })
      continue
    }
    if (o.ultima !== passada) o.vezes++
    o.ultima = passada
    if (r.nota > o.nota) Object.assign(o, r)
  }
}

/** Quanto da caixa menor está coberto pela outra (0 a 1). */
function coberto(p: Rosto, q: Rosto) {
  const l = Math.min(p.x + p.l, q.x + q.l) - Math.max(p.x, q.x)
  const a = Math.min(p.y + p.a, q.y + q.a) - Math.max(p.y, q.y)
  return l > 0 && a > 0 ? (l * a) / Math.min(p.l * p.a, q.l * q.a) : 0
}

/**
 * Parece rosto, mas não é. Os dois enganos que a rede mais comete: a mão ou a camisa logo abaixo
 * de um rosto de verdade, e o borrão entre duas pessoas coladas.
 */
function engano(r: Visto, vistos: Visto[]) {
  const melhores = vistos.filter((o) => o !== r && (o.vezes > r.vezes || (o.vezes === r.vezes && o.nota > r.nota)))
  const logoAbaixo = melhores.some((o) => {
    const dx = Math.abs(meio(r).x - meio(o).x) / o.l
    const dy = (meio(r).y - meio(o).y) / o.l
    return dx < 0.6 && dy > 0.5 && dy < (r.vezes > 1 ? 1.25 : 1.6)
  })
  // Rosto colado no outro também encosta na caixa do vizinho; por isso só conta se foi visto uma vez e o vizinho, mais.
  const emCima = melhores.filter((o) => coberto(r, o) > 0.15)
  return logoAbaixo || emCima.length > 1 || (r.vezes === 1 && emCima.some((o) => o.vezes > 1))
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
/** Já achou os campeões? Só continua olhando se for terminar dentro deste tempo (ms): celular rápido vê a turma toda de uma vez. */
const SOBRA = 350
/** Cada passada demora umas tantas vezes mais que a anterior. */
const CRESCE = 2.6

/**
 * Procura os rostos (a foto já tem que estar aberta na rede). Com pressa, para assim que achar "quantos";
 * com calma ("todos"), faz todas as passadas e devolve só quem é rosto com certeza.
 * A lista vem do mais importante para o menos: primeiro os certos e maiores (quem está na frente).
 */
export function procurarCoroas(rede: Pick<Rede, 'procurar' | 'marcar'>, l: number, a: number, quantos: number, todos = false, relogio = () => performance.now()): Cabeca[] {
  const inicio = relogio()
  const vistos: Visto[] = []
  const bons = () => vistos.filter((r) => !engano(r, vistos))
  for (const [i, { maior, minimo }] of PASSADAS.entries()) {
    // Ampliar além do tamanho da foto não mostra nada novo.
    if (vistos.length && maior > Math.max(l, a) * 1.3) break
    const comeco = relogio()
    juntar(vistos, rede.procurar(maior, minimo), i)
    const agora = relogio()
    if (agora - inicio > PACIENCIA) break
    const achou = !todos && bons().filter((r) => r.nota >= CERTEZA).length >= quantos
    if (achou && agora - inicio + (agora - comeco) * CRESCE > SOBRA) break
  }
  const peso = (r: Rosto) => r.l ** 2 * r.nota
  return bons()
    .sort((p, q) => Number(q.nota >= CERTEZA) - Number(p.nota >= CERTEZA) || peso(q) - peso(p))
    .filter((r, i) => (r.nota >= CERTEZA || r.vezes > 1 ? i < 14 : !todos && i < quantos))
    .map((r) => coroaConferida(r, rede.marcar(r), l, a))
}
