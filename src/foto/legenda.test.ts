// O que vai escrito na foto: noite marcada no app e foto avulsa.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CONFIG_PADRAO, criarSessao, finalizar, pontuar, proximoJogo } from '../regras/jogo.ts'
import type { Lado, Sessao } from '../regras/tipos.ts'
import { legendaAvulsa, legendaDaNoite, partesDaData, textosDaLegenda } from './legenda.ts'

const NATAL = new Date(2026, 11, 25, 20).getTime()

/** Joga uma noite de duplas fixas: cada lado da lista ganha um jogo de lavada. */
function noite(nomes: string[], ganhadores: Lado[]): Sessao {
  const jogadores = nomes.map((nome) => ({ id: nome, nome, ativo: true }))
  let s = criarSessao(jogadores, nomes, { ...CONFIG_PADRAO, modo: 'duplas', turma: 'Futevôlei de sexta' }, NATAL)
  ganhadores.forEach((lado, i) => {
    if (i) s = proximoJogo(s, NATAL)
    for (let p = 0; p < s.config.pontos; p++) s = pontuar(s, lado, NATAL)
  })
  return finalizar(s, false, NATAL)
}

test('noite marcada no app: nomes, vitórias e data saem prontos', () => {
  const l = legendaDaNoite(noite(['João Pedro', 'Edu', 'Bia', 'Gui'], ['sol', 'sol']))
  assert.equal(l.campeoes, 2)
  assert.equal(l.nomes, 'João\u00a0Pedro e\u00a0Bia') // o nome composto não quebra no meio da linha
  assert.equal(l.evento, 'Futevôlei de sexta, 25/12/2026')
  const t = textosDaLegenda(l, 2)
  assert.equal(t.titulo, 'Reis da Arena')
  assert.equal(t.feito, '2 vitórias')
  assert.deepEqual(t.numeros.map((n) => `${n.valor} ${n.rotulo}`), ['2 vitórias', '2 seguidas', '2 jogos na noite'])
  assert.equal(t.ano, '2026')
})

test('a turma toda na foto: os prêmios saem do ranking da noite', () => {
  // três duplas: A e B ganham duas, C e D uma, E e F nenhuma
  const s = noite(['A', 'C', 'B', 'D', 'E', 'F'], ['sol', 'sol', 'mar', 'sol'])
  const l = legendaDaNoite(s)
  assert.equal(l.pessoas, 6)
  const total = Object.values(l.premiacao).reduce((a, b) => a + b)
  assert.equal(total, 6)
  assert.equal(l.premiacao.coroa, 2)
})

test('quem não ganhou nenhum jogo leva a lanterna, não a medalha', () => {
  const l = legendaDaNoite(noite(['A', 'C', 'B', 'D'], ['sol', 'sol']))
  assert.deepEqual(l.premiacao, { coroa: 2, prata: 0, bronze: 0, lanterna: 2 })
})

test('uma vitória só fica no singular', () => {
  const t = textosDaLegenda(legendaDaNoite(noite(['A', 'B', 'C', 'D'], ['mar'])), 2)
  assert.deepEqual(t.numeros.map((n) => `${n.valor} ${n.rotulo}`), ['1 vitória', '1 seguida', '1 jogo na noite'])
})

test('foto avulsa: o texto combina com o número de coroas e não inventa vitórias', () => {
  const l = legendaAvulsa('', NATAL)
  assert.equal(l.evento, 'Futevôlei, 25/12/2026')
  assert.deepEqual([1, 2, 3, 5].map((n) => textosDaLegenda(l, n).nomes), ['Quem manda na arena', 'Dupla campeã', 'Trio campeão', 'Time campeão'])
  assert.deepEqual([1, 2].map((n) => textosDaLegenda(l, n).titulo), ['Rei da Arena', 'Reis da Arena'])
  assert.equal(textosDaLegenda(l, 2).feito, '')
  assert.deepEqual(textosDaLegenda(l, 2).numeros, [])
})

test('foto avulsa: o que a pessoa escrever vale mais que o automático', () => {
  const t = textosDaLegenda({ ...legendaAvulsa('', NATAL), nomes: ' @edu e @bia ', titulo: 'Rainhas da Arena', vitorias: 5 }, 3)
  assert.equal(t.nomes, '@edu e @bia')
  assert.equal(t.titulo, 'Rainhas da Arena')
  assert.equal(t.feito, '5 vitórias')
  assert.deepEqual(t.numeros, [{ rotulo: 'vitórias', valor: '5' }])
})

test('data com dois dígitos', () => {
  assert.deepEqual(partesDaData(new Date(2027, 0, 3, 9).getTime()), { dia: '03', mes: '01', ano: '2027' })
})
