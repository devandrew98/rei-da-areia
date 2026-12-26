// A voz vai e volta pelo arquivo sem perder nada, e arquivo errado não estraga o que já está gravado.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { desempacotar, empacotar } from './arquivo.ts'

const som = (n: number) => Int16Array.from({ length: n }, (_, i) => ((i * 7919) % 65536) - 32768)

test('a voz volta igual do arquivo', () => {
  const ida = new Map([['abertura', som(30000)], ['nome:joao pedro', som(501)]])
  const volta = new Map(desempacotar(empacotar(ida)))
  assert.deepEqual([...volta.keys()], ['abertura', 'nome:joao pedro'])
  assert.deepEqual(volta.get('abertura'), ida.get('abertura'))
  assert.deepEqual(volta.get('nome:joao pedro'), ida.get('nome:joao pedro'))
})

test('arquivo que não é do app dá erro, e pedaço estranho fica de fora', () => {
  assert.throws(() => desempacotar('oi'))
  assert.throws(() => desempacotar('{"tipo":"outra coisa"}'))
  const comLixo = JSON.parse(empacotar(new Map([['fim', som(10)]])))
  Object.assign(comLixo.trechos, { invasor: 'AAAA', abertura: 5, 'nome:vazio': '' })
  assert.deepEqual(desempacotar(JSON.stringify(comLixo)).map(([chave]) => chave), ['fim'])
})
