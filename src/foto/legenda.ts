// O que vai escrito na foto dos campeões: sai da noite marcada no app,
// ou começa quase em branco quando a pessoa só quer fazer a foto.
import { nomeDe } from '../componentes/TextoDaDupla.ts'
import { campeoes, empatadosNoTopo, podio, ranking } from '../regras/ranking.ts'
import type { Sessao } from '../regras/tipos.ts'
import type { Premiacao } from './premios.ts'

export interface Legenda {
  /** Quantos ganharam. null = foto avulsa: vale o número de coroas que a pessoa deixar */
  campeoes: number | null
  /** Quantos ganham cada prêmio, quando a turma toda está na foto */
  premiacao: Premiacao
  /** Quanta gente joga na turma (na foto avulsa ninguém sabe: vale o máximo) */
  pessoas: number
  /** null = título automático, conforme quantos ganharam */
  titulo: string | null
  nomes: string
  /** null = não sabe (foto avulsa) */
  vitorias: number | null
  /** Só quando a noite foi marcada no app */
  noite: { seguidas: number; jogos: number } | null
  /** "Futevôlei de quinta, 25/12/2026" */
  evento: string
  quando: number
}

/** "Ana, Bia e Edu", sem deixar um nome composto quebrar no meio da linha. */
function nomesColados(nomes: string[]) {
  const colados = nomes.map((n) => n.replaceAll(' ', '\u00a0'))
  return colados.length < 2 ? (colados[0] ?? '') : `${colados.slice(0, -1).join(', ')} e\u00a0${colados.at(-1)}`
}

/** Dia, mês e ano, com dois dígitos. Feito na mão: o "toLocaleDateString" trava o celular na primeira vez que é usado. */
export function partesDaData(quando: number) {
  const d = new Date(quando)
  const dois = (n: number) => String(n).padStart(2, '0')
  return { dia: dois(d.getDate()), mes: dois(d.getMonth() + 1), ano: String(d.getFullYear()) }
}

function nomeDoEvento(turma: string, quando: number) {
  const { dia, mes, ano } = partesDaData(quando)
  return `${turma || 'Futevôlei'}, ${dia}/${mes}/${ano}`
}

/** Coroa, prata e bronze seguem o pódio. A lanterna vai para quem ficou por último, fora dele. */
function premiacaoDaNoite(s: Sessao): Premiacao {
  const degraus = podio(s).map((d) => d.flatMap((l) => l.ids))
  const resto = ranking(s).filter((l) => !l.ids.some((id) => degraus.flat().includes(id)))
  const ultimos = resto.filter((l) => l.vitorias === resto.at(-1)!.vitorias).flatMap((l) => l.ids)
  return { coroa: degraus[0]?.length ?? 2, prata: degraus[1]?.length ?? 0, bronze: degraus[2]?.length ?? 0, lanterna: ultimos.length }
}

export function legendaDaNoite(s: Sessao): Legenda {
  const donos = campeoes(s)
  const deles = s.resultados.filter((r) => r.vencedores.some((id) => donos.includes(id)))
  return {
    campeoes: donos.length || null,
    premiacao: premiacaoDaNoite(s),
    pessoas: s.jogadores.length,
    titulo: null,
    nomes: nomesColados(donos.map((id) => nomeDe(s, id))),
    vitorias: empatadosNoTopo(s)[0]?.vitorias ?? 0,
    noite: { seguidas: Math.max(0, ...deles.map((r) => r.seguidas)), jogos: s.resultados.length },
    evento: nomeDoEvento(s.config.turma, s.criadaEm),
    quando: s.criadaEm,
  }
}

/** Foto sem ter marcado jogo nenhum. */
export const legendaAvulsa = (turma: string, quando = Date.now()): Legenda => ({
  campeoes: null, premiacao: { coroa: 2, prata: 2, bronze: 2, lanterna: 2 }, pessoas: 14,
  titulo: null, nomes: '', vitorias: null, noite: null, evento: nomeDoEvento(turma, quando), quando,
})

/** Títulos prontos, conforme quantas pessoas ganharam. */
export const titulosPara = (n: number) =>
  n === 1
    ? ['Rei da Arena', 'Rainha da Arena', 'Campeão da Noite', 'Campeã da Noite']
    : ['Reis da Arena', 'Rainhas da Arena', ...(n === 2 ? ['Rei e Rainha da Arena'] : []), 'Campeões da Noite', 'Campeãs da Noite']

/** O que aparece no lugar dos nomes enquanto ninguém escreveu. */
const semNomes = (n: number) => (n === 1 ? 'Quem manda na arena' : n === 2 ? 'Dupla campeã' : n === 3 ? 'Trio campeão' : 'Time campeão')

/** Passa a legenda para os textos que a moldura escreve. */
export function textosDaLegenda(l: Legenda, quantos: number) {
  const { vitorias, noite } = l
  const plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios)
  return {
    titulo: l.titulo ?? titulosPara(quantos)[0],
    nomes: l.nomes.trim() || semNomes(quantos),
    feito: vitorias === null ? '' : `${vitorias} ${plural(vitorias, 'vitória', 'vitórias')}`,
    numeros: [
      ...(vitorias === null ? [] : [{ rotulo: plural(vitorias, 'vitória', 'vitórias'), valor: String(vitorias) }]),
      ...(noite ? [
        { rotulo: plural(noite.seguidas, 'seguida', 'seguidas'), valor: String(noite.seguidas) },
        { rotulo: plural(noite.jogos, 'jogo na noite', 'jogos na noite'), valor: String(noite.jogos) },
      ] : []),
    ],
    evento: l.evento,
    ano: partesDaData(l.quando).ano,
  }
}
