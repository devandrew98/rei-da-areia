// O tratamento da voz gravada e o "ouvido" que percebe o fim da frase, com sons feitos por contas.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Ouvinte, silencioDoFim } from './ouvinte.ts'
import { TAXA, reamostrar, tratarVoz, volumes } from './tratar.ts'

const HZ = 48000
/** Barulho parelho de fundo, sempre o mesmo a cada teste. */
function barulho(segundos: number, forca: number) {
  let s = 7
  return Float32Array.from({ length: Math.round(segundos * HZ) }, () => (((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1) * forca * 1.73)
}
/** Uma "sílaba": zumbido de voz que cresce e some. */
function silaba(segundos: number, forca: number) {
  const n = Math.round(segundos * HZ)
  return Float32Array.from({ length: n }, (_, i) => {
    const t = i / HZ
    const formato = Math.min(1, t / 0.02, (segundos - t) / 0.04)
    return formato * forca * (Math.sin(t * 2 * Math.PI * 140) + 0.6 * Math.sin(t * 2 * Math.PI * 700) + 0.4 * Math.sin(t * 2 * Math.PI * 2100))
  })
}
/** Põe sons por cima de um fundo, cada um no seu segundo. */
function montar(fundo: Float32Array, sons: [number, Float32Array][]) {
  const saida = fundo.slice()
  for (const [quando, som] of sons) som.forEach((x, i) => (saida[Math.round(quando * HZ) + i] += x))
  return saida
}
const segundos = (som: Int16Array) => som.length / TAXA
const perto = (a: number, b: number, folga: number) => assert.ok(Math.abs(a - b) <= folga, `deu ${a}, esperava ${b}`)

test('corta o silêncio das pontas e o estalo do dedo na tela', () => {
  const estalo = Float32Array.from({ length: 900 }, (_, i) => 0.3 * Math.exp(-i / 200) * (i % 2 ? 1 : -1))
  const som = tratarVoz(montar(barulho(4, 0.002), [[0.3, estalo], [1.5, silaba(0.4, 0.2)], [2.1, silaba(0.5, 0.2)]]), HZ)!
  perto(segundos(som), 1.1 + 0.05 + 0.14, 0.06)
})

test('voz baixinha e voz gritada saem no mesmo volume, sem estourar', () => {
  const volumeDe = (forca: number) => {
    const som = tratarVoz(montar(barulho(2, 0.0004), [[0.6, silaba(0.8, forca)]]), HZ)!
    assert.ok(som.every((x) => Math.abs(x) < 32767))
    const v = [...volumes(Float32Array.from(som, (x) => x / 32768), TAXA)].sort((a, b) => a - b)
    return v[Math.floor(v.length * 0.6)]
  }
  perto(volumeDe(0.02) / volumeDe(0.45), 1, 0.12)
})

test('entre as palavras o chiado fica mais baixo', () => {
  const som = tratarVoz(montar(barulho(3, 0.004), [[0.5, silaba(0.5, 0.15)], [1.6, silaba(0.5, 0.15)]]), HZ)!
  const v = volumes(Float32Array.from(som, (x) => x / 32768), TAXA)
  const voz = Math.max(...v)
  const pausa = v[Math.round(0.85 / 0.01)]
  assert.ok(pausa < voz * 0.02, `chiado na pausa: ${pausa}, voz: ${voz}`)
})

test('só barulho, ou nada: não vira gravação', () => {
  assert.equal(tratarVoz(barulho(2, 0.004), HZ), null)
  assert.equal(tratarVoz(new Float32Array(HZ), HZ), null)
  assert.equal(tratarVoz(new Float32Array(0), HZ), null)
})

test('mudar a taxa guarda o tom da voz e tira o agudo que viraria chiado', () => {
  const tom = (hz: number) => Float32Array.from({ length: 44100 }, (_, i) => Math.sin((i / 44100) * 2 * Math.PI * hz))
  const grave = reamostrar(tom(440), 44100, TAXA)
  perto(grave.length, TAXA, 1)
  perto(grave[3000], Math.sin((3000 / TAXA) * 2 * Math.PI * 440), 0.01)
  assert.ok(Math.max(...reamostrar(tom(18000), 44100, TAXA).slice(200, -200).map(Math.abs)) < 0.05)
})

/** Passa o som para o ouvinte em pedaços de 128, como o microfone entrega. Devolve em que segundo ele deu por pronto. */
function escutar(o: Ouvinte, som: Float32Array) {
  for (let i = 0; i < som.length; i += 128) {
    o.ouvir(som.subarray(i, i + 128))
    if (o.estado === 'pronto') return i / HZ
  }
  return null
}

test('percebe sozinho o começo e o fim da frase, com respiro no meio', () => {
  const o = new Ouvinte(HZ)
  const fim = escutar(o, montar(barulho(6, 0.003), [[1, silaba(0.5, 0.1)], [2, silaba(0.6, 0.1)]]))!
  perto(fim, 2.6 + 0.9, 0.12)
  // a gravação já vem sem o segundo de espera do começo
  perto(o.fala().length / HZ, 0.35 + 1.6 + 0.9, 0.2)
  perto(segundos(tratarVoz(o.fala(), HZ)!), 1.6 + 0.19, 0.08)
})

test('lugar barulhento: o barulho parelho não conta como fala', () => {
  const o = new Ouvinte(HZ)
  assert.equal(escutar(o, barulho(5, 0.02)), null)
  assert.equal(o.estado, 'esperando')
  assert.ok(escutar(o, montar(barulho(3, 0.02), [[0.5, silaba(0.6, 0.25)]])) !== null)
})

test('toque na tela não vale como frase; palavra curtinha vale', () => {
  const o = new Ouvinte(HZ)
  assert.equal(escutar(o, montar(barulho(3, 0.002), [[1, silaba(0.05, 0.2)]])), null)
  assert.ok(escutar(o, montar(barulho(3, 0.002), [[1, silaba(0.25, 0.1)]])) !== null)
})

test('frase com pausa no meio espera mais antes de dar por terminada', () => {
  assert.equal(silencioDoFim('Atenção! Sorteando as duplas!'), 1.6)
  assert.equal(silencioDoFim('Par… ou… ímpar!'), 1.6)
  assert.equal(silencioDoFim('…e começa de fora…'), 0.9)
  assert.equal(silencioDoFim('Deu par!'), 0.9)
  assert.equal(silencioDoFim('É…'), 0.9)
  assert.equal(silencioDoFim('João Pedro'), 0.9)
})

test('frase que não acaba nunca para no tempo máximo', () => {
  const o = new Ouvinte(HZ)
  perto(escutar(o, montar(barulho(14, 0.002), [[0.5, silaba(13, 0.1)]]))!, 9.6, 0.3)
})

test('barulho que aumenta no meio da gravação: a frase seguinte já se acostuma', () => {
  const o = new Ouvinte(HZ)
  // A pessoa fala e, no mesmo instante, ligam uma caixa de som: ele não acha mais silêncio.
  const mudou = montar(barulho(6, 0.002), [[1, silaba(0.6, 0.2)], [1.2, barulho(4.7, 0.03)]])
  assert.equal(escutar(o, mudou), null)
  o.terminar()
  const seguinte = new Ouvinte(HZ, 0.9, o.piso)
  perto(escutar(seguinte, montar(barulho(5, 0.03), [[1.5, silaba(0.7, 0.25)]]))!, 2.2 + 0.9, 0.15)
})
