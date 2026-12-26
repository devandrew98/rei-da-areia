// O detector de rostos, com um rosto desenhado. Os números esperados saíram da biblioteca original (face-api.js).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, test } from 'node:test'
import { procurarCoroas } from './procurar.ts'
import { Rede, type Pesos } from './rede.ts'
import { rostoDeMentira } from './rostoDeMentira.ts'

const pesos = (nome: string): Pesos => ({
  tabela: JSON.parse(readFileSync(`public/modelos/${nome}-weights_manifest.json`, 'utf8'))[0].weights,
  bytes: readFileSync(`public/modelos/${nome}.bin`),
})
const criar = (comum: boolean) => Rede.criar(pesos('tiny_face_detector_model'), pesos('face_landmark_68_tiny_model'), comum)
const perto = (a: number, b: number, folga: number, oque: string) => assert.ok(Math.abs(a - b) <= folga, `${oque}: deu ${a}, esperava ${b}`)

for (const comum of [false, true])
  describe(comum ? 'detector para celular antigo' : 'detector rápido', () => {
    test('dá o mesmo resultado da biblioteca original', async () => {
      const rede = await criar(comum)
      assert.equal(rede.rapida, !comum)
      rede.abrir(rostoDeMentira(256, 256, 120, 110, 90))
      const [rosto, ...outros] = rede.procurar(256, 0.1, true)
      assert.equal(outros.length, 0)
      perto(rosto.nota, 0.790594, 0.0005, 'certeza')
      perto(rosto.x, 64.6985, 0.01, 'x')
      perto(rosto.y, 81.5736, 0.01, 'y')
      perto(rosto.l, 111.1201, 0.01, 'largura')
      perto(rosto.a, 99.11, 0.01, 'altura')
      const pontos = rede.marcar(rosto)
      assert.equal(pontos.length, 68)
      // Aqui a redução do rosto é diferente da original, então pode variar um ou dois pixels.
      perto(pontos[36].x, 96.55, 2, 'canto do olho esquerdo')
      perto(pontos[45].x, 145.78, 2, 'canto do olho direito')
      perto(pontos[8].y, 169.59, 2.5, 'queixo')
    })

    test('acha o rosto de perto e de longe e põe a coroa no alto da cabeça', async () => {
      const rede = await criar(comum)
      for (const tamanho of [300, 130, 60]) {
        const foto = rostoDeMentira(900, 1200, 520, 500, tamanho)
        rede.abrir(foto)
        const [coroa] = procurarCoroas(rede, foto.l, foto.a, 1)
        assert.ok(coroa, `não achou o rosto de tamanho ${tamanho}`)
        perto(coroa.u * 900, 520, tamanho * 0.25, 'meio da coroa')
        perto(coroa.v * 1200, 500 - tamanho * 0.5, tamanho * 0.35, 'base da coroa')
        perto(coroa.tamanho * 900, tamanho * 1.3, tamanho * 0.45, 'largura da coroa')
      }
    })
  })

test('foto sem ninguém: não inventa rosto', async () => {
  const rede = await criar(false)
  const dados = new Uint8ClampedArray(600 * 800 * 4)
  for (let i = 0; i < dados.length; i += 4) dados.set(i < dados.length / 2 ? [140, 190, 225, 255] : [224, 195, 145, 255], i) // céu e areia
  rede.abrir({ dados, l: 600, a: 800 })
  assert.deepEqual(procurarCoroas(rede, 600, 800, 2), [])
})
