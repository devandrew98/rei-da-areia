// Um rosto desenhado por contas, para testar o detector sem usar a foto de ninguém.
import type { Pixels } from './rede.ts'

export function rostoDeMentira(l: number, a: number, cx: number, cy: number, tamanho: number): Pixels {
  const dados = new Uint8ClampedArray(l * a * 4)
  for (let y = 0; y < a; y++)
    for (let x = 0; x < l; x++) {
      const u = (x - cx) / tamanho
      const v = (y - cy) / tamanho
      let cor = [120 + v * 20, 170, 205] // céu
      if (Math.hypot(u / 1.15, (v - 1.6) / 0.75) < 1) cor = [225, 60, 45] // camisa
      if (Math.abs(u) < 0.22 && v > 0.4 && v < 1) cor = [196, 140, 108] // pescoço
      if (Math.hypot(u / 0.6, (v + 0.12) / 0.74) < 1) cor = [46, 30, 24] // cabelo
      if (Math.hypot(u / 0.5, (v - 0.06) / 0.62) < 1) {
        const luz = 1 - Math.hypot(u + 0.15, v + 0.1) * 0.28
        cor = [226 * luz, 172 * luz, 138 * luz] // rosto, mais claro de um lado
      }
      for (const lado of [-1, 1]) {
        if (Math.hypot((u - lado * 0.2) / 0.12, (v + 0.06) / 0.055) < 1) cor = [240, 236, 230] // olhos
        if (Math.hypot(u - lado * 0.2, v + 0.06) < 0.045) cor = [35, 22, 18]
        if (Math.abs(u - lado * 0.2) < 0.14 && Math.abs(v + 0.18) < 0.022) cor = [60, 38, 28] // sobrancelhas
      }
      if (Math.hypot(u / 0.07, (v - 0.15) / 0.05) < 1) cor = [176, 120, 94] // nariz
      if (Math.hypot(u / 0.17, (v - 0.36) / 0.055) < 1) cor = [172, 62, 66] // boca
      dados.set([...cor, 255], (y * l + x) * 4)
    }
  return { dados, l, a }
}
