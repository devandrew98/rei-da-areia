// Quem ganha o quê na foto da turma: ordem, inversão e troca entre pessoas.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { distribuir, ehFotoDaTurma, filaDePremios, inverterPremios, juntarGente, lugarDoPremio, principais, rostoPerto, soltarPremio, trocarTipo, type Premiacao, type PremioNaFoto } from './premios.ts'
import type { Cabeca } from './procurar.ts'

const OITO: Premiacao = { coroa: 2, prata: 2, bronze: 2, lanterna: 2 }
/** Gente em fila, da esquerda para a direita, com o tamanho de cabeça pedido. */
const fila = (n: number, tamanho = 0.1): Cabeca[] =>
  Array.from({ length: n }, (_, i) => ({ u: (i + 1) / (n + 1), v: 0.4, tamanho, giro: 0, queixo: { u: (i + 1) / (n + 1), v: 0.5 } }))
const tipos = (d: { tipo: string; dono: number }[]) => d.map((x) => `${x.dono}:${x.tipo}`).join(' ')

test('foto com a turma toda: campeões, prata, bronze e lanterna em ordem', () => {
  assert.equal(tipos(distribuir(fila(8), OITO, true)), '0:coroa 1:coroa 2:prata 3:prata 4:bronze 5:bronze 6:lanterna 7:lanterna')
})

test('sobrou gente no meio: fica sem prêmio, e a lanterna continua com os últimos', () => {
  assert.deepEqual(filaDePremios({ coroa: 1, prata: 1, bronze: 1, lanterna: 1 }, 6), ['coroa', 'prata', 'bronze', null, null, 'lanterna'])
})

test('faltou gente na foto: o pódio tem preferência', () => {
  assert.deepEqual(filaDePremios(OITO, 5), ['coroa', 'coroa', 'prata', 'prata', 'bronze'])
})

test('só os campeões: gente no fundo não ganha coroa', () => {
  const gente = [...fila(2, 0.3), ...fila(3, 0.05)]
  assert.deepEqual(principais(gente), [0, 1])
  assert.equal(tipos(distribuir(gente, OITO, false)), '0:coroa 1:coroa')
  assert.equal(ehFotoDaTurma(gente, OITO), false)
})

test('foto da turma é quando cabem o primeiro e o segundo lugar', () => {
  assert.equal(ehFotoDaTurma(fila(4), OITO), true)
  assert.equal(ehFotoDaTurma(fila(3), OITO), false)
  assert.equal(ehFotoDaTurma(fila(8), { ...OITO, prata: 0 }), false)
  assert.equal(ehFotoDaTurma([], OITO), false)
  assert.deepEqual(distribuir([], OITO, true), [])
})

/** Prêmios já colocados em cada um da fila. */
function colocados(gente: Cabeca[], todos = true): PremioNaFoto[] {
  return distribuir(gente, OITO, todos).map(({ dono, tipo }, i) => ({ id: i + 1, tipo, dono, ...lugarDoPremio(tipo, gente[dono], 1) }))
}

const deQuem = (premios: { dono: number | null; tipo: string }[] | null) => premios?.map((p) => `${p.dono}:${p.tipo}`).join(' ')

test('inverter a ordem: quem estava à direita vira campeão', () => {
  const turma = fila(8)
  assert.equal(deQuem(inverterPremios(colocados(turma), turma, 1)), '0:lanterna 1:lanterna 2:bronze 3:bronze 4:prata 5:prata 6:coroa 7:coroa')
  // só com as coroas, elas vão para o outro lado do grupo
  const cinco = fila(5)
  const direita = inverterPremios(colocados(cinco, false), cinco, 1)
  assert.equal(deQuem(direita), '3:coroa 4:coroa')
  assert.equal(direita![0].u, cinco[3].u)
})

test('inverter respeita o que a pessoa mudou na mão, e avisa quando não faz diferença', () => {
  const gente = fila(3)
  const mudados = colocados(gente).map((p) => (p.dono === 2 ? trocarTipo(p, 'lanterna', gente, 1) : p))
  assert.equal(deQuem(inverterPremios(mudados, gente, 1)), '0:lanterna 1:coroa 2:coroa')
  assert.equal(inverterPremios(colocados(fila(2)), fila(2), 1), null) // só os dois campeões na foto
})

test('sem rosto achado, inverter troca os tipos e deixa cada um no lugar', () => {
  const soltos: PremioNaFoto[] = [
    { id: 1, tipo: 'coroa', dono: null, u: 0.2, v: 0.3, tamanho: 0.2, giro: 0 },
    { id: 2, tipo: 'prata', dono: null, u: 0.7, v: 0.5, tamanho: 0.148, giro: 0 },
  ]
  const virados = inverterPremios(soltos, [], 1)!
  assert.deepEqual(virados.map((p) => [p.tipo, p.u, p.tamanho.toFixed(3)]), [['prata', 0.2, '0.148'], ['coroa', 0.7, '0.200']])
  assert.equal(inverterPremios([soltos[0]], [], 1), null)
})

test('arrastar a coroa até quem tem prata troca os dois de lugar', () => {
  const gente = fila(4)
  const antes = colocados(gente)
  const naPrata = lugarDoPremio('coroa', gente[2], 1)
  const depois = soltarPremio(antes.map((p) => (p.id === 1 ? { ...p, u: naPrata.u + 0.02, v: naPrata.v - 0.03 } : p)), 1, gente, 1)
  assert.equal(depois.map((p) => `${p.dono}:${p.tipo}`).join(' '), '2:coroa 1:coroa 0:prata 3:prata')
  assert.equal(depois[0].u, naPrata.u) // encaixou certinho na cabeça nova
  assert.deepEqual({ u: depois[2].u, v: depois[2].v }, { u: gente[0].queixo.u, v: gente[0].queixo.v + 0.01 }) // e a medalha foi para o pescoço de quem perdeu a coroa
})

test('mexer um pouco na própria cabeça não gruda de volta', () => {
  const gente = fila(4)
  const antes = colocados(gente).map((p) => (p.id === 1 ? { ...p, u: p.u + 0.01, v: p.v - 0.01 } : p))
  assert.equal(soltarPremio(antes, 1, gente, 1), antes)
})

test('soltar longe de todo mundo deixa o prêmio solto', () => {
  const gente = fila(4)
  const depois = soltarPremio(colocados(gente).map((p) => (p.id === 1 ? { ...p, u: 0.5, v: 0.95 } : p)), 1, gente, 1)
  assert.equal(depois[0].dono, null)
  assert.equal(depois[0].v, 0.95)
})

test('trocar o tipo leva o prêmio da cabeça para o pescoço, e volta', () => {
  const gente = fila(2)
  const [coroa] = colocados(gente)
  const prata = trocarTipo(coroa, 'prata', gente, 1)
  assert.equal(prata.v > gente[0].queixo.v, true)
  assert.deepEqual(trocarTipo(prata, 'coroa', gente, 1), coroa)
})

test('a conta de perto e longe vale para foto deitada', () => {
  const gente = fila(2)
  const p: PremioNaFoto = { id: 1, tipo: 'coroa', dono: null, u: gente[0].u, v: gente[0].v + 0.09, tamanho: 0.1, giro: 0 }
  assert.equal(rostoPerto(p, gente, 1), null) // foto quadrada: 0,09 já é longe
  assert.equal(rostoPerto(p, gente, 16 / 9), 0) // foto deitada: a mesma fração da altura é bem menos chão
})

test('procura mais caprichada só acrescenta quem faltava', () => {
  const [a, b, c] = fila(3)
  const antes = [b, a]
  assert.equal(juntarGente(antes, [a, b], 1), antes)
  assert.deepEqual(juntarGente(antes, [a, b, c], 1), [b, a, c])
})
