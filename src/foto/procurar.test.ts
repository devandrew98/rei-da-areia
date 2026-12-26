// As regras de quem é rosto de verdade, com uma rede de mentira que "vê" o que o teste mandar em cada passada.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { procurarCoroas } from './procurar.ts'
import type { Ponto, Rosto } from './rede.ts'

const rosto = (x: number, y: number, l: number, nota: number): Rosto => ({ x: x - l / 2, y: y - l / 2, l, a: l, nota })
/** Cada item da lista é uma passada; os pontos do rosto saem no formato médio de um rosto de frente. */
function redeQueVe(...passadas: Rosto[][]) {
  let i = 0
  return {
    feitas: () => i,
    procurar: () => passadas[i++] ?? [],
    marcar: (r: Rosto): Ponto[] => {
      const p = Array.from({ length: 68 }, () => ({ x: r.x + r.l / 2, y: r.y + r.a / 2 }))
      p[0] = { x: r.x, y: r.y + r.a * 0.35 }
      p[16] = { x: r.x + r.l, y: r.y + r.a * 0.35 }
      p[8] = { x: r.x + r.l / 2, y: r.y + r.a * 0.98 }
      for (let k = 36; k < 48; k++) p[k] = { x: r.x + r.l * (k < 42 ? 0.3 : 0.7), y: r.y + r.a * 0.32 }
      return p
    },
  }
}
/** Relógio de um celular em que cada consulta à hora custa "ms". */
const relogio = (ms: number) => { let t = 0; return () => (t += ms) }
const lugares = (gente: { u: number }[]) => gente.map((g) => Math.round(g.u * 1000)).sort((a, b) => a - b).join(' ')

test('a mão com o copo logo abaixo do rosto não é outra pessoa', () => {
  const pessoa = rosto(300, 300, 100, 0.8)
  const mao = rosto(290, 400, 110, 0.6)
  const rede = redeQueVe([pessoa], [pessoa], [pessoa, mao], [pessoa, mao])
  assert.equal(lugares(procurarCoroas(rede, 1000, 1000, 8, true, relogio(1))), '300')
})

test('o borrão entre duas pessoas coladas sai da lista', () => {
  const [a, b, borrao] = [rosto(200, 300, 100, 0.9), rosto(330, 280, 100, 0.85), rosto(260, 300, 110, 0.6)]
  const rede = redeQueVe([borrao], [a, b], [a, b])
  assert.equal(lugares(procurarCoroas(rede, 1000, 1000, 8, true, relogio(1))), '200 330')
})

test('dupla de rosto colado: os dois continuam na foto', () => {
  const rede = redeQueVe([rosto(300, 300, 100, 0.9), rosto(376, 296, 100, 0.7)])
  assert.equal(lugares(procurarCoroas(rede, 1000, 1000, 2, false, relogio(200))), '300 376')
})

test('uma pessoa agachada na frente da outra não é confundida com a camisa', () => {
  const [emPe, agachada] = [rosto(300, 200, 100, 0.9), rosto(310, 420, 100, 0.8)]
  const rede = redeQueVe([emPe, agachada], [emPe, agachada])
  assert.equal(procurarCoroas(rede, 1000, 1000, 8, true, relogio(1)).length, 2)
})

test('celular lento para assim que acha os campeões; o rápido aproveita e olha mais', () => {
  const dupla = [rosto(300, 300, 100, 0.9), rosto(500, 300, 100, 0.8)]
  const lento = redeQueVe(dupla, dupla, dupla, dupla)
  assert.equal(procurarCoroas(lento, 2048, 1536, 2, false, relogio(100)).length, 2)
  assert.equal(lento.feitas(), 1)
  const rapido = redeQueVe(dupla, [...dupla, rosto(800, 300, 90, 0.7)], dupla, dupla)
  assert.equal(procurarCoroas(rapido, 2048, 1536, 2, false, relogio(1)).length, 3)
  assert.equal(rapido.feitas(), 4)
})

test('rosto duvidoso só entra quando está faltando campeão', () => {
  const [certo, duvidoso] = [rosto(300, 300, 100, 0.9), rosto(600, 300, 100, 0.4)]
  assert.equal(lugares(procurarCoroas(redeQueVe([certo], [certo, duvidoso]), 1000, 1000, 2, false, relogio(1))), '300 600')
  assert.equal(lugares(procurarCoroas(redeQueVe([certo], [certo, duvidoso]), 1000, 1000, 8, true, relogio(1))), '300')
  // visto em duas passadas, vale também na procura da turma toda
  assert.equal(procurarCoroas(redeQueVe([certo], [certo, duvidoso], [duvidoso]), 2048, 1536, 8, true, relogio(1)).length, 2)
})
