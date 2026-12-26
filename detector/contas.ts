// As contas pesadas do detector de rostos, em AssemblyScript (parece TypeScript, vira WebAssembly).
// Aqui só tem conta de somar e multiplicar; quem monta a rede é o src/foto/rede.ts.
//
// Mexeu aqui? Rode "npm run detector" para gerar de novo o src/foto/contas.gerado.ts.
// Sai uma versão que faz 4 contas de uma vez (SIMD, celulares de 2021 para cá) e uma comum, para os antigos.
//
// "usize" é um endereço de memória. Um número ocupa 4 bytes; um "vetor" são 4 números juntos.

/** Convolução 3x3 em uma linha, cada canal separado dos outros. l0, l1 e l2 são as três linhas de entrada. */
export function porCanal(l0: usize, l1: usize, l2: usize, n: i32, canais: i32, salto: i32, pesos: usize, saida: usize): void {
  const ponto = (<usize>canais) << 2
  const anda = ponto * (<usize>salto)
  for (let k: usize = 0; k < ponto; k += ASC_FEATURE_SIMD ? 16 : 4) {
    let a = l0 + k
    let b = l1 + k
    let c = l2 + k
    let s = saida + k
    let p = pesos + k
    if (ASC_FEATURE_SIMD) {
      const p0 = v128.load(p), p1 = v128.load((p += ponto)), p2 = v128.load((p += ponto))
      const p3 = v128.load((p += ponto)), p4 = v128.load((p += ponto)), p5 = v128.load((p += ponto))
      const p6 = v128.load((p += ponto)), p7 = v128.load((p += ponto)), p8 = v128.load((p += ponto))
      for (let i = 0; i < n; i++) {
        let t = f32x4.mul(v128.load(a), p0)
        t = f32x4.add(t, f32x4.mul(v128.load(a + ponto), p1))
        t = f32x4.add(t, f32x4.mul(v128.load(a + ponto * 2), p2))
        t = f32x4.add(t, f32x4.mul(v128.load(b), p3))
        t = f32x4.add(t, f32x4.mul(v128.load(b + ponto), p4))
        t = f32x4.add(t, f32x4.mul(v128.load(b + ponto * 2), p5))
        t = f32x4.add(t, f32x4.mul(v128.load(c), p6))
        t = f32x4.add(t, f32x4.mul(v128.load(c + ponto), p7))
        t = f32x4.add(t, f32x4.mul(v128.load(c + ponto * 2), p8))
        v128.store(s, t)
        a += anda
        b += anda
        c += anda
        s += ponto
      }
    } else {
      const p0 = load<f32>(p), p1 = load<f32>((p += ponto)), p2 = load<f32>((p += ponto))
      const p3 = load<f32>((p += ponto)), p4 = load<f32>((p += ponto)), p5 = load<f32>((p += ponto))
      const p6 = load<f32>((p += ponto)), p7 = load<f32>((p += ponto)), p8 = load<f32>((p += ponto))
      for (let i = 0; i < n; i++) {
        store<f32>(
          s,
          load<f32>(a) * p0 + load<f32>(a + ponto) * p1 + load<f32>(a + ponto * 2) * p2 +
            load<f32>(b) * p3 + load<f32>(b + ponto) * p4 + load<f32>(b + ponto * 2) * p5 +
            load<f32>(c) * p6 + load<f32>(c + ponto) * p7 + load<f32>(c + ponto * 2) * p8,
        )
        a += anda
        b += anda
        c += anda
        s += ponto
      }
    }
  }
}

/** Fecha a conta de 4 canais: se deu negativo, "vaza" só um pedaço (0 = nada, 1 = tudo). */
// @ts-ignore: decorador do AssemblyScript
@inline
function fechar(s: usize, t: v128, vaza: v128): void {
  v128.store(s, f32x4.pmax(t, f32x4.mul(t, vaza)))
}

/**
 * Convolução 1x1 em uma linha: em cada ponto, todos os canais de entrada se misturam em cada canal de saída.
 * É onde vai quase todo o tempo. Os pesos vêm em blocos de 8 saídas, para ler a memória sempre em ordem.
 */
export function mistura(entrada: usize, n: i32, ce: i32, cs: i32, pesos: usize, soma: usize, vaza: f32, saida: usize): void {
  const pe = (<usize>ce) << 2
  const ps = (<usize>cs) << 2
  for (let k: usize = 0; k < ps; k += 32) {
    let e = entrada
    let s = saida + k
    let i = 0
    if (ASC_FEATURE_SIMD) {
      const v = f32x4.splat(vaza)
      const s0 = v128.load(soma + k), s1 = v128.load(soma + k, 16)
      // De quatro em quatro pontos, enquanto der
      for (; i + 4 <= n; i += 4) {
        let a0 = s0, a1 = s1, b0 = s0, b1 = s1, c0 = s0, c1 = s1, d0 = s0, d1 = s1
        let p = pesos
        for (let x = e, fim = e + pe; x < fim; x += 4) {
          const p0 = v128.load(p), p1 = v128.load(p, 16)
          let t = v128.load32_splat(x)
          a0 = f32x4.add(a0, f32x4.mul(t, p0))
          a1 = f32x4.add(a1, f32x4.mul(t, p1))
          t = v128.load32_splat(x + pe)
          b0 = f32x4.add(b0, f32x4.mul(t, p0))
          b1 = f32x4.add(b1, f32x4.mul(t, p1))
          t = v128.load32_splat(x + pe * 2)
          c0 = f32x4.add(c0, f32x4.mul(t, p0))
          c1 = f32x4.add(c1, f32x4.mul(t, p1))
          t = v128.load32_splat(x + pe * 3)
          d0 = f32x4.add(d0, f32x4.mul(t, p0))
          d1 = f32x4.add(d1, f32x4.mul(t, p1))
          p += 32
        }
        fechar(s, a0, v)
        fechar(s + 16, a1, v)
        s += ps
        fechar(s, b0, v)
        fechar(s + 16, b1, v)
        s += ps
        fechar(s, c0, v)
        fechar(s + 16, c1, v)
        s += ps
        fechar(s, d0, v)
        fechar(s + 16, d1, v)
        s += ps
        e += pe * 4
      }
      for (; i < n; i++) {
        let a0 = s0, a1 = s1
        let p = pesos
        for (let x = e, fim = e + pe; x < fim; x += 4) {
          const t = v128.load32_splat(x)
          a0 = f32x4.add(a0, f32x4.mul(t, v128.load(p)))
          a1 = f32x4.add(a1, f32x4.mul(t, v128.load(p, 16)))
          p += 32
        }
        fechar(s, a0, v)
        fechar(s + 16, a1, v)
        s += ps
        e += pe
      }
    } else {
      for (; i < n; i++) {
        for (let q: usize = 0; q < 32; q += 16) {
          let a = load<f32>(soma + k + q), b = load<f32>(soma + k + q, 4), c = load<f32>(soma + k + q, 8), d = load<f32>(soma + k + q, 12)
          let p = pesos + q
          for (let x = e, fim = e + pe; x < fim; x += 4) {
            const t = load<f32>(x)
            a += t * load<f32>(p)
            b += t * load<f32>(p, 4)
            c += t * load<f32>(p, 8)
            d += t * load<f32>(p, 12)
            p += 32
          }
          store<f32>(s + q, a > 0 ? a : a * vaza)
          store<f32>(s + q, b > 0 ? b : b * vaza, 4)
          store<f32>(s + q, c > 0 ? c : c * vaza, 8)
          store<f32>(s + q, d > 0 ? d : d * vaza, 12)
        }
        s += ps
        e += pe
      }
    }
    pesos += pe * 8
  }
}

/** Encolhe pela metade: de cada quadradinho 2x2 fica o maior valor de cada canal. */
export function maiores(l0: usize, l1: usize, n: i32, canais: i32, salto: i32, saida: usize): void {
  const ponto = (<usize>canais) << 2
  const anda = ponto * (<usize>salto)
  for (let i = 0; i < n; i++) {
    if (ASC_FEATURE_SIMD) {
      for (let k: usize = 0; k < ponto; k += 16) {
        const a = f32x4.pmax(v128.load(l0 + k), v128.load(l0 + ponto + k))
        const b = f32x4.pmax(v128.load(l1 + k), v128.load(l1 + ponto + k))
        v128.store(saida + k, f32x4.pmax(a, b))
      }
    } else {
      for (let k: usize = 0; k < ponto; k += 4) {
        const a = max<f32>(load<f32>(l0 + k), load<f32>(l0 + ponto + k))
        const b = max<f32>(load<f32>(l1 + k), load<f32>(l1 + ponto + k))
        store<f32>(saida + k, max<f32>(a, b))
      }
    }
    l0 += anda
    l1 += anda
    saida += ponto
  }
}

/** Junta os 9 vizinhos coloridos (27 números) de cada ponto da imagem. A entrada tem 4 números por ponto; a saída, 3. */
export function vizinhos(l0: usize, l1: usize, l2: usize, n: i32, salto: i32, saida: usize): void {
  const anda = (<usize>salto) << 4
  for (let i = 0; i < n; i++) {
    for (let k: usize = 0; k < 48; k += 16) {
      for (let c: usize = 0; c < 12; c += 4) {
        store<f32>(saida + c, load<f32>(l0 + k + c))
        store<f32>(saida + c, load<f32>(l1 + k + c), 36)
        store<f32>(saida + c, load<f32>(l2 + k + c), 72)
      }
      saida += 12
    }
    saida += 72
    l0 += anda
    l1 += anda
    l2 += anda
  }
}

/** Reduzir a foto, parte 1: soma uma linha de pixels (0 a 255), com um peso, na linha que está sendo montada. */
export function somarLinha(pixels: usize, n: i32, peso: f32, linha: usize): void {
  let i = 0
  if (ASC_FEATURE_SIMD) {
    const p = f32x4.splat(peso)
    for (; i + 4 <= n; i += 4) {
      const v = v128.load(pixels)
      const a = i16x8.extend_low_i8x16_u(v), b = i16x8.extend_high_i8x16_u(v)
      v128.store(linha, f32x4.add(v128.load(linha), f32x4.mul(p, f32x4.convert_i32x4_s(i32x4.extend_low_i16x8_u(a)))))
      v128.store(linha, f32x4.add(v128.load(linha, 16), f32x4.mul(p, f32x4.convert_i32x4_s(i32x4.extend_high_i16x8_u(a)))), 16)
      v128.store(linha, f32x4.add(v128.load(linha, 32), f32x4.mul(p, f32x4.convert_i32x4_s(i32x4.extend_low_i16x8_u(b)))), 32)
      v128.store(linha, f32x4.add(v128.load(linha, 48), f32x4.mul(p, f32x4.convert_i32x4_s(i32x4.extend_high_i16x8_u(b)))), 48)
      pixels += 16
      linha += 64
    }
  }
  for (let k = i << 2; k < n << 2; k++) {
    store<f32>(linha, load<f32>(linha) + peso * <f32>load<u8>(pixels))
    pixels++
    linha += 4
  }
}

/**
 * Reduzir a foto, parte 2: junta os pixels da linha somada nos pontos que a rede vai ver.
 * "receita" traz, para cada ponto: de onde começa, quantos pixels e o peso de cada um ("cabem" pesos por ponto).
 * No fim tira a média de cor (tr, tg, tb) e deixa na escala que a rede espera.
 */
export function juntarPixels(linha: usize, n: i32, receita: usize, cabem: i32, tr: f32, tg: f32, tb: f32, saida: usize): void {
  const passo = ((<usize>cabem) << 2) + 8
  for (let i = 0; i < n; i++) {
    let x = linha + ((<usize>load<i32>(receita)) << 4)
    let p = receita + 8
    const fim = p + ((<usize>load<i32>(receita, 4)) << 2)
    let r: f32 = 0, g: f32 = 0, b: f32 = 0
    if (ASC_FEATURE_SIMD) {
      let t = f32x4.splat(0)
      for (; p < fim; p += 4) {
        t = f32x4.add(t, f32x4.mul(v128.load(x), v128.load32_splat(p)))
        x += 16
      }
      r = f32x4.extract_lane(t, 0)
      g = f32x4.extract_lane(t, 1)
      b = f32x4.extract_lane(t, 2)
    } else {
      for (; p < fim; p += 4) {
        const v = load<f32>(p)
        r += load<f32>(x) * v
        g += load<f32>(x, 4) * v
        b += load<f32>(x, 8) * v
        x += 16
      }
    }
    store<f32>(saida, (r - tr) / 255)
    store<f32>(saida, (g - tg) / 255, 4)
    store<f32>(saida, (b - tb) / 255, 8)
    receita += passo
    saida += 16
  }
}
