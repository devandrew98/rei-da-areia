// As gravações do locutor. Ficam só neste aparelho, no banco de dados do navegador (IndexedDB),
// e na memória enquanto o app está aberto, para tocar sem espera.
import { useSyncExternalStore } from 'react'

/** Cada frase ou nome gravado, pela chave (veja regras/falas.ts). */
export type Gravacoes = ReadonlyMap<string, Int16Array<ArrayBuffer>>

const BANCO = 'rei-da-areia-voz'
const GAVETA = 'trechos'

let gravacoes: Gravacoes = new Map()
/** Alguém já gravou ou apagou antes de o banco terminar de abrir? O que está na memória é mais novo. */
const mexidas = new Set<string>()
const ouvintes = new Set<() => void>()
function trocar(novas: Gravacoes) {
  gravacoes = novas
  ouvintes.forEach((avisar) => avisar())
}

let banco: Promise<IDBDatabase> | null = null
const abrir = () =>
  (banco ??= new Promise<IDBDatabase>((pronto, falhou) => {
    const pedido = indexedDB.open(BANCO, 1)
    pedido.onupgradeneeded = () => pedido.result.createObjectStore(GAVETA)
    pedido.onsuccess = () => pronto(pedido.result)
    pedido.onerror = () => falhou(pedido.error)
  }).catch((e) => {
    banco = null
    throw e
  }))

/** Faz uma mudança no banco e espera ela estar guardada de verdade. */
async function gravar(mudanca: (gaveta: IDBObjectStore) => void) {
  const b = await abrir()
  await new Promise<void>((pronto, falhou) => {
    const t = b.transaction(GAVETA, 'readwrite')
    mudanca(t.objectStore(GAVETA))
    t.oncomplete = () => pronto()
    t.onerror = t.onabort = () => falhou(t.error)
  })
}

let carregadas: Promise<void> | null = null
/** Traz as gravações guardadas para a memória. Pode chamar quantas vezes quiser: só lê uma vez. */
export const carregarGravacoes = () =>
  (carregadas ??= (async () => {
    try {
      const b = await abrir()
      const guardadas = await new Promise<[string, Int16Array<ArrayBuffer>][]>((pronto, falhou) => {
        const t = b.transaction(GAVETA).objectStore(GAVETA)
        const chaves = t.getAllKeys()
        const valores = t.getAll()
        valores.onsuccess = () => pronto(valores.result.map((v, i) => [String(chaves.result[i]), v]))
        valores.onerror = () => falhou(valores.error)
      })
      const novas = guardadas.filter(([chave]) => !mexidas.has(chave))
      if (novas.length) trocar(new Map([...novas, ...gravacoes]))
    } catch {
      /* navegação anônima: dá para gravar, mas some quando fechar */
    }
  })())

export const lerGravacoes = () => gravacoes

/** Lê as gravações dentro de um componente (redesenha quando mudam). */
export const usarGravacoes = () =>
  useSyncExternalStore(
    (avisar) => {
      ouvintes.add(avisar)
      return () => ouvintes.delete(avisar)
    },
    () => gravacoes,
  )

/** Guarda uma ou mais gravações. Devolve false se o navegador só deixou guardar na memória. */
export async function guardarGravacoes(novas: Iterable<[string, Int16Array<ArrayBuffer>]>): Promise<boolean> {
  const lista = [...novas]
  lista.forEach(([chave]) => mexidas.add(chave))
  trocar(new Map([...gravacoes, ...lista]))
  try {
    await gravar((gaveta) => lista.forEach(([chave, som]) => gaveta.put(som, chave)))
    return true
  } catch {
    return false
  }
}

export async function apagarGravacoes(chaves: string[]) {
  chaves.forEach((chave) => mexidas.add(chave))
  trocar(new Map([...gravacoes].filter(([chave]) => !chaves.includes(chave))))
  await gravar((gaveta) => chaves.forEach((chave) => gaveta.delete(chave))).catch(() => {})
}

/** Pede ao navegador para não apagar as gravações quando faltar espaço. */
export const pedirParaNaoApagar = () => void navigator.storage?.persist?.().catch(() => {})
