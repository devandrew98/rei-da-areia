// Tipos do jogo: o "vocabulário" que o resto do app usa.
// Aqui não tem lógica nenhuma, só a forma dos dados.

/** Os dois lados da rede. SOL é o campo amarelo, MAR é o campo azul. */
export type Lado = 'sol' | 'mar'

export interface Jogador {
  id: string
  nome: string
  /** false = foi embora. Continua no ranking, mas não entra mais em jogo. */
  ativo: boolean
}

/** Dois jogadores, guardados pelo id. */
export type Dupla = [string, string]

/**
 * Um pedaço da fila de espera.
 * - 2 ids: saíram (ou foram sorteados) juntos
 * - 1 id: está sozinho, esperando alguém para fazer dupla
 */
export type Grupo = string[]

export interface Config {
  /** rodizio = vitória conta por pessoa; duplas = vitória conta por dupla fixa */
  modo: 'rodizio' | 'duplas'
  /** Quantos pontos ganham o jogo (padrão 10) */
  pontos: number
  /** Empatou faltando 1 ponto para os dois (9 a 9)? Zera e quem fizer 3 primeiro ganha. */
  vaiA3: boolean
  /** Mostrar derrotas no ranking */
  contarDerrotas: boolean
  /** Nome da turma, aparece na foto dos campeões */
  turma: string
  /** Hora em que a quadra acaba, "HH:MM", ou vazio */
  fimDaQuadra: string
  /** Chamar para a foto dos campeões quando finalizar (noites antigas não têm: vale como ligado) */
  foto?: boolean
}

export interface Partida {
  numero: number
  sol: Dupla
  mar: Dupla
  placar: Record<Lado, number>
  /** Só existe quando o jogo "vai a 3" */
  desempate: Record<Lado, number> | null
  /** Quem fez o último ponto: em futevôlei, é quem saca */
  saque: Lado | null
  /** Dupla que ficou na quadra porque ganhou o jogo anterior */
  reis: Lado | null
  comecou: number
}

/** Uma partida terminada, já com vencedor. */
export interface Resultado {
  numero: number
  vencedores: Dupla
  perdedores: Dupla
  ladoVencedor: Lado
  /** Placar de quem venceu e de quem perdeu, nessa ordem */
  placar: [number, number]
  /** Placar do "vai a 3", se teve */
  desempate: [number, number] | null
  comecou: number
  terminou: number
  /** Quantos jogos seguidos a dupla vencedora já ganhou, contando este */
  seguidas: number
}

/** Par ou ímpar entre os dois que perderam: quem ganha joga com quem está esperando. */
export interface Decisao {
  esperando: string
  candidatos: Dupla
}

export interface Sessao {
  id: string
  criadaEm: number
  config: Config
  jogadores: Jogador[]
  /** Quem está de fora, na ordem de entrar */
  fila: Grupo[]
  partida: Partida
  /**
   * jogo    = bola rolando
   * vitoria = acabou um jogo, tela da dupla vencedora
   * parimpar = precisa decidir quem joga com quem está esperando
   * fim     = futevôlei finalizado
   */
  etapa: 'jogo' | 'vitoria' | 'parimpar' | 'fim'
  decisao: Decisao | null
  resultados: Resultado[]
  terminadaEm: number | null
  /** Ids escolhidos como campeões quando houve empate no topo (vazio = todos os empatados) */
  campeoesEscolhidos: string[]
}
