// Sorteio das duplas: embaralha de verdade e escreve as frases do locutor.

/** Número inteiro aleatório de 0 até max-1, sem favorecer ninguém. */
export function sortearNumero(max: number): number {
  // Descarta os valores do fim, que fariam alguns números saírem um pouco mais que os outros.
  const limite = Math.floor(0x100000000 / max) * max
  const caixa = new Uint32Array(1)
  do crypto.getRandomValues(caixa)
  while (caixa[0] >= limite)
  return caixa[0] % max
}

/** Embaralha uma cópia da lista (Fisher-Yates): toda ordem tem a mesma chance. */
export function embaralhar<T>(lista: readonly T[]): T[] {
  const copia = [...lista]
  for (let i = copia.length - 1; i > 0; i--) {
    const j = sortearNumero(i + 1)
    ;[copia[i], copia[j]] = [copia[j], copia[i]]
  }
  return copia
}

const ORDINAIS = [
  'Primeiro', 'Segundo', 'Terceiro', 'Quarto', 'Quinto', 'Sexto', 'Sétimo', 'Oitavo', 'Nono', 'Décimo',
  'Décimo primeiro', 'Décimo segundo', 'Décimo terceiro', 'Décimo quarto', 'Décimo quinto',
  'Décimo sexto', 'Décimo sétimo', 'Décimo oitavo', 'Décimo nono', 'Vigésimo',
]

/** "Primeiro", "Segundo"... e "21º" em diante. */
export const ordinal = (i: number) => ORDINAIS[i] ?? `${i + 1}º`

export interface Vaga {
  /** Onde a pessoa vai parar: campo do sol, campo do mar ou de fora */
  onde: 'sol' | 'mar' | 'fora'
  /** Título curto: "Primeiro a ser sorteado" */
  titulo: string
  /** O que essa pessoa vai fazer: "começa jogando em dupla com Ana" */
  papel: string
}

/**
 * O que o locutor diz para cada posição do sorteio.
 * nomes = nomes já na ordem sorteada; i = posição que está saindo agora.
 */
export function vagaDoSorteio(nomes: string[], i: number): Vaga {
  // Quem começa jogando ganha a frase completa; de fora é mais curto, para o sorteio não se arrastar.
  const titulo = i < 4 ? `${ordinal(i)} a ser sorteado` : `${ordinal(i)} sorteado`
  if (i === 0) return { onde: 'sol', titulo, papel: 'e já começa jogando' }
  if (i === 1) return { onde: 'mar', titulo, papel: `e começa jogando contra ${nomes[0]}` }
  if (i === 2) return { onde: 'sol', titulo, papel: `e começa jogando em dupla com ${nomes[0]}` }
  if (i === 3) return { onde: 'mar', titulo, papel: `e começa jogando em dupla com ${nomes[1]}` }

  // Do quinto em diante, de fora. Posições 4, 6, 8... abrem uma dupla; 5, 7, 9... completam.
  const completaDupla = (i - 4) % 2 === 1
  if (completaDupla) return { onde: 'fora', titulo, papel: `e começa de fora em dupla com ${nomes[i - 1]}` }
  const ultimoSozinho = i === nomes.length - 1
  return { onde: 'fora', titulo, papel: ultimoSozinho ? 'e começa de fora, esperando quem perder' : 'e começa de fora' }
}
