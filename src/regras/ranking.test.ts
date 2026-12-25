// Testes do ranking, dos nomes e do sorteio.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CONFIG_PADRAO, criarSessao, decidirParOuImpar, finalizar, pontuar, proximoJogo } from './jogo.ts'
import { campeoes, duplaDaNoite, empatadosNoTopo, melhoresNoSaldo, podio, ranking } from './ranking.ts'
import { juntarNomes, limparNome, listarNomes, separarNomes } from './nomes.ts'
import { embaralhar, vagaDoSorteio } from './sorteio.ts'
import type { Config, Lado, Sessao } from './tipos.ts'

function noite(quantos: number, config: Partial<Config> = {}): Sessao {
  const jogadores = Array.from({ length: quantos }, (_, i) => {
    const nome = String.fromCharCode(65 + i)
    return { id: nome, nome, ativo: true }
  })
  return criarSessao(jogadores, jogadores.map((j) => j.id), { ...CONFIG_PADRAO, pontos: 3, vaiA3: false, ...config }, 1)
}
const ganhar = (s: Sessao, lado: Lado) => [1, 2, 3].reduce((x) => pontuar(x, lado), s)

test('rodízio conta por pessoa', () => {
  let s = ganhar(noite(5), 'sol') // A e C ganham de B e D
  s = decidirParOuImpar(proximoJogo(s), 'B') // E+B entram
  s = ganhar(s, 'mar') // E e B ganham de A e C
  const v = Object.fromEntries(ranking(s).map((l) => [l.chave, [l.vitorias, l.derrotas]]))
  assert.deepEqual(v, { A: [1, 1], C: [1, 1], B: [1, 1], E: [1, 0], D: [0, 1] })
  assert.equal(empatadosNoTopo(s).length, 4)
  assert.deepEqual(melhoresNoSaldo(s), ['E'], 'E só ganhou, então tem o melhor saldo')
  assert.deepEqual(campeoes({ ...s, campeoesEscolhidos: ['E'] }), ['E'])
})

test('duplas fixas contam por dupla e quem não ganhou também aparece', () => {
  let s = noite(6, { modo: 'duplas' })
  assert.equal(ranking(s).length, 3)
  s = proximoJogo(ganhar(s, 'sol'))
  s = ganhar(s, 'sol')
  const [primeira] = ranking(s)
  assert.deepEqual([primeira.ids, primeira.vitorias], [['A', 'C'], 2])
  assert.deepEqual(campeoes(s), ['A', 'C'])
  assert.equal(ranking(s).length, 3)
})

test('empate divide a posição e o próximo vem logo atrás: 1º, 1º, 2º', () => {
  const s = ganhar(noite(5), 'sol')
  assert.deepEqual(ranking(s).map((l) => l.posicao), [1, 1, 2, 2, 2])
  assert.deepEqual(campeoes(finalizar(s)).sort(), ['A', 'C'])
  assert.deepEqual(duplaDaNoite(s)!.ids, ['A', 'C'])
})

test('pódio: empatados dividem o degrau e quem não ganhou fica de fora', () => {
  let s = noite(6, { modo: 'duplas' })
  s = proximoJogo(ganhar(s, 'sol')) // A+C
  s = proximoJogo(ganhar(s, 'sol')) // A+C
  s = proximoJogo(ganhar(s, 'mar')) // B+D
  const ids = (p: ReturnType<typeof podio>) => p.map((degrau) => degrau.map((l) => l.ids.join('')))
  assert.deepEqual(ids(podio(s)), [['AC'], ['BD']], 'E+F não ganhou nenhuma')
  s = ganhar(s, 'mar')
  assert.deepEqual(ids(podio(s))[0].sort(), ['AC', 'BD'], 'empate em 2 divide o 1º lugar')
  // Desempatando, quem perdeu o título desce para o segundo degrau.
  assert.deepEqual(ids(podio({ ...s, campeoesEscolhidos: ['A', 'C'] })), [['AC'], ['BD']])
})

test('noite sem nenhum jogo terminado não tem campeão', () => {
  assert.deepEqual(campeoes(noite(5)), [])
  assert.equal(duplaDaNoite(noite(5)), null)
})

test('nomes: entende a lista colada do WhatsApp', () => {
  assert.deepEqual(separarNomes('1- João ✅\n2- Pedro 🏐\n3 - Zé da Areia\n4.Ana'), ['João', 'Pedro', 'Zé da Areia', 'Ana'])
  assert.deepEqual(separarNomes('1️⃣ João\n2️⃣ Pedro'), ['João', 'Pedro'])
  assert.deepEqual(separarNomes('1 João\n2 Pedro\n\n3 Caio'), ['João', 'Pedro', 'Caio'])
  assert.deepEqual(separarNomes('• Bia\n- Duda\n*Léo*'), ['Bia', 'Duda', 'Léo'])
  assert.deepEqual(separarNomes('Ana, Bia; Caio'), ['Ana', 'Bia', 'Caio'])
  assert.deepEqual(separarNomes(' , \n  ⚽ '), [])
})

test('nomes: não estraga nome que tem número', () => {
  assert.equal(limparNome('Jogador 1'), 'Jogador 1')
  assert.equal(limparNome('Dudu 10'), 'Dudu 10')
  assert.deepEqual(separarNomes('Jogador 1, Jogador 2'), ['Jogador 1', 'Jogador 2'])
  assert.equal(limparNome('  Maria   Clara  '), 'Maria Clara')
})

test('nomes: avisa repetido sem ligar para acento e maiúscula', () => {
  assert.deepEqual(juntarNomes(['João'], ['joao', 'Caio', 'CAIO']), { lista: ['João', 'Caio'], repetidos: ['joao', 'CAIO'] })
  assert.equal(listarNomes(['Ana', 'Bia', 'Caio']), 'Ana, Bia e Caio')
  assert.equal(listarNomes(['Ana', 'Bia']), 'Ana e Bia')
})

test('sorteio é justo: em 60 mil sorteios de 5, cada um cai em cada lugar ~20% das vezes', () => {
  const vezes = 60000
  const conta = Array.from({ length: 5 }, () => [0, 0, 0, 0, 0])
  for (let i = 0; i < vezes; i++) embaralhar([0, 1, 2, 3, 4]).forEach((quem, onde) => conta[quem][onde]++)
  for (const linha of conta) for (const c of linha) assert.ok(Math.abs(c / vezes - 0.2) < 0.01, `${c / vezes}`)
})

test('frases do sorteio seguem o roteiro pedido', () => {
  const nomes = ['J3', 'J5', 'J2', 'J1', 'J6', 'J4']
  const vagas = nomes.map((_, i) => vagaDoSorteio(nomes, i))
  assert.deepEqual(vagas.map((v) => v.onde), ['sol', 'mar', 'sol', 'mar', 'fora', 'fora'])
  assert.equal(vagas[0].titulo, 'Primeiro a ser sorteado')
  assert.match(vagas[1].papel, /contra J3/)
  assert.match(vagas[2].papel, /dupla com J3/)
  assert.match(vagas[3].papel, /dupla com J5/)
  assert.equal(vagas[4].titulo, 'Quinto sorteado')
  assert.equal(vagas[4].papel, 'e começa de fora')
  assert.match(vagas[5].papel, /de fora em dupla com J6/)
  assert.match(vagaDoSorteio(['a', 'b', 'c', 'd', 'e'], 4).papel, /esperando quem perder/)
})
