// O que o locutor diz em cada momento, com a voz gravada completa ou pela metade.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FRASES, PARTES, chaveDoNome, falas, montar } from './falas.ts'

const TURMA = ['João', 'Bia', 'Caio', 'Duda', 'Edu', 'Fê', 'Gabi']
/** Junta os pedaços como a pessoa ouviria, com tudo gravado menos o que for dito. */
const ouvir = (fala: Parameters<typeof montar>[0], semVoz: string[] = []) =>
  montar(fala, (c) => !semVoz.includes(c)).map((g) => g.map((c) => (c in FRASES ? FRASES[c as keyof typeof FRASES].texto : c)).join(' ')).join(' ')

test('sorteio: a frase junta a posição, com quem joga e o suspense', () => {
  assert.equal(ouvir(falas.vaga(TURMA, 0)), 'Primeiro a ser sorteado… …e já começa jogando… É…')
  assert.equal(ouvir(falas.vaga(TURMA, 1)), 'Segundo a ser sorteado… …e começa jogando contra… nome:joao É…')
  assert.equal(ouvir(falas.vaga(TURMA, 2)), 'Terceiro a ser sorteado… …e começa jogando em dupla com… nome:joao É…')
  assert.equal(ouvir(falas.vaga(TURMA, 3)), 'Quarto a ser sorteado… …e começa jogando em dupla com… nome:bia É…')
  assert.equal(ouvir(falas.vaga(TURMA, 4)), 'Quinto sorteado… …e começa de fora… É…')
  assert.equal(ouvir(falas.vaga(TURMA, 5)), 'Sexto sorteado… …e começa de fora, em dupla com… nome:edu É…')
  assert.equal(ouvir(falas.vaga(TURMA, 6)), 'Mais um sorteado… …e começa de fora… É…')
})

test('nome que ninguém gravou: a frase pula o "contra…" em vez de ficar pela metade', () => {
  assert.equal(ouvir(falas.vaga(TURMA, 1), ['nome:joao']), 'Segundo a ser sorteado… É…')
  assert.equal(ouvir(falas.vitoria(['Bia', 'João'], 4), ['nome:joao']), 'Ninguém segura essa dupla!')
  assert.equal(ouvir(falas.nome('Fê'), ['nome:fe']), '')
})

test('a voz do celular continua dizendo a frase completa', () => {
  assert.equal(falas.vaga(TURMA, 1).texto, 'Segundo a ser sorteado, e começa jogando contra João, é')
  assert.equal(falas.vitoria(['Bia', 'João'], 2).texto, 'Vitória de Bia e João! 2 seguidas!')
  assert.equal(falas.vaiA3(10).texto, '9 a 9! Vai a três!')
})

test('todo pedaço usado nas falas existe na lista de frases para gravar', () => {
  const todas = [
    falas.abertura(), ...TURMA.map((_, i) => falas.vaga(TURMA, i)), falas.duplasFeitas(TURMA), falas.vaiA3(10), falas.parOuImpar(),
    falas.deu(3, 'Bia', 'Edu'), falas.deu(4, 'Bia', 'Edu'), falas.vitoria(['Bia', 'Edu'], 3), falas.fimDeJogo(),
    falas.lugar(3, ['Bia'], 'Bia'), falas.lugar(2, ['Edu'], 'Edu'), falas.suspense(), falas.campeoes(['Bia'], 'Bia', '4 vitórias'),
  ].flatMap((f) => f.grupos.flat())
  const paraGravar = PARTES.flatMap((p) => p.chaves)
  assert.deepEqual(todas.filter((c) => !c.startsWith('nome:') && !(paraGravar as string[]).includes(c)), [])
  // e nenhuma frase é gravada à toa
  assert.deepEqual(paraGravar.filter((c) => !todas.includes(c)), [])
  assert.equal(chaveDoNome('João Pedro '), chaveDoNome('joao pedro'))
})
