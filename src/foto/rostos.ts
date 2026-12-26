// Acha os rostos na foto para pôr a coroa na cabeça certa.
// Tudo acontece dentro do aparelho: a foto nunca é enviada para lugar nenhum.
import type { LugarDaCoroa } from './procurar.ts'
import type { Pedido } from './rostos.worker.ts'

export type { LugarDaCoroa }

/** Uma coroa presa na foto. */
export interface CoroaNaFoto extends LugarDaCoroa {
  id: number
}

let ajudante: Worker | null = null
let proximo = 1
const esperando = new Map<number, { achou: (c: LugarDaCoroa[]) => void; falhou: (e: Error) => void }>()

/** Liga o detector num canto separado e já deixa os pesos baixados. Não pesa na tela: pode chamar cedo. */
export function prepararDetector(): Worker {
  if (ajudante) return ajudante
  const novo = new Worker(new URL('./rostos.worker.ts', import.meta.url), { type: 'module' })
  novo.onmessage = ({ data }: MessageEvent<{ id: number; coroas?: LugarDaCoroa[]; erro?: string }>) => {
    const quem = esperando.get(data.id)
    esperando.delete(data.id)
    if (data.coroas) quem?.achou(data.coroas)
    else quem?.falhou(new Error(data.erro))
  }
  novo.onerror = () => {
    for (const { falhou } of esperando.values()) falhou(new Error('o detector não abriu'))
    esperando.clear()
    ajudante = null
  }
  novo.postMessage({ modelos: new URL('modelos/', document.baseURI).href } satisfies Pedido)
  return (ajudante = novo)
}

/**
 * Procura os rostos e devolve onde vai cada coroa. Os "quantos" primeiros são os campeões mais prováveis;
 * depois vem quem mais apareceu na foto.
 */
export async function acharCoroas(foto: HTMLCanvasElement, quantos: number): Promise<LugarDaCoroa[]> {
  const detector = prepararDetector()
  const { width: l, height: a } = foto
  const { data: dados } = foto.getContext('2d')!.getImageData(0, 0, l, a)
  const id = proximo++
  return new Promise((achou, falhou) => {
    esperando.set(id, { achou, falhou })
    detector.postMessage({ id, dados, l, a, quantos } satisfies Pedido, [dados.buffer])
  })
}

/** Não achou ninguém (óculos, boné, de costas...): deixa as coroas à mão, no alto da foto. */
export function coroasNoMeio(quantos: number): LugarDaCoroa[] {
  const n = Math.min(quantos, 5)
  return Array.from({ length: n }, (_, i) => ({ u: (i + 1) / (n + 1), v: 0.34, tamanho: Math.min(0.26, 0.8 / n), giro: 0 }))
}
