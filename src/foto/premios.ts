// Quem ganha o quê na foto: coroa para os campeões, medalha de prata, medalha de bronze e a lanterna dos últimos.
// Aqui ficam só as contas (ordem, lugar no corpo e troca entre pessoas); os desenhos estão em desenhos/premios.ts.
import type { Cabeca, LugarDaCoroa } from './procurar.ts'

export type Premio = 'coroa' | 'prata' | 'bronze' | 'lanterna'
export const PREMIOS: Premio[] = ['coroa', 'prata', 'bronze', 'lanterna']

/** Quantas pessoas ganham cada prêmio. */
export type Premiacao = Record<Premio, number>

/** Um prêmio preso na foto. */
export interface PremioNaFoto extends LugarDaCoroa {
  id: number
  tipo: Premio
  /** Em quem está: a posição na lista de rostos. null = solto, fora de qualquer rosto */
  dono: number | null
}

/** Largura de cada prêmio para a mesma cabeça, comparada com a da coroa. */
const LARGURA: Premiacao = { coroa: 1, prata: 0.74, bronze: 0.74, lanterna: 0.58 }

/**
 * Onde o prêmio fica nesta pessoa: coroa e lanterna em cima da cabeça, medalha no pescoço.
 * "proporcao" é a largura da foto dividida pela altura (as posições são frações, e cada lado tem a sua régua).
 */
export function lugarDoPremio(tipo: Premio, r: Cabeca, proporcao: number): LugarDaCoroa {
  const tamanho = r.tamanho * LARGURA[tipo]
  if (tipo === 'coroa') return { u: r.u, v: r.v, tamanho, giro: r.giro }
  if (tipo === 'lanterna') return { u: r.u, v: r.v + r.tamanho * 0.04 * proporcao, tamanho, giro: r.giro * 0.6 }
  // A medalha cai reta, mesmo com a cabeça inclinada.
  return { u: r.queixo.u, v: r.queixo.v + r.tamanho * 0.1 * proporcao, tamanho, giro: 0 }
}

/** Troca o tipo de um prêmio que já está na foto, no mesmo dono (ou no mesmo ponto, se estiver solto). */
export function trocarTipo(p: PremioNaFoto, tipo: Premio, gente: Cabeca[], proporcao: number): PremioNaFoto {
  if (p.dono !== null) return { ...p, tipo, ...lugarDoPremio(tipo, gente[p.dono], proporcao) }
  return { ...p, tipo, tamanho: (p.tamanho / LARGURA[p.tipo]) * LARGURA[tipo] }
}

/** Largura que a coroa teria para este prêmio: serve de régua para prêmios soltos. */
export const reguaDoPremio = (p: PremioNaFoto) => p.tamanho / LARGURA[p.tipo]

/**
 * A fila de prêmios na ordem da foto: campeões primeiro, lanterna no fim, e quem ficou no meio sem nada.
 * Se tem menos gente na foto do que prêmios, os do pódio têm preferência.
 */
export function filaDePremios(p: Premiacao, pessoas: number): (Premio | null)[] {
  const varios = (tipo: Premio) => Array.from({ length: p[tipo] }, () => tipo)
  const podio = [...varios('coroa'), ...varios('prata'), ...varios('bronze')]
  const fim = varios('lanterna')
  const semNada = Array.from({ length: Math.max(0, pessoas - podio.length - fim.length) }, () => null)
  return [...podio, ...semNada, ...fim].slice(0, pessoas)
}

/** Quem está na frente na foto: gente de tamanho parecido com o maior rosto. Quem passa lá no fundo fica de fora. */
export function principais(gente: Cabeca[]): number[] {
  const maior = Math.max(...gente.map((r) => r.tamanho))
  return gente.flatMap((r, i) => (r.tamanho >= maior * 0.5 ? [i] : []))
}

/** A foto é da turma toda? Tem que caber pelo menos o primeiro e o segundo lugar, lado a lado. */
export function ehFotoDaTurma(gente: Cabeca[], p: Premiacao): boolean {
  return p.prata > 0 && gente.length > 2 && principais(gente).length >= p.coroa + p.prata
}

/** Distribui os prêmios pela foto, da esquerda para a direita. "todos" = pódio completo; senão, só as coroas. */
export function distribuir(gente: Cabeca[], p: Premiacao, todos: boolean): { dono: number; tipo: Premio }[] {
  if (!gente.length) return []
  const naFrente = principais(gente)
  // Só os campeões, e a foto não tem gente parecida de sobra? Então valem os rostos mais importantes, que vêm primeiro.
  const quem = todos || naFrente.length > p.coroa ? naFrente : gente.map((_, i) => i).slice(0, p.coroa)
  quem.sort((a, b) => gente[a].u - gente[b].u)
  const fila = todos ? filaDePremios(p, quem.length) : filaDePremios({ ...p, prata: 0, bronze: 0, lanterna: 0 }, quem.length)
  return quem.flatMap((dono, i) => (fila[i] ? [{ dono, tipo: fila[i] }] : []))
}

/**
 * Inverte a ordem dos prêmios: quem estava premiado da esquerda para a direita passa a ser da direita para a esquerda.
 * Vale o que está na foto agora, com tudo o que a pessoa já mudou. Devolve null se não faz diferença (todos com coroa).
 */
export function inverterPremios(premios: PremioNaFoto[], gente: Cabeca[], proporcao: number): Omit<PremioNaFoto, 'id'>[] | null {
  const soltos = premios.filter((p) => p.dono === null)
  if (soltos.length === premios.length) {
    // Ninguém foi achado na foto: cada prêmio fica no lugar, e o que troca é o tipo.
    const fila = [...premios].sort((a, b) => a.u - b.u)
    if (fila.every((p, i) => p.tipo === fila.at(-1 - i)!.tipo)) return null
    return fila.map((p, i) => trocarTipo(p, fila.at(-1 - i)!.tipo, gente, proporcao))
  }
  const quem = [...new Set([...principais(gente), ...premios.flatMap((p) => p.dono ?? [])])].sort((a, b) => gente[a].u - gente[b].u)
  const fila = quem.map((dono) => premios.find((p) => p.dono === dono)?.tipo ?? null)
  if (fila.every((tipo, i) => tipo === fila.at(-1 - i))) return null
  const virados = quem.flatMap((dono, i) => {
    const tipo = fila.at(-1 - i)
    return tipo ? [{ tipo, dono, ...lugarDoPremio(tipo, gente[dono], proporcao) }] : []
  })
  return [...virados, ...soltos]
}

/** Distância entre dois pontos da foto, medida em larguras de foto. */
const longe = (a: { u: number; v: number }, b: { u: number; v: number }, proporcao: number) => Math.hypot(a.u - b.u, (a.v - b.v) / proporcao)

/** O rosto em que o prêmio vai grudar se for solto aqui (o próprio dono também vale), ou null se está longe de todos. */
export function rostoPerto(p: PremioNaFoto, gente: Cabeca[], proporcao: number): number | null {
  let melhor: { i: number; d: number } | null = null
  gente.forEach((r, i) => {
    const d = longe(p, lugarDoPremio(p.tipo, r, proporcao), proporcao)
    if (d < r.tamanho * 0.75 && (!melhor || d < melhor.d)) melhor = { i, d }
  })
  return (melhor as { i: number } | null)?.i ?? null
}

/**
 * Soltou o prêmio: se caiu em outra pessoa, ele se ajeita nela. Se ela já tinha um prêmio, os dois trocam de lugar.
 * No próprio dono fica onde o dedo deixou, para dar para ajustar à vontade.
 */
export function soltarPremio(premios: PremioNaFoto[], id: number, gente: Cabeca[], proporcao: number): PremioNaFoto[] {
  const p = premios.find((x) => x.id === id)
  if (!p) return premios
  const novo = rostoPerto(p, gente, proporcao)
  if (novo === p.dono) return premios
  return premios.map((x) => {
    if (x.id === id) return novo === null ? { ...x, dono: null } : { ...x, dono: novo, ...lugarDoPremio(x.tipo, gente[novo], proporcao) }
    if (novo !== null && p.dono !== null && x.dono === novo) return { ...x, dono: p.dono, ...lugarDoPremio(x.tipo, gente[p.dono], proporcao) }
    return x
  })
}

/** Junta rostos achados numa procura mais caprichada, sem repetir e sem mudar a ordem dos que já estavam. */
export function juntarGente(antes: Cabeca[], novos: Cabeca[], proporcao: number): Cabeca[] {
  const todos = [...antes]
  for (const r of novos) if (!todos.some((o) => longe(o, r, proporcao) < Math.max(o.tamanho, r.tamanho) * 0.6)) todos.push(r)
  return todos.length === antes.length ? antes : todos
}
