// Roda separado da tela (num "worker"): enquanto procura os rostos, os dedos e as animações continuam livres.
import { procurarCoroas } from './procurar.ts'
import { Rede, type Pesos } from './rede.ts'

export type Pedido = { modelos: string } | { id: number; dados: Uint8ClampedArray; l: number; a: number; quantos: number; todos: boolean }

let rede: Promise<Rede> | null = null
let modelos = ''

/** Baixa os pesos (270 KB) e monta a rede uma vez só. Sem internet na hora? Tenta de novo no próximo pedido. */
function prepararRede() {
  rede ??= (async () => {
    const buscar = async (arquivo: string) => {
      const r = await fetch(modelos + arquivo)
      if (!r.ok) throw new Error(`não baixou ${arquivo}`)
      return r
    }
    const pesos = async (nome: string): Promise<Pesos> => {
      const [tabela, bytes] = await Promise.all([buscar(`${nome}-weights_manifest.json`).then((r) => r.json()), buscar(`${nome}.bin`).then((r) => r.arrayBuffer())])
      return { tabela: tabela[0].weights, bytes: new Uint8Array(bytes) }
    }
    return Rede.criar(...(await Promise.all([pesos('tiny_face_detector_model'), pesos('face_landmark_68_tiny_model')])))
  })()
  rede.catch(() => (rede = null))
  return rede
}

addEventListener('message', async ({ data }: MessageEvent<Pedido>) => {
  if ('modelos' in data) {
    modelos = data.modelos
    void prepararRede().catch(() => {})
    return
  }
  try {
    const r = await prepararRede()
    r.abrir(data)
    postMessage({ id: data.id, gente: procurarCoroas(r, data.l, data.a, data.quantos, data.todos) })
  } catch (e) {
    postMessage({ id: data.id, erro: String(e) })
  }
})
