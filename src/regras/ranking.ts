// Conta vitórias e descobre os campeões. No rodízio a conta é por pessoa; nas duplas fixas, por dupla.
import type { Dupla, Resultado, Sessao } from './tipos.ts'

export interface Linha {
  /** Id do jogador, ou os dois ids juntos quando é dupla */
  chave: string
  /** Um id (rodízio) ou dois (dupla fixa) */
  ids: string[]
  vitorias: number
  derrotas: number
  /** Pontos feitos menos pontos levados */
  saldo: number
  /** Posição no ranking. Quem empata em vitórias divide a posição, e o próximo vem logo depois (1º, 1º, 2º), igual ao pódio. */
  posicao: number
}

/** A mesma dupla tem sempre a mesma chave, não importa a ordem dos nomes. */
export const chaveDaDupla = (d: Dupla) => [...d].sort().join('+')

/** Pontos de cada lado somando o "vai a 3", para o saldo ficar justo. */
function pontosTotais(r: Resultado): [number, number] {
  const [a, b] = r.placar
  return r.desempate ? [a + r.desempate[0], b + r.desempate[1]] : [a, b]
}

function somar(mapa: Map<string, Linha>, chave: string, ids: string[], ganhou: boolean, saldo: number) {
  const linha = mapa.get(chave) ?? { chave, ids, vitorias: 0, derrotas: 0, saldo: 0, posicao: 0 }
  if (ganhou) linha.vitorias++
  else linha.derrotas++
  linha.saldo += saldo
  mapa.set(chave, linha)
}

/** Ordena por vitórias (depois saldo, só para a lista não pular) e numera as posições. */
function ordenar(linhas: Linha[]): Linha[] {
  linhas.sort((a, b) => b.vitorias - a.vitorias || b.saldo - a.saldo || a.derrotas - b.derrotas)
  linhas.forEach((l, i) => {
    const anterior = linhas[i - 1]
    l.posicao = !anterior ? 1 : anterior.vitorias === l.vitorias ? anterior.posicao : anterior.posicao + 1
  })
  return linhas
}

/** Ranking da noite, no jeito de contar que a turma escolheu. */
export function ranking(s: Sessao): Linha[] {
  return s.config.modo === 'duplas' ? rankingDeDuplas(s, true) : rankingIndividual(s)
}

function rankingIndividual(s: Sessao): Linha[] {
  const mapa = new Map<string, Linha>()
  // Todo mundo aparece, mesmo quem ainda não jogou.
  for (const j of s.jogadores)
    mapa.set(j.id, { chave: j.id, ids: [j.id], vitorias: 0, derrotas: 0, saldo: 0, posicao: 0 })
  for (const r of s.resultados) {
    const [fez, levou] = pontosTotais(r)
    for (const id of r.vencedores) somar(mapa, id, [id], true, fez - levou)
    for (const id of r.perdedores) somar(mapa, id, [id], false, levou - fez)
  }
  return ordenar([...mapa.values()])
}

/** Ranking por dupla. No rodízio serve para achar a "dupla da noite". */
export function rankingDeDuplas(s: Sessao, comQuemNaoJogou = false): Linha[] {
  const mapa = new Map<string, Linha>()
  if (comQuemNaoJogou) {
    const atuais = [s.partida.sol, s.partida.mar, ...s.fila.filter((g) => g.length === 2)] as Dupla[]
    for (const d of atuais) {
      const chave = chaveDaDupla(d)
      mapa.set(chave, { chave, ids: [...d], vitorias: 0, derrotas: 0, saldo: 0, posicao: 0 })
    }
  }
  for (const r of s.resultados) {
    const [fez, levou] = pontosTotais(r)
    somar(mapa, chaveDaDupla(r.vencedores), [...r.vencedores], true, fez - levou)
    somar(mapa, chaveDaDupla(r.perdedores), [...r.perdedores], false, levou - fez)
  }
  return ordenar([...mapa.values()])
}

/** Linhas empatadas em 1º lugar (vazio se ninguém ganhou nada ainda). */
export function empatadosNoTopo(s: Sessao): Linha[] {
  const linhas = ranking(s)
  const topo = linhas[0]
  if (!topo || topo.vitorias === 0) return []
  return linhas.filter((l) => l.vitorias === topo.vitorias)
}

/**
 * Os campeões da noite, por id de jogador.
 * Empatou em vitórias, divide o título, a não ser que a turma tenha escolhido desempatar.
 */
export function campeoes(s: Sessao): string[] {
  const topo = empatadosNoTopo(s)
  const escolhidos = topo.filter((l) => l.ids.every((id) => s.campeoesEscolhidos.includes(id)))
  return (escolhidos.length ? escolhidos : topo).flatMap((l) => l.ids)
}

/**
 * Os três degraus do pódio. Quem empatou em vitórias divide o degrau,
 * e quem não ganhou nenhum jogo não sobe.
 */
export function podio(s: Sessao): Linha[][] {
  const linhas = ranking(s).filter((l) => l.vitorias > 0)
  const donos = campeoes(s)
  const primeiro = linhas.filter((l) => l.ids.every((id) => donos.includes(id)))
  const degraus = primeiro.length ? [primeiro] : []
  for (const l of linhas.filter((x) => !primeiro.includes(x))) {
    const ultimo = degraus.at(-1)!
    if (ultimo !== primeiro && ultimo[0].vitorias === l.vitorias) ultimo.push(l)
    else degraus.push([l])
  }
  return degraus.slice(0, 3)
}

/** Quem leva o título se desempatar pelo saldo de pontos (pode continuar empatado). */
export function melhoresNoSaldo(s: Sessao): string[] {
  const topo = empatadosNoTopo(s)
  const melhor = Math.max(...topo.map((l) => l.saldo))
  return topo.filter((l) => l.saldo === melhor).flatMap((l) => l.ids)
}

/** A dupla que mais venceu junta (só faz sentido destacar no rodízio). */
export function duplaDaNoite(s: Sessao): Linha | null {
  const melhor = rankingDeDuplas(s)[0]
  return melhor && melhor.vitorias > 0 ? melhor : null
}

/** Maior sequência de vitórias da noite. */
export function maiorSequencia(s: Sessao): Resultado | null {
  return s.resultados.reduce<Resultado | null>((m, r) => (!m || r.seguidas > m.seguidas ? r : m), null)
}
