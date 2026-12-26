// Transforma as gravações num arquivo de texto, para levar a voz para outro celular ou guardar uma cópia.
import { PARTES } from '../regras/falas.ts'
import type { Gravacoes } from './gravacoes.ts'
import { TAXA } from './tratar.ts'

const TIPO = 'voz do Rei da Arena'
/** Uma frase nunca passa disto: protege de arquivo estragado. */
const MAIOR = TAXA * 12

function paraTexto(som: Int16Array): string {
  const bytes = new Uint8Array(som.buffer, som.byteOffset, som.byteLength)
  let binario = ''
  // Aos poucos: de uma vez só, frase longa estoura o limite do navegador.
  for (let i = 0; i < bytes.length; i += 8192) binario += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(binario)
}

function paraSom(texto: string): Int16Array<ArrayBuffer> {
  const binario = atob(texto)
  const bytes = new Uint8Array(binario.length & ~1)
  for (let i = 0; i < bytes.length; i++) bytes[i] = binario.charCodeAt(i)
  return new Int16Array(bytes.buffer)
}

export const empacotar = (gravacoes: Gravacoes): string =>
  JSON.stringify({ tipo: TIPO, versao: 1, taxa: TAXA, trechos: Object.fromEntries([...gravacoes].map(([chave, som]) => [chave, paraTexto(som)])) })

/** Lê o arquivo. Dá erro se não for uma gravação do app; pedaço que o app não conhece fica de fora. */
export function desempacotar(texto: string): [string, Int16Array<ArrayBuffer>][] {
  const lido = JSON.parse(texto) as { tipo?: string; taxa?: number; trechos?: Record<string, unknown> }
  if (lido.tipo !== TIPO || lido.taxa !== TAXA || typeof lido.trechos !== 'object') throw new Error('não é uma gravação do Rei da Arena')
  const conhecidas = new Set<string>(PARTES.flatMap((p) => p.chaves))
  return Object.entries(lido.trechos ?? {}).flatMap(([chave, valor]) => {
    if (typeof valor !== 'string' || !(conhecidas.has(chave) || chave.startsWith('nome:'))) return []
    const som = paraSom(valor)
    return som.length && som.length <= MAIOR ? [[chave, som] as [string, Int16Array<ArrayBuffer>]] : []
  })
}
