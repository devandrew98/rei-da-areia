// Testes das regras do jogo. Rodar: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  CONFIG_PADRAO, adicionarJogador, ativos, criarSessao, decidirParOuImpar, filaEmDuplas, finalizar, irEmbora, montarPelaOrdem,
  mudarRegras, naQuadra, podeSair, pontoDoJogo, pontuar, preverProximos, proximoJogo, quemEstaNaFrente,
  sortearDeNovo, trocarDeLugar, voltarParaTurma,
} from './jogo.ts'
import type { Config, Lado, Sessao } from './tipos.ts'

/** Cria uma noite com jogadores A, B, C... na ordem do sorteio. */
function noite(quantos: number, config: Partial<Config> = {}): Sessao {
  const jogadores = Array.from({ length: quantos }, (_, i) => {
    const nome = String.fromCharCode(65 + i)
    return { id: nome, nome, ativo: true }
  })
  return criarSessao(jogadores, jogadores.map((j) => j.id), { ...CONFIG_PADRAO, ...config }, 1000)
}

const marcar = (s: Sessao, sequencia: string) =>
  [...sequencia].reduce((x, c) => pontuar(x, c === 's' ? 'sol' : 'mar', 2000), s)

/** Faz um lado ganhar de lavada. */
const ganhar = (s: Sessao, lado: Lado) => marcar(s, (lado === 'sol' ? 's' : 'm').repeat(s.config.pontos))

test('sorteio de 6: 1º com 3º, 2º com 4º, 5º e 6º de fora', () => {
  assert.deepEqual(montarPelaOrdem(['3', '5', '2', '1', '6', '4']), {
    sol: ['3', '2'], mar: ['5', '1'], fila: [['6', '4']],
  })
})

test('sorteio de 5 e de 7: quem sobra espera sozinho', () => {
  assert.deepEqual(montarPelaOrdem(['a', 'b', 'c', 'd', 'e']).fila, [['e']])
  assert.deepEqual(montarPelaOrdem(['a', 'b', 'c', 'd', 'e', 'f', 'g']).fila, [['e', 'f'], ['g']])
  assert.throws(() => montarPelaOrdem(['a', 'b', 'c']))
})

test('quem faz 10 primeiro ganha', () => {
  let s = marcar(noite(5), 's'.repeat(9) + 'm'.repeat(8))
  assert.equal(s.etapa, 'jogo')
  assert.equal(pontoDoJogo(s.partida, s.config, 'sol'), true)
  assert.equal(pontoDoJogo(s.partida, s.config, 'mar'), false)
  s = marcar(s, 's')
  assert.equal(s.etapa, 'vitoria')
  assert.deepEqual(s.resultados[0].placar, [10, 8])
  assert.deepEqual(s.resultados[0].vencedores, ['A', 'C'])
})

test('empatou 9 a 9: zera, vai a 3, e 3 a 2 ganha', () => {
  let s = marcar(noite(5), 'sm'.repeat(9))
  assert.deepEqual(s.partida.placar, { sol: 9, mar: 9 })
  assert.deepEqual(s.partida.desempate, { sol: 0, mar: 0 })
  s = marcar(s, 'smsmm') // 1x0, 1x1, 2x1, 2x2, 2x3
  assert.equal(s.etapa, 'vitoria')
  assert.deepEqual(s.resultados[0].vencedores, ['B', 'D'])
  assert.deepEqual(s.resultados[0].placar, [9, 9])
  assert.deepEqual(s.resultados[0].desempate, [3, 2])
})

test('vai a 3 funciona em qualquer meta e pode ser desligado', () => {
  for (const pontos of [7, 10, 12, 15, 20]) {
    const s = marcar(noite(4, { pontos }), 'sm'.repeat(pontos - 1))
    assert.deepEqual(s.partida.desempate, { sol: 0, mar: 0 }, `meta ${pontos}`)
  }
  const direto = marcar(noite(4, { vaiA3: false }), 'sm'.repeat(9))
  assert.equal(direto.partida.desempate, null)
  assert.equal(marcar(direto, 's').etapa, 'vitoria')
})

test('rodízio de 5: perdedores tiram par ou ímpar e quem perde é o próximo a entrar', () => {
  let s = noite(5) // A+C x B+D, E de fora
  assert.deepEqual(preverProximos(s), { ids: ['E'], situacao: 'quem-perder' })
  s = proximoJogo(ganhar(s, 'sol'))
  assert.equal(s.etapa, 'parimpar')
  assert.deepEqual(s.decisao, { esperando: 'E', candidatos: ['B', 'D'] })

  s = decidirParOuImpar(s, 'D')
  assert.equal(s.etapa, 'jogo')
  assert.deepEqual(s.partida.sol, ['A', 'C'], 'quem ganhou fica no mesmo lado')
  assert.deepEqual(s.partida.mar, ['E', 'D'])
  assert.deepEqual(s.fila, [['B']])
  assert.equal(s.partida.reis, 'sol')

  // Agora os reis caem: A e C tiram par ou ímpar para jogar com B.
  s = proximoJogo(ganhar(s, 'mar'))
  assert.deepEqual(s.decisao, { esperando: 'B', candidatos: ['A', 'C'] })
  s = decidirParOuImpar(s, 'A')
  assert.deepEqual(s.partida.mar, ['E', 'D'])
  assert.deepEqual(s.partida.sol, ['B', 'A'])
  assert.deepEqual(s.fila, [['C']])
})

test('6 pessoas: a dupla de fora entra inteira, sem par ou ímpar', () => {
  let s = noite(6)
  assert.deepEqual(preverProximos(s), { ids: ['E', 'F'], situacao: 'pronta' })
  s = proximoJogo(ganhar(s, 'mar'))
  assert.equal(s.etapa, 'jogo')
  assert.deepEqual(s.partida.mar, ['B', 'D'])
  assert.deepEqual(s.partida.sol, ['E', 'F'])
  assert.deepEqual(s.fila, [['A', 'C']])
})

test('7 pessoas: o sozinho junta com um dos que perderam antes', () => {
  let s = noite(7) // fila: [E F] [G]
  s = proximoJogo(ganhar(s, 'sol')) // entram E e F; fila [G] [B D]
  assert.deepEqual(s.partida.mar, ['E', 'F'])
  assert.deepEqual(preverProximos(s), { ids: ['G'], situacao: 'parimpar', entre: ['B', 'D'] })
  s = proximoJogo(ganhar(s, 'sol'))
  assert.deepEqual(s.decisao, { esperando: 'G', candidatos: ['B', 'D'] })
  s = decidirParOuImpar(s, 'B')
  assert.deepEqual(s.fila, [['D'], ['E', 'F']])
})

test('4 pessoas: não tem ninguém de fora, então é revanche', () => {
  const s = noite(4)
  assert.equal(preverProximos(s).situacao, 'revanche')
  const depois = proximoJogo(ganhar(s, 'sol'))
  assert.deepEqual([depois.partida.sol, depois.partida.mar], [['A', 'C'], ['B', 'D']])
})

test('conta vitórias seguidas de quem fica na quadra', () => {
  let s = noite(6)
  for (let i = 0; i < 3; i++) s = proximoJogo(ganhar(s, 'sol'))
  assert.deepEqual(s.resultados.map((r) => r.seguidas), [1, 2, 3])
  s = proximoJogo(ganhar(s, 'mar'))
  assert.equal(s.resultados.at(-1)!.seguidas, 1)
})

test('ponto fora de hora não faz nada', () => {
  const s = ganhar(noite(5), 'sol')
  assert.equal(pontuar(s, 'mar'), s)
  assert.equal(decidirParOuImpar(s, 'A'), s)
  assert.equal(proximoJogo(noite(5)).partida.numero, 1)
})

test('quem chega depois entra no fim da fila', () => {
  let s = adicionarJogador(noite(5), 'Novo', 'N')
  assert.deepEqual(s.fila, [['E'], ['N']])
  assert.deepEqual(preverProximos(s), { ids: ['E', 'N'], situacao: 'pronta' })
  s = proximoJogo(ganhar(s, 'sol'))
  assert.deepEqual(s.partida.mar, ['E', 'N'])
  assert.deepEqual(s.fila, [['B', 'D']])
})

test('quem vai embora jogando é trocado pelo primeiro da fila; com 4 não dá para sair', () => {
  const s = irEmbora(noite(5), 'A')
  assert.deepEqual(s.partida.sol, ['E', 'C'])
  assert.deepEqual(s.fila, [])
  assert.equal(s.jogadores.find((j) => j.id === 'A')!.ativo, false)
  assert.equal(podeSair(s, 'B'), false)
  assert.equal(irEmbora(s, 'B'), s)
  const voltou = voltarParaTurma(s, 'A')
  assert.deepEqual(voltou.fila, [['A']])
  assert.deepEqual(voltou.jogadores.map((j) => j.id), ['A', 'B', 'C', 'D', 'E'])
})

test('duplas fixas: a dupla nunca se separa e o novo completa quem está sem par', () => {
  let s = noite(6, { modo: 'duplas' })
  s = adicionarJogador(s, 'X', 'X')
  assert.deepEqual(s.fila, [['E', 'F'], ['X']])
  s = proximoJogo(ganhar(s, 'sol'))
  assert.deepEqual(s.partida.mar, ['E', 'F'])
  assert.deepEqual(s.fila, [['X'], ['B', 'D']])
  s = proximoJogo(ganhar(s, 'sol')) // X está sem par: entra a dupla completa
  assert.deepEqual(s.partida.mar, ['B', 'D'])
  s = adicionarJogador(s, 'Y', 'Y')
  assert.deepEqual(s.fila[0], ['X', 'Y'])
  // Sai alguém de uma dupla: quem está sem par entra antes de desmanchar outra dupla.
  s = adicionarJogador(s, 'Z', 'Z')
  s = irEmbora(s, 'A')
  assert.deepEqual(s.partida.sol, ['Z', 'C'])
})

test('trocar de lugar funciona entre quadra e fila', () => {
  const s = trocarDeLugar(noite(5), 'A', 'E')
  assert.deepEqual(s.partida.sol, ['E', 'C'])
  assert.deepEqual(s.fila, [['A']])
})

test('trocar alguém da dupla que está ganhando zera as seguidas; desfazer a troca devolve', () => {
  const s = proximoJogo(ganhar(noite(6), 'sol')) // A e C ganharam, entram E e F
  assert.equal(s.partida.reis, 'sol')
  const mudou = trocarDeLugar(s, 'A', 'B')
  assert.equal(mudou.partida.reis, null)
  assert.equal(ganhar(mudou, 'sol').resultados.at(-1)!.seguidas, 1)
  assert.equal(trocarDeLugar(mudou, 'A', 'B').partida.reis, 'sol')
  assert.equal(ganhar(s, 'sol').resultados.at(-1)!.seguidas, 2)
})

test('fila na tela: sozinhos seguidos aparecem juntos, na ordem em que vão entrar', () => {
  let s = noite(5)
  for (const n of ['F', 'G', 'H']) s = adicionarJogador(s, n, n)
  assert.deepEqual(filaEmDuplas(s), [['E', 'F'], ['G', 'H']])
  assert.deepEqual(preverProximos(s).ids, filaEmDuplas(s)[0])
  assert.deepEqual(filaEmDuplas(noite(7)), [['E', 'F'], ['G']])
})

test('mudar as regras no meio não estraga o jogo atual', () => {
  const s = marcar(noite(5), 's'.repeat(8))
  assert.equal(mudarRegras(s, { pontos: 7 }).config.pontos, 10, 'não aceita meta já alcançada')
  assert.equal(mudarRegras(s, { pontos: 15 }).config.pontos, 15)
  assert.equal(mudarRegras(s, { contarDerrotas: true }).config.contarDerrotas, true)
})

test('sortear de novo mantém as vitórias', () => {
  let s = proximoJogo(ganhar(noite(6), 'sol'))
  s = sortearDeNovo(marcar(s, 'ss'), ['F', 'E', 'D', 'C', 'B', 'A'])
  assert.deepEqual(s.partida.sol, ['F', 'D'])
  assert.deepEqual(s.partida.placar, { sol: 0, mar: 0 })
  assert.equal(s.partida.numero, 2)
  assert.equal(s.resultados.length, 1)
})

test('finalizar com jogo pela metade: pode contar para quem está na frente, ou não', () => {
  const s = marcar(proximoJogo(ganhar(noite(6), 'sol')), 'ssmm' + 'm')
  assert.equal(quemEstaNaFrente(s), 'mar')
  assert.equal(finalizar(s, false).resultados.length, 1)
  const contando = finalizar(s, true)
  assert.equal(contando.resultados.length, 2)
  assert.deepEqual(contando.resultados[1].vencedores, ['E', 'F'])
  assert.equal(contando.etapa, 'fim')
  // Empatado em 3 a 3: não tem para quem contar.
  const empatado = marcar(s, 's')
  assert.equal(quemEstaNaFrente(empatado), null)
  assert.equal(finalizar(empatado, true).resultados.length, 1)
})

// ---------------------------------------------------------------------------
// Noites inteiras no aleatório: muita combinação que ninguém lembraria de testar na mão
// ---------------------------------------------------------------------------

/** Gerador com semente: se falhar, falha sempre igual e dá para investigar. */
function dado(semente: number) {
  let x = semente
  return () => {
    x = (x * 1664525 + 1013904223) >>> 0
    return x / 0x100000000
  }
}

/** Todo jogador ativo está em exatamente um lugar, e ninguém que saiu ficou para trás. */
function conferirLugares(s: Sessao, contexto: string) {
  const emAlgumLugar = [
    ...naQuadra(s),
    ...s.fila.flat(),
    ...(s.decisao ? [s.decisao.esperando, ...s.decisao.candidatos] : []),
  ]
  // No par ou ímpar, os dois lados da última partida ainda estão na ficha dela; conta só os que ficam.
  const lista = s.decisao
    ? [...s.resultados.at(-1)!.vencedores, ...s.fila.flat(), s.decisao.esperando, ...s.decisao.candidatos]
    : emAlgumLugar
  assert.equal(new Set(lista).size, lista.length, `${contexto}: alguém repetido em ${lista}`)
  assert.deepEqual([...lista].sort(), ativos(s).map((j) => j.id).sort(), `${contexto}: faltou ou sobrou gente`)
  assert.ok(s.fila.every((g) => g.length === 1 || g.length === 2), `${contexto}: grupo com tamanho errado`)
}

test('200 noites de rodízio, de 4 a 13 pessoas: ninguém some e ninguém é esquecido', () => {
  for (let n = 4; n <= 13; n++) {
    for (let semente = 1; semente <= 20; semente++) {
      const sorte = dado(semente * 97 + n)
      let s = noite(n, { pontos: 3, vaiA3: false })
      const esperando = new Map<string, number>()
      for (let jogo = 0; jogo < 40; jogo++) {
        s = ganhar(s, sorte() < 0.5 ? 'sol' : 'mar')
        s = proximoJogo(s)
        conferirLugares(s, `n=${n} semente=${semente} jogo=${jogo}`)
        if (s.etapa === 'parimpar') s = decidirParOuImpar(s, s.decisao!.candidatos[sorte() < 0.5 ? 0 : 1])
        conferirLugares(s, `n=${n} semente=${semente} jogo=${jogo} (depois)`)

        // Quem venceu continua na quadra, do mesmo lado
        const ultimo = s.resultados.at(-1)!
        assert.deepEqual(s.partida[ultimo.ladoVencedor], ultimo.vencedores)

        // Ninguém pode esperar mais do que uma volta inteira da fila
        for (const j of s.jogadores) {
          const jogando = naQuadra(s).includes(j.id)
          esperando.set(j.id, jogando ? 0 : (esperando.get(j.id) ?? 0) + 1)
          assert.ok(esperando.get(j.id)! <= Math.ceil((n - 4) / 2) + 1, `n=${n}: ${j.id} esperou demais`)
        }
      }
      const vitorias = s.resultados.length * 2
      assert.equal(s.resultados.flatMap((r) => r.vencedores).length, vitorias)
    }
  }
})

test('noites bagunçadas: gente chegando, saindo, voltando e trocando no meio', () => {
  for (const modo of ['rodizio', 'duplas'] as const) {
    for (let semente = 1; semente <= 60; semente++) {
      const sorte = dado(semente * 31 + 7)
      let s = noite(4 + (semente % 6), { pontos: 3, modo })
      for (let passo = 0; passo < 150; passo++) {
        const onde = `${modo} semente=${semente} passo=${passo}`
        const r = sorte()
        const alguem = s.jogadores[Math.floor(sorte() * s.jogadores.length)]
        if (s.etapa === 'vitoria') s = proximoJogo(s)
        else if (s.etapa === 'parimpar') s = decidirParOuImpar(s, s.decisao!.candidatos[r < 0.5 ? 0 : 1])
        else if (r < 0.04 && s.jogadores.length < 20) s = adicionarJogador(s, `N${passo}`, `N${passo}`)
        else if (r < 0.08 && alguem.ativo) s = irEmbora(s, alguem.id)
        else if (r < 0.11 && !alguem.ativo) s = voltarParaTurma(s, alguem.id)
        else if (r < 0.14) {
          const [a, b] = [alguem, s.jogadores[Math.floor(sorte() * s.jogadores.length)]]
          if (a.ativo && b.ativo) s = trocarDeLugar(s, a.id, b.id)
        } else s = pontuar(s, sorte() < 0.5 ? 'sol' : 'mar')
        if (s.etapa !== 'vitoria') conferirLugares(s, onde)
        assert.ok(preverProximos(s), onde)
      }
    }
  }
})
