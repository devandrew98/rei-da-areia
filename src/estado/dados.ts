// Onde o app guarda tudo: a noite em andamento, o que dá para desfazer, as noites passadas e os ajustes.
// Fica no próprio celular (localStorage). Fechou o navegador sem querer? Volta de onde parou.
import { useSyncExternalStore } from 'react'
import { CONFIG_PADRAO } from '../regras/jogo.ts'
import type { Config, Sessao } from '../regras/tipos.ts'

const CHAVE = 'rei-da-areia:v1'
/** Quantos passos dá para desfazer, e quantos sobrevivem se o app for fechado. */
const PASSOS = 150
const PASSOS_GUARDADOS = 40
const NOITES_GUARDADAS = 60
/** Até quanto tempo depois o app reabre direto onde estava. */
export const RECENTE = 3 * 60 * 60 * 1000

export interface Passo {
  antes: Sessao
  /** O que foi feito, para avisar "Desfeito: ponto de Ana e Bia" */
  oque: string
}

export interface Ajustes {
  sons: boolean
  narrador: boolean
  /** Voz do locutor. null = o app escolhe: a gravada, se tiver */
  voz: 'gravada' | 'celular' | null
}

export interface Dados {
  sessao: Sessao | null
  passos: Passo[]
  /** Noites já finalizadas, da mais nova para a mais antiga */
  noites: Sessao[]
  /** O que foi preenchido na tela de cadastro (volta preenchido na próxima vez) */
  rascunho: { nomes: string[]; config: Config }
  /** Nomes que já jogaram, para sugerir */
  conhecidos: string[]
  ajustes: Ajustes
  mexidoEm: number
}

const VAZIO: Dados = {
  sessao: null,
  passos: [],
  noites: [],
  rascunho: { nomes: [], config: CONFIG_PADRAO },
  conhecidos: [],
  ajustes: { sons: true, narrador: true, voz: null },
  mexidoEm: 0,
}

function carregar(): Dados {
  try {
    const guardado = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as Partial<Dados> | null
    if (!guardado) return VAZIO
    // Noite já finalizada (e guardada no histórico) de horas atrás: o app abre limpo para a próxima.
    if (guardado.sessao?.etapa === 'fim' && Date.now() - (guardado.mexidoEm ?? 0) > RECENTE) Object.assign(guardado, { sessao: null, passos: [] })
    // Junta com o padrão: se uma versão nova do app criar um campo, os dados antigos continuam valendo.
    return {
      ...VAZIO,
      ...guardado,
      ajustes: { ...VAZIO.ajustes, ...guardado.ajustes },
      rascunho: {
        nomes: guardado.rascunho?.nomes ?? [],
        config: { ...CONFIG_PADRAO, ...guardado.rascunho?.config },
      },
    }
  } catch {
    return VAZIO // navegação anônima ou dado estragado: começa do zero em vez de travar
  }
}

let dados = carregar()
const ouvintes = new Set<() => void>()

function gravar() {
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ ...dados, passos: dados.passos.slice(-PASSOS_GUARDADOS) }))
  } catch {
    // Sem espaço: guarda pelo menos a noite atual, que é o que não pode se perder.
    try {
      localStorage.setItem(CHAVE, JSON.stringify({ ...dados, passos: [], noites: dados.noites.slice(0, 5) }))
    } catch {
      /* navegador não deixa guardar: segue funcionando só na memória */
    }
  }
}

function mudar(mudanca: Partial<Dados>) {
  dados = { ...dados, ...mudanca, mexidoEm: Date.now() }
  gravar()
  ouvintes.forEach((avisar) => avisar())
}

const assinar = (avisar: () => void) => {
  ouvintes.add(avisar)
  return () => ouvintes.delete(avisar)
}

/** Lê os dados dentro de um componente (redesenha quando mudam). */
export const usarDados = () => useSyncExternalStore(assinar, () => dados)

/** Lê os dados fora do React (sons, locutor). */
export const lerDados = () => dados

// ---------------------------------------------------------------------------
// Ações
// ---------------------------------------------------------------------------

/** Aplica uma regra do jogo e guarda o passo anterior para poder desfazer. Devolve a sessão nova. */
export function jogar(oque: string, regra: (s: Sessao) => Sessao): Sessao | null {
  const antes = dados.sessao
  if (!antes) return null
  const depois = regra(antes)
  if (depois === antes) return antes
  mudar({ sessao: depois, passos: [...dados.passos, { antes, oque }].slice(-PASSOS) })
  return depois
}

/** Volta um passo. Devolve o que foi desfeito, para mostrar na tela. */
export function desfazer(): string | null {
  const ultimo = dados.passos.at(-1)
  if (!ultimo) return null
  mudar({ sessao: ultimo.antes, passos: dados.passos.slice(0, -1) })
  return ultimo.oque
}

/** Começa uma noite nova. */
export function comecarNoite(sessao: Sessao) {
  const nomes = sessao.jogadores.map((j) => j.nome)
  mudar({
    sessao,
    passos: [],
    conhecidos: [...new Set([...nomes, ...dados.conhecidos])].slice(0, 40),
  })
}

/** Guarda a noite finalizada (ou atualiza, se ela já está guardada). */
export function guardarNoite(sessao: Sessao) {
  const jaTem = dados.noites.some((n) => n.id === sessao.id)
  const noites = jaTem ? dados.noites.map((n) => (n.id === sessao.id ? sessao : n)) : [sessao, ...dados.noites]
  mudar({ noites: noites.slice(0, NOITES_GUARDADAS) })
}

/** Larga a noite atual: volta para o começo. As finalizadas continuam no histórico. */
export const largarNoite = () => mudar({ sessao: null, passos: [] })

export const apagarNoite = (id: string) => mudar({ noites: dados.noites.filter((n) => n.id !== id) })

export const guardarRascunho = (rascunho: Dados['rascunho']) => mudar({ rascunho })

export const esquecerNome = (nome: string) => mudar({ conhecidos: dados.conhecidos.filter((n) => n !== nome) })

export const ajustar = (ajuste: Partial<Ajustes>) => mudar({ ajustes: { ...dados.ajustes, ...ajuste } })
