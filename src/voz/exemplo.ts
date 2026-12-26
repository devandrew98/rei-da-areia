// Para a pessoa ouvir como a gravação ficou: um pedaço só, ou um pedacinho do sorteio com os efeitos.
import { calar, narrar } from '../efeitos/narrador.ts'
import * as som from '../efeitos/som.ts'
import { chaveDoNome, falas } from '../regras/falas.ts'
import { lerGravacoes } from './gravacoes.ts'
import { tocarPedacos } from './tocar.ts'

/** Toca só uma frase ou um nome, sem efeito nenhum. */
export function ouvirTrecho(chave: string) {
  const som = lerGravacoes().get(chave)
  if (som) void tocarPedacos([{ som, pausa: 0, eco: 0.14 }])
}

let vez = 0
export async function tocarExemplo(nomes: string[]) {
  const minha = ++vez
  calar()
  // Prefere quem já tem o nome gravado, para o exemplo sair completo.
  const gravacoes = lerGravacoes()
  const [a = 'Ana', b = 'Bia'] = [...nomes].sort((x, y) => Number(gravacoes.has(chaveDoNome(y))) - Number(gravacoes.has(chaveDoNome(x))))
  som.girar()
  await narrar(falas.vaga([a, b], 1))
  if (minha !== vez) return
  som.impacto('mar')
  await narrar(falas.nome(b))
}

export function pararExemplo() {
  vez++
  calar()
}
