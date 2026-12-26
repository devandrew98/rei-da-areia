// Tudo o que o locutor diz. Cada momento tem duas versões: o texto inteiro, para a voz do celular,
// e os pedaços, para a voz gravada, que junta frases prontas com os nomes da turma.
import { simplificar } from './nomes.ts'
import { vagaDoSorteio } from './sorteio.ts'

interface Frase {
  /** O que a pessoa lê ao gravar */
  texto: string
  /** Como falar */
  dica: string
}
const frases = <T extends string>(f: Record<T, Frase>) => f

const SORTEIO = frases({
  abertura: { texto: 'Atenção! Sorteando as duplas!', dica: 'Animado, abrindo o show' },
  primeiro: { texto: 'Primeiro a ser sorteado…', dica: 'Com suspense' },
  segundo: { texto: 'Segundo a ser sorteado…', dica: 'Com suspense' },
  terceiro: { texto: 'Terceiro a ser sorteado…', dica: 'Com suspense' },
  quarto: { texto: 'Quarto a ser sorteado…', dica: 'Com suspense' },
  quinto: { texto: 'Quinto sorteado…', dica: 'Com suspense' },
  sexto: { texto: 'Sexto sorteado…', dica: 'Com suspense' },
  maisUm: { texto: 'Mais um sorteado…', dica: 'Vale do sétimo em diante' },
  jaComeca: { texto: '…e já começa jogando…', dica: 'Como se fosse o meio da frase' },
  contra: { texto: '…e começa jogando contra…', dica: 'O app põe o nome depois' },
  duplaCom: { texto: '…e começa jogando em dupla com…', dica: 'O app põe o nome depois' },
  deFora: { texto: '…e começa de fora…', dica: 'Como se fosse o meio da frase' },
  deForaCom: { texto: '…e começa de fora, em dupla com…', dica: 'O app põe o nome depois' },
  eh: { texto: 'É…', dica: 'Segure o suspense: ééé…' },
  duplasFeitas: { texto: 'Duplas feitas! Bora pro jogo!', dica: 'Bem animado!' },
})
const JOGO = frases({
  vaiA3: { texto: 'Empatou! Agora vai a três!', dica: 'Com emoção!' },
  parOuImpar: { texto: 'Par… ou… ímpar!', dica: 'Devagar, no ritmo da mão' },
  deuPar: { texto: 'Deu par!', dica: 'Bem animado!' },
  deuImpar: { texto: 'Deu ímpar!', dica: 'Bem animado!' },
  vitoria: { texto: 'Vitória de…', dica: 'O app põe os nomes depois' },
  embalados: { texto: 'Ninguém segura essa dupla!', dica: 'Toca a partir de 3 vitórias seguidas' },
})
const FINAL = frases({
  fim: { texto: 'Fim de jogo!', dica: 'Com emoção!' },
  terceiroLugar: { texto: 'Em terceiro lugar…', dica: 'O app põe os nomes depois' },
  segundoLugar: { texto: 'Em segundo lugar…', dica: 'O app põe os nomes depois' },
  suspense: { texto: 'E quem reinou na arena foi…', dica: 'Bem devagar, com suspense' },
  campeoes: { texto: 'Campeões da noite!', dica: 'Com toda a força!' },
})

export const FRASES = { ...SORTEIO, ...JOGO, ...FINAL }
export type ChaveDaFrase = keyof typeof FRASES
export const PARTES: { titulo: string; chaves: ChaveDaFrase[] }[] = [
  { titulo: 'No sorteio', chaves: Object.keys(SORTEIO) as ChaveDaFrase[] },
  { titulo: 'Durante o jogo', chaves: Object.keys(JOGO) as ChaveDaFrase[] },
  { titulo: 'No final', chaves: Object.keys(FINAL) as ChaveDaFrase[] },
]

/** Onde fica guardada a gravação de um nome. "João" e "joao" são a mesma pessoa. */
export const chaveDoNome = (nome: string) => `nome:${simplificar(nome)}`

export interface Fala {
  /** Para a voz do celular */
  texto: string
  /** Velocidade da voz do celular (1 = normal) */
  velocidade?: number
  /** Para a voz gravada: grupos de pedaços que só fazem sentido juntos ("contra…" + nome) */
  grupos: string[][]
  /** O nome que acabou de sair no telão: vai com mais eco de ginásio */
  grito?: boolean
}

/** Os grupos que dá para tocar com o que já foi gravado. Faltou um pedaço? O grupo inteiro fica de fora. */
export const montar = (fala: Fala, tem: (chave: string) => boolean) => fala.grupos.filter((g) => g.every(tem))

const ORDEM: ChaveDaFrase[] = ['primeiro', 'segundo', 'terceiro', 'quarto', 'quinto', 'sexto']

export const falas = {
  abertura: (): Fala => ({ texto: SORTEIO.abertura.texto, velocidade: 1.2, grupos: [['abertura']] }),

  /** O suspense antes de cada nome do sorteio ("nomes" já na ordem sorteada). */
  vaga(nomes: string[], i: number): Fala {
    const { titulo, papel } = vagaDoSorteio(nomes, i)
    const comNome = (frase: ChaveDaFrase, nome: string) => [frase, chaveDoNome(nome)]
    const meio =
      i === 0 ? ['jaComeca']
      : i === 1 ? comNome('contra', nomes[0])
      : i < 4 ? comNome('duplaCom', nomes[i - 2])
      : i % 2 ? comNome('deForaCom', nomes[i - 1])
      : ['deFora']
    return { texto: `${titulo}, ${papel}, é`, velocidade: 1.3, grupos: [[ORDEM[i] ?? 'maisUm'], meio, ['eh']] }
  },

  nome: (nome: string): Fala => ({ texto: `${nome}!`, grupos: [[chaveDoNome(nome)]], grito: true }),

  duplasFeitas: (o: string[]): Fala => ({ texto: `Duplas feitas! ${o[0]} e ${o[2]}, contra ${o[1]} e ${o[3]}!`, grupos: [['duplasFeitas']] }),

  vaiA3: (pontos: number): Fala => ({ texto: `${pontos - 1} a ${pontos - 1}! Vai a três!`, grupos: [['vaiA3']] }),

  parOuImpar: (): Fala => ({ texto: 'Par... ou... ímpar!', velocidade: 1, grupos: [['parOuImpar']] }),

  deu: (total: number, ganhou: string, esperando: string): Fala => ({
    texto: `Deu ${total}! ${total % 2 ? 'Ímpar' : 'Par'}! ${ganhou} joga com ${esperando}!`,
    grupos: [[total % 2 ? 'deuImpar' : 'deuPar'], [chaveDoNome(ganhou)]],
  }),

  vitoria: (nomes: string[], seguidas: number): Fala => ({
    texto: `Vitória de ${nomes.join(' e ')}!${seguidas > 1 ? ` ${seguidas} seguidas!` : ''}`,
    grupos: [['vitoria', ...nomes.map(chaveDoNome)], ...(seguidas > 2 ? [['embalados']] : [])],
  }),

  fimDeJogo: (): Fala => ({ texto: FINAL.fim.texto, grupos: [['fim']] }),

  /** Segundo e terceiro lugares. Se muita gente empatou, os nomes ficam só na tela, para a festa não se arrastar. */
  lugar: (posicao: 2 | 3, nomes: string[], escritos: string): Fala => ({
    texto: `${posicao === 3 ? 'Terceiro' : 'Segundo'} lugar: ${escritos}!`,
    velocidade: 1.25,
    grupos: [[posicao === 3 ? 'terceiroLugar' : 'segundoLugar', ...nomes.slice(0, 4).map(chaveDoNome)]],
  }),

  suspense: (): Fala => ({ texto: 'E quem reinou na arena foi...', grupos: [['suspense']] }),

  campeoes: (nomes: string[], escritos: string, vitorias: string): Fala => ({
    texto: `${escritos}! ${vitorias}!`,
    grupos: [nomes.map(chaveDoNome), ['campeoes']],
    grito: true,
  }),
}
