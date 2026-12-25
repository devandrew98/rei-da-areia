// Ajudantes para transformar ids em nomes na tela.
import { listarNomes } from '../regras/nomes.ts'
import type { Sessao } from '../regras/tipos.ts'

export const nomeDe = (s: Sessao, id: string) => s.jogadores.find((j) => j.id === id)?.nome ?? '?'

/** "Ana e Bia" */
export const nomesDe = (s: Sessao, ids: string[]) => listarNomes(ids.map((id) => nomeDe(s, id)))
