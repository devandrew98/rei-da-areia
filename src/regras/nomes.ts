// Cuida dos nomes digitados: limpa, separa listas coladas do WhatsApp e evita repetidos.

export const TAMANHO_MAXIMO = 16

/**
 * Limpa um nome: tira numeração de lista ("1- ", "02. ", "• "), emojis e espaços sobrando.
 * Números que fazem parte do nome continuam ("Jogador 1", "Dudu 10").
 */
export function limparNome(texto: string): string {
  return texto
    .replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F\u200D\u20E3]/gu, ' ')
    .replace(/^\s*(?:\d{1,2}\s*[-–—.):º°]+\s*|[-–—•*·>]+\s*)+/u, '')
    .replace(/[*_~]+/g, '') // negrito e itálico do WhatsApp
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, TAMANHO_MAXIMO)
    .trim()
}

/** Separa um texto em nomes: uma pessoa por linha, ou separadas por vírgula ou ponto e vírgula. */
export function separarNomes(texto: string): string[] {
  let partes = texto.split(/[\n,;]+/).filter((p) => p.trim())
  // Lista numerada sem pontuação ("1 João / 2 Pedro"): só tira os números se TODAS as linhas têm.
  const numerada = /^\s*\d{1,2}\uFE0F?\u20E3?\s+(?=\p{L})/u
  if (partes.length > 1 && partes.every((p) => numerada.test(p))) partes = partes.map((p) => p.replace(numerada, ''))
  return partes
    .map(limparNome)
    .filter((n) => /[\p{L}\p{N}]/u.test(n))
}

/** Compara nomes sem ligar para maiúsculas e acentos ("João" = "joao"). */
export const mesmoNome = (a: string, b: string) => simplificar(a) === simplificar(b)

/** O nome sem maiúsculas nem acentos. */
export const simplificar = (n: string) => n.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

/** Junta nomes novos a uma lista, separando os repetidos para avisar na tela. */
export function juntarNomes(atuais: string[], novos: string[]): { lista: string[]; repetidos: string[] } {
  const lista = [...atuais]
  const repetidos: string[] = []
  for (const nome of novos) {
    if (lista.some((n) => mesmoNome(n, nome))) repetidos.push(nome)
    else lista.push(nome)
  }
  return { lista, repetidos }
}

/** "Ana e Bia", "Ana, Bia e Caio" */
export function listarNomes(nomes: string[]): string {
  if (nomes.length < 2) return nomes[0] ?? ''
  return `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`
}
