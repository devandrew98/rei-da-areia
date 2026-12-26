// As regras do futevôlei da turma. Funções puras: recebem a sessão e devolvem uma sessão nova,
// sem mexer na tela nem no celular. É por isso que dá para testar tudo com "npm test".
import type { Config, Dupla, Grupo, Jogador, Lado, Partida, Resultado, Sessao } from './tipos.ts'

export const CONFIG_PADRAO: Config = {
  modo: 'rodizio',
  pontos: 10,
  vaiA3: true,
  contarDerrotas: false,
  turma: '',
  fimDaQuadra: '',
  foto: true,
}

/** Pontos do desempate ("vai a 3"). */
export const PONTOS_DESEMPATE = 3
export const MINIMO_DE_JOGADORES = 4

export const outroLado = (lado: Lado): Lado => (lado === 'sol' ? 'mar' : 'sol')

/** Identificador curto e único. */
export const novoId = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3)

// ---------------------------------------------------------------------------
// Começo
// ---------------------------------------------------------------------------

/**
 * Transforma a ordem do sorteio em jogo.
 *
 * 1º e 3º formam uma dupla, 2º e 4º formam a outra (o 2º entra "contra" o 1º,
 * o 3º "em dupla" com o 1º, o 4º "em dupla" com o 2º). Do 5º em diante ficam de fora,
 * de dois em dois; se sobrar um, ele espera sozinho.
 */
export function montarPelaOrdem(ordem: string[]): { sol: Dupla; mar: Dupla; fila: Grupo[] } {
  if (ordem.length < MINIMO_DE_JOGADORES) throw new Error('São precisos pelo menos 4 jogadores')
  const [a, b, c, d, ...fora] = ordem
  const fila: Grupo[] = []
  for (let i = 0; i < fora.length; i += 2) fila.push(fora.slice(i, i + 2))
  return { sol: [a, c], mar: [b, d], fila }
}

function novaPartida(numero: number, sol: Dupla, mar: Dupla, reis: Lado | null, agora: number): Partida {
  return {
    numero,
    sol,
    mar,
    placar: { sol: 0, mar: 0 },
    desempate: null,
    saque: null,
    reis,
    comecou: agora,
  }
}

export function criarSessao(jogadores: Jogador[], ordem: string[], config: Config, agora = Date.now()): Sessao {
  const { sol, mar, fila } = montarPelaOrdem(ordem)
  return {
    id: novoId(),
    criadaEm: agora,
    config,
    jogadores,
    fila,
    partida: novaPartida(1, sol, mar, null, agora),
    etapa: 'jogo',
    decisao: null,
    resultados: [],
    terminadaEm: null,
    campeoesEscolhidos: [],
  }
}

// ---------------------------------------------------------------------------
// Placar
// ---------------------------------------------------------------------------

/** O placar que está valendo agora: o do "vai a 3", se já chegou nele, ou o normal. */
export const placarValendo = (p: Partida) => p.desempate ?? p.placar

/** Quantos pontos ganham o jogo neste momento. */
export const metaValendo = (p: Partida, c: Config) => (p.desempate ? PONTOS_DESEMPATE : c.pontos)

/** Falta só um ponto para este lado ganhar? */
export function pontoDoJogo(p: Partida, c: Config, lado: Lado): boolean {
  const falta = metaValendo(p, c) - placarValendo(p)[lado]
  // Com 9 a 8 e "vai a 3" ligado ainda é ponto do jogo para quem tem 9.
  return falta === 1
}

/** Marca um ponto. Se o jogo acabou, já registra a vitória. */
export function pontuar(s: Sessao, lado: Lado, agora = Date.now()): Sessao {
  if (s.etapa !== 'jogo') return s
  const p = s.partida
  const { pontos, vaiA3 } = s.config

  // Já está no "vai a 3": quem fizer 3 primeiro ganha, sem precisar abrir vantagem (3 a 2 vale).
  if (p.desempate) {
    const desempate = { ...p.desempate, [lado]: p.desempate[lado] + 1 }
    const partida = { ...p, desempate, saque: lado }
    return desempate[lado] >= PONTOS_DESEMPATE ? registrarVitoria({ ...s, partida }, lado, agora) : { ...s, partida }
  }

  const placar = { ...p.placar, [lado]: p.placar[lado] + 1 }
  const partida: Partida = { ...p, placar, saque: lado }

  if (placar[lado] >= pontos) return registrarVitoria({ ...s, partida }, lado, agora)

  // Empatou faltando 1 para os dois (9 a 9 no jogo de 10): zera e vai a 3.
  if (vaiA3 && placar.sol === pontos - 1 && placar.mar === pontos - 1) {
    return { ...s, partida: { ...partida, desempate: { sol: 0, mar: 0 } } }
  }
  return { ...s, partida }
}

/** Guarda o resultado da partida atual e vai para a tela de vitória. */
function registrarVitoria(s: Sessao, lado: Lado, agora: number): Sessao {
  const p = s.partida
  const perdeu = outroLado(lado)
  const anterior = s.resultados.at(-1)
  const seguidas = p.reis === lado && anterior ? anterior.seguidas + 1 : 1
  const resultado: Resultado = {
    numero: p.numero,
    vencedores: p[lado],
    perdedores: p[perdeu],
    ladoVencedor: lado,
    placar: [p.placar[lado], p.placar[perdeu]],
    desempate: p.desempate ? [p.desempate[lado], p.desempate[perdeu]] : null,
    comecou: p.comecou,
    terminou: agora,
    seguidas,
  }
  return { ...s, etapa: 'vitoria', resultados: [...s.resultados, resultado] }
}

// ---------------------------------------------------------------------------
// Rodízio: quem ganha fica, quem perde sai
// ---------------------------------------------------------------------------

type Desafiantes =
  | { tipo: 'pronta'; dupla: Dupla; fila: Grupo[] }
  | { tipo: 'parimpar'; esperando: string; candidatos: Dupla; fila: Grupo[] }

/**
 * Descobre quem entra no próximo jogo olhando o começo da fila.
 *
 * Rodízio:
 *  - tem uma dupla esperando → ela entra;
 *  - tem um sozinho e depois outro sozinho → os dois fazem dupla;
 *  - tem um sozinho e depois dois que saíram juntos → par ou ímpar entre esses dois,
 *    e quem perder o par ou ímpar vira o primeiro da fila.
 *
 * Duplas fixas: entra a primeira dupla completa (quem está sem par continua esperando um).
 */
export function escolherDesafiantes(fila: Grupo[], modo: Config['modo']): Desafiantes {
  if (modo === 'duplas') {
    const i = fila.findIndex((g) => g.length === 2)
    if (i < 0) throw new Error('Não há dupla completa esperando')
    return { tipo: 'pronta', dupla: fila[i] as Dupla, fila: fila.filter((_, n) => n !== i) }
  }

  const [primeiro, segundo, ...resto] = fila
  if (!primeiro) throw new Error('Fila vazia')
  if (primeiro.length === 2) return { tipo: 'pronta', dupla: primeiro as Dupla, fila: fila.slice(1) }
  if (!segundo) throw new Error('Falta gente para formar dupla')
  if (segundo.length === 1) return { tipo: 'pronta', dupla: [primeiro[0], segundo[0]], fila: resto }
  return { tipo: 'parimpar', esperando: primeiro[0], candidatos: segundo as Dupla, fila: resto }
}

/** Quem perdeu vai para o fim da fila. É assim que a fila fica antes de escolher os próximos. */
const filaComPerdedores = (s: Sessao): Grupo[] => [...s.fila, [...s.resultados.at(-1)!.perdedores]]

export interface Proximos {
  /** Quem já está garantido no próximo jogo (0, 1 ou 2 ids) */
  ids: string[]
  /**
   * pronta      = os dois já estão definidos
   * parimpar    = falta decidir entre dois que estão na fila (veja "entre")
   * quem-perder = o parceiro sai do par ou ímpar entre os que perderem o jogo atual
   * revanche    = não tem ninguém de fora: as mesmas duplas jogam de novo
   */
  situacao: 'pronta' | 'parimpar' | 'quem-perder' | 'revanche'
  entre?: Dupla
}

/** Quem deve entrar no próximo jogo, só para mostrar "vem aí" na tela. Não muda nada. */
export function preverProximos(s: Sessao): Proximos {
  const fila = s.etapa === 'vitoria' ? filaComPerdedores(s) : s.fila
  if (s.config.modo === 'duplas') {
    const dupla = fila.find((g) => g.length === 2)
    return dupla ? { ids: dupla, situacao: 'pronta' } : { ids: [], situacao: 'revanche' }
  }
  const [primeiro, segundo] = fila
  if (!primeiro) return { ids: [], situacao: 'revanche' }
  if (primeiro.length === 2) return { ids: primeiro, situacao: 'pronta' }
  if (!segundo) return { ids: primeiro, situacao: 'quem-perder' }
  if (segundo.length === 1) return { ids: [primeiro[0], segundo[0]], situacao: 'pronta' }
  return { ids: primeiro, situacao: 'parimpar', entre: segundo as Dupla }
}

/** Coloca os desafiantes na quadra. Quem ganhou continua no mesmo lado. */
function entrarNaQuadra(s: Sessao, desafiantes: Dupla, fila: Grupo[], agora: number): Sessao {
  const ultimo = s.resultados.at(-1)!
  const reis = ultimo.ladoVencedor
  const duplas = { [reis]: ultimo.vencedores, [outroLado(reis)]: desafiantes } as Record<Lado, Dupla>
  return {
    ...s,
    etapa: 'jogo',
    decisao: null,
    fila,
    partida: novaPartida(ultimo.numero + 1, duplas.sol, duplas.mar, reis, agora),
  }
}

/** Sai da tela de vitória: ou começa o próximo jogo, ou para no par ou ímpar. */
export function proximoJogo(s: Sessao, agora = Date.now()): Sessao {
  if (s.etapa !== 'vitoria') return s
  const d = escolherDesafiantes(filaComPerdedores(s), s.config.modo)
  if (d.tipo === 'pronta') return entrarNaQuadra(s, d.dupla, d.fila, agora)
  return { ...s, etapa: 'parimpar', fila: d.fila, decisao: { esperando: d.esperando, candidatos: d.candidatos } }
}

/** Alguém ganhou o par ou ímpar: joga com quem esperava. O outro vira o primeiro da fila. */
export function decidirParOuImpar(s: Sessao, ganhou: string, agora = Date.now()): Sessao {
  if (s.etapa !== 'parimpar' || !s.decisao) return s
  const { esperando, candidatos } = s.decisao
  if (!candidatos.includes(ganhou)) return s
  const sobrou = candidatos[0] === ganhou ? candidatos[1] : candidatos[0]
  return entrarNaQuadra(s, [esperando, ganhou], [[sobrou], ...s.fila], agora)
}

// ---------------------------------------------------------------------------
// Mexer na turma no meio da noite
// ---------------------------------------------------------------------------

/** Todos os ids que estão na quadra agora. */
export const naQuadra = (s: Sessao): string[] => [...s.partida.sol, ...s.partida.mar]

export const ativos = (s: Sessao) => s.jogadores.filter((j) => j.ativo)

/**
 * Dá para mexer em quem joga e quem espera? Só com a bola rolando.
 * Na vitória e no par ou ímpar a fila está "no meio do caminho", então esperamos o próximo jogo.
 */
export const podeMexerNaTurma = (s: Sessao) => s.etapa === 'jogo'

/** Chegou mais gente: entra no fim da fila (completa a dupla de quem estiver sozinho no fim). */
export function adicionarJogador(s: Sessao, nome: string, id = novoId()): Sessao {
  if (!podeMexerNaTurma(s)) return s
  const jogadores = [...s.jogadores, { id, nome, ativo: true }]
  const fila = s.fila.map((g) => [...g])
  // Nas duplas fixas, o novo completa a primeira dupla que estiver sem par.
  const semPar = s.config.modo === 'duplas' ? fila.find((g) => g.length === 1) : undefined
  if (semPar) semPar.push(id)
  else fila.push([id])
  return { ...s, jogadores, fila }
}

export const renomear = (s: Sessao, id: string, nome: string): Sessao => ({
  ...s,
  jogadores: s.jogadores.map((j) => (j.id === id ? { ...j, nome } : j)),
})

/** Tira um id da fila, sem deixar grupo vazio para trás. */
const tirarDaFila = (fila: Grupo[], id: string): Grupo[] =>
  fila.map((g) => g.filter((x) => x !== id)).filter((g) => g.length > 0)

/** Troca dois jogadores de lugar (na quadra, na fila, ou um de cada). */
export function trocarDeLugar(s: Sessao, a: string, b: string): Sessao {
  if (!podeMexerNaTurma(s) || a === b) return s
  const troca = (id: string) => (id === a ? b : id === b ? a : id)
  const partida = { ...s.partida, sol: s.partida.sol.map(troca) as Dupla, mar: s.partida.mar.map(troca) as Dupla }
  // A coroa e as vitórias seguidas são da dupla que ganhou o último jogo: se ela se desfez, a contagem zera.
  const ultimos = s.resultados.at(-1)?.vencedores
  const reis = (['sol', 'mar'] as const).find((l) => ultimos && partida[l].every((id) => ultimos.includes(id))) ?? null
  return { ...s, fila: s.fila.map((g) => g.map(troca)), partida: { ...partida, reis } }
}

/** A fila do jeito que ela vai entrar: dois sozinhos seguidos já aparecem como dupla. Só para mostrar na tela. */
export function filaEmDuplas(s: Sessao): Grupo[] {
  if (s.config.modo === 'duplas') return s.fila
  const grupos: Grupo[] = []
  for (const g of s.fila) {
    const anterior = grupos.at(-1)
    if (g.length === 1 && anterior?.length === 1) grupos[grupos.length - 1] = [anterior[0], g[0]]
    else grupos.push(g)
  }
  return grupos
}

/** Esta pessoa pode ir embora? Precisa sobrar gente para continuar o jogo. */
export function podeSair(s: Sessao, id: string): boolean {
  if (!podeMexerNaTurma(s)) return false
  return !naQuadra(s).includes(id) || s.fila.length > 0
}

/** Alguém foi embora. Se estava jogando, entra no lugar o primeiro da fila. */
export function irEmbora(s: Sessao, id: string): Sessao {
  if (!podeSair(s, id)) return s
  let nova = s
  if (naQuadra(s).includes(id)) {
    // Nas duplas fixas, chama primeiro quem está sem par, para não desmanchar outra dupla.
    const semPar = s.config.modo === 'duplas' ? s.fila.find((g) => g.length === 1) : undefined
    nova = trocarDeLugar(s, id, (semPar ?? s.fila[0])[0])
  }
  return {
    ...nova,
    fila: tirarDaFila(nova.fila, id),
    jogadores: nova.jogadores.map((j) => (j.id === id ? { ...j, ativo: false } : j)),
  }
}

/** Voltou para a areia: entra no fim da fila. */
export function voltarParaTurma(s: Sessao, id: string): Sessao {
  const jogador = s.jogadores.find((j) => j.id === id)
  if (!podeMexerNaTurma(s) || !jogador || jogador.ativo) return s
  const semEle = { ...s, jogadores: s.jogadores.filter((j) => j.id !== id) }
  const comEle = adicionarJogador(semEle, jogador.nome, id)
  // Mantém a ordem original da lista de jogadores.
  return { ...comEle, jogadores: s.jogadores.map((j) => (j.id === id ? { ...j, ativo: true } : j)) }
}

/**
 * Muda as regras no meio da noite. O ranking se ajusta sozinho, porque é sempre
 * recontado a partir dos resultados guardados.
 */
export function mudarRegras(s: Sessao, mudanca: Partial<Config>): Sessao {
  const config = { ...s.config, ...mudanca }
  // Não aceita uma meta que o jogo atual já alcançou.
  const maior = Math.max(s.partida.placar.sol, s.partida.placar.mar)
  if (s.etapa === 'jogo' && config.pontos <= maior) config.pontos = s.config.pontos
  return { ...s, config }
}

/** Refaz as duplas com uma ordem nova, sem perder as vitórias já contadas. O jogo atual recomeça do zero. */
export function sortearDeNovo(s: Sessao, ordem: string[], agora = Date.now()): Sessao {
  if (!podeMexerNaTurma(s)) return s
  const { sol, mar, fila } = montarPelaOrdem(ordem)
  return { ...s, fila, partida: novaPartida(s.partida.numero, sol, mar, null, agora) }
}

// ---------------------------------------------------------------------------
// Fim
// ---------------------------------------------------------------------------

/** O jogo atual já começou e ainda não terminou? */
export const jogoPelaMetade = (s: Sessao) =>
  s.etapa === 'jogo' && (s.partida.placar.sol > 0 || s.partida.placar.mar > 0)

/** Quem está na frente no jogo atual (null = empatado). */
export function quemEstaNaFrente(s: Sessao): Lado | null {
  const p = placarValendo(s.partida)
  return p.sol === p.mar ? null : p.sol > p.mar ? 'sol' : 'mar'
}

/**
 * Finaliza o futevôlei.
 * contarAtual = true dá a vitória do jogo pela metade para quem está na frente
 * (acabou o horário da quadra com 7 a 4, por exemplo).
 */
export function finalizar(s: Sessao, contarAtual = false, agora = Date.now()): Sessao {
  let final = s
  const lider = quemEstaNaFrente(s)
  if (contarAtual && jogoPelaMetade(s) && lider) final = registrarVitoria(s, lider, agora)
  return { ...final, etapa: 'fim', decisao: null, terminadaEm: agora }
}
