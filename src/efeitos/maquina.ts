// A máquina do sorteio: uma bola holográfica em 3D com os nomes girando em volta.
// Tudo é desenhado em canvas com conta de perspectiva feita à mão, para rodar liso em celular simples.
import { COR } from '../marca.ts'
import { tique } from './som.ts'

type V3 = [number, number, number]
export type Destino = 'sol' | 'mar' | 'fora'

const VOLTA = Math.PI * 2
const CIANO = [110, 226, 255]
const CORES: Record<Destino, number[]> = { sol: [255, 201, 20], mar: [76, 151, 255], fora: [255, 255, 255] }

const modulo = (a: number, n: number) => ((a % n) + n) % n

/** Costuras de uma bola de futebol (60 pontas, 90 costuras), todas na superfície de uma esfera. */
function costuras(): V3[][] {
  const f = (1 + Math.sqrt(5)) / 2
  const base: V3[] = []
  for (const s1 of [1, -1])
    for (const s2 of [1, -1]) {
      base.push([0, s1, s2 * 3 * f])
      for (const s3 of [1, -1]) base.push([s1, s2 * (2 + f), s3 * 2 * f], [s1 * f, s2 * 2, s3 * (2 * f + 1)])
    }
  // Gira os eixos (x→y→z) para completar as 60 pontas
  const pontas = base.flatMap(([x, y, z]): V3[] => [[x, y, z], [y, z, x], [z, x, y]])
  const linhas: V3[][] = []
  for (let i = 0; i < pontas.length; i++)
    for (let j = i + 1; j < pontas.length; j++) {
      const [a, b] = [pontas[i], pontas[j]]
      if (Math.abs(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) - 2) > 0.01) continue
      // Quebra cada costura em 3 pedaços e empurra para fora: a linha fica curva como na bola
      linhas.push([0, 1 / 3, 2 / 3, 1].map((t): V3 => {
        const p: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
        const r = Math.hypot(...p)
        return [p[0] / r, p[1] / r, p[2] / r]
      }))
    }
  return linhas
}
const COSTURAS = costuras()

interface Satelite {
  nome: string
  imagem: HTMLCanvasElement
  largura: number
  altura: number
  /** Ângulo no anel, que desliza até o lugar novo quando alguém sai */
  angulo: number
}

interface Faisca { x: number; y: number; vx: number; vy: number; vida: number; dura: number; tamanho: number }

export class MaquinaDoSorteio {
  private c: CanvasRenderingContext2D
  private satelites: Satelite[]
  private L = 0
  private A = 0
  private escala = 2
  private quadro = 0
  private antes = 0
  private tempo = 0
  /** Giro do anel e velocidade (radianos por segundo) */
  private anel = 0
  private velocidade = 0.4
  private velocidadeAlvo = 0.4
  private freio: { nome: string; dura: number; pronto: () => void } | null = null
  private freando: { de: number; distancia: number; inicio: number; dura: number; pronto: () => void } | null = null
  private noFoco = -1
  private explosao = 0
  private clarao = 0
  private ondas: { t: number; cor: number[] }[] = []
  private faiscas: Faisca[] = []
  private poeira: { a: number; r: number; y: number; v: number }[]
  private cor = [...CIANO]
  private corAlvo = CIANO
  private ligada = 0
  private olheiro: ResizeObserver
  private canvas: HTMLCanvasElement

  constructor(canvas: HTMLCanvasElement, nomes: string[]) {
    this.canvas = canvas
    this.c = canvas.getContext('2d')!
    this.satelites = nomes.map((nome, i) => ({ ...this.pintarNome(nome), nome, angulo: (i / nomes.length) * VOLTA }))
    this.poeira = Array.from({ length: 70 }, () => ({ a: Math.random() * VOLTA, r: 1.2 + Math.random() * 3, y: Math.random(), v: 0.05 + Math.random() * 0.12 }))
    this.olheiro = new ResizeObserver(() => this.medir())
    this.olheiro.observe(canvas)
    this.medir()
    this.antes = performance.now()
    this.quadro = requestAnimationFrame(this.laco)
  }

  destruir() {
    cancelAnimationFrame(this.quadro)
    this.olheiro.disconnect()
    this.freio?.pronto()
    this.freando?.pronto()
  }

  private medir() {
    this.escala = Math.min(devicePixelRatio || 1, 2)
    this.L = this.canvas.clientWidth
    this.A = this.canvas.clientHeight
    this.canvas.width = this.L * this.escala
    this.canvas.height = this.A * this.escala
  }

  /** Desenha cada nome uma vez só, já com brilho; depois é só carimbar a imagem. */
  private pintarNome(nome: string) {
    const imagem = document.createElement('canvas')
    const c = imagem.getContext('2d')!
    const letra = `800 44px Unbounded, 'Arial Black', sans-serif`
    c.font = letra
    const largura = Math.ceil(c.measureText(nome).width) + 60
    imagem.width = largura
    imagem.height = 96
    c.font = letra
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.shadowColor = 'rgb(110 226 255 / .9)'
    c.shadowBlur = 16
    c.fillStyle = '#e9fbff'
    c.fillText(nome, largura / 2, 50)
    return { imagem, largura, altura: 96 }
  }

  // ---------------------------------------------------------------- comandos

  /** Acelera o giro. */
  girar() {
    this.velocidadeAlvo = 9
    this.corAlvo = CIANO
  }

  /** Freia até o nome escolhido parar na mira. A promessa termina quando ele para. */
  parar(nome: string, segundos: number): Promise<void> {
    return new Promise((pronto) => {
      this.freio = { nome, dura: segundos, pronto }
    })
  }

  /** O nome saiu: a bola explode em luz na cor do lado sorteado e o nome deixa o anel. */
  revelar(nome: string, destino: Destino) {
    this.satelites = this.satelites.filter((s) => s.nome !== nome)
    this.explosao = 1
    this.clarao = 1
    this.corAlvo = CORES[destino]
    this.ondas.push({ t: 0, cor: CORES[destino] }, { t: -0.16, cor: CORES[destino] })
    this.velocidade = 0.4
    this.velocidadeAlvo = 0.4
    const [x, y] = this.centro()
    for (let i = 0; i < 90; i++) {
      const a = Math.random() * VOLTA
      const v = 60 + Math.random() * 420
      this.faiscas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.8 - 60, vida: 0, dura: 0.5 + Math.random() * 0.8, tamanho: 1 + Math.random() * 2.6 })
    }
  }

  /** Todo mundo sorteado: festa de luz. */
  festejar() {
    this.satelites = []
    this.revelar('', 'sol')
    this.ondas.push({ t: -0.35, cor: CORES.mar }, { t: -0.6, cor: CORES.sol })
  }

  // ---------------------------------------------------------------- desenho

  private centro(): [number, number] {
    return [this.L / 2, this.A * (this.A < 560 ? 0.42 : 0.39)]
  }

  private unidade() {
    return Math.min(this.L * 0.2, this.A * 0.105, 130)
  }

  private projetar([x, y, z]: V3): [number, number, number] {
    const distancia = 5.2
    const k = distancia / (distancia + z)
    const u = this.unidade()
    const [cx, cy] = this.centro()
    return [cx + x * u * k, cy + y * u * k, k]
  }

  private laco = (agora: number) => {
    this.quadro = requestAnimationFrame(this.laco)
    const dt = Math.min((agora - this.antes) / 1000, 0.05)
    this.antes = agora
    this.tempo += dt
    this.andar(dt)
    this.pintar()
  }

  private andar(dt: number) {
    this.ligada = Math.min(1, this.ligada + dt / 1.1)
    this.explosao = Math.max(0, this.explosao - dt / 1.15)
    this.clarao = Math.max(0, this.clarao - dt / 0.4)
    for (let i = 0; i < 3; i++) this.cor[i] += (this.corAlvo[i] - this.cor[i]) * Math.min(1, dt * 7)

    // Cada nome desliza até o seu lugar no anel
    const total = this.satelites.length
    this.satelites.forEach((s, i) => {
      s.angulo += ((i / total) * VOLTA - s.angulo) * Math.min(1, dt * 5)
    })

    if (this.freando) {
      const f = this.freando
      const t = Math.min(1, (this.tempo - f.inicio) / f.dura)
      this.anel = f.de + f.distancia * (1 - (1 - t) ** 4)
      if (t >= 1) {
        this.freando = null
        this.velocidade = this.velocidadeAlvo = 0
        f.pronto()
      }
    } else {
      this.velocidade += (this.velocidadeAlvo - this.velocidade) * Math.min(1, dt * 4)
      this.anel += this.velocidade * dt
      this.tentarFrear(dt)
    }

    // Tique cada vez que um nome passa na frente
    if (total > 1 && (this.freando || this.velocidade > 2)) {
      const passo = Math.floor(this.anel / (VOLTA / total) + 0.5)
      if (passo !== this.noFoco) tique(this.freando ? 1 : 0.4)
      this.noFoco = passo
    }

    for (const o of this.ondas) o.t += dt / 0.95
    this.ondas = this.ondas.filter((o) => o.t < 1)
    for (const f of this.faiscas) {
      f.vida += dt
      f.x += f.vx * dt
      f.y += f.vy * dt
      f.vx *= 1 - 2.2 * dt
      f.vy = f.vy * (1 - 2.2 * dt) + 90 * dt
    }
    this.faiscas = this.faiscas.filter((f) => f.vida < f.dura)
  }

  /**
   * Espera o instante certo para começar a frear, de modo que o nome sorteado
   * pare exatamente na mira sem nenhum pulo na velocidade.
   */
  private tentarFrear(dt: number) {
    if (!this.freio || this.velocidade < 7) return
    const { nome, dura, pronto } = this.freio
    const i = this.satelites.findIndex((s) => s.nome === nome)
    const lugar = i < 0 ? 0 : (i / this.satelites.length) * VOLTA
    const distancia = (this.velocidade * dura) / 4
    const falta = modulo(-(this.anel + distancia + lugar), VOLTA)
    if (falta > this.velocidade * dt * 1.5) return
    this.freio = null
    this.freando = { de: this.anel, distancia: distancia + falta, inicio: this.tempo, dura, pronto }
  }

  private pintar() {
    const { c, L, A } = this
    const u = this.unidade()
    const [cx, cy] = this.centro()
    const cor = this.cor.map(Math.round).join(' ')
    c.setTransform(this.escala, 0, 0, this.escala, 0, 0)
    c.globalCompositeOperation = 'source-over'

    // Tremida na hora da pancada
    if (this.clarao > 0) c.translate((Math.random() - 0.5) * 12 * this.clarao, (Math.random() - 0.5) * 12 * this.clarao)

    const fundo = c.createRadialGradient(cx, cy, u * 0.4, cx, cy, Math.max(L, A) * 0.75)
    fundo.addColorStop(0, '#0b4468')
    fundo.addColorStop(0.45, '#062338')
    fundo.addColorStop(1, '#03111f')
    c.fillStyle = fundo
    c.fillRect(-20, -20, L + 40, A + 40)

    c.globalCompositeOperation = 'lighter'
    this.pintarChao(cor, u, cx, cy)
    this.pintarFeixe(cor, u, cx, cy)
    this.pintarPoeira(cor)

    const nomes = this.satelites.map((s) => {
      const a = this.anel + s.angulo
      // Anel inclinado: quem está na frente fica mais baixo e maior
      const z = -Math.cos(a) * 2.05
      return { s, p: this.projetar([Math.sin(a) * 2.05, -z * 0.46 + 0.05, z * 0.92]), z }
    })
    nomes.sort((a, b) => b.z - a.z)
    for (const n of nomes) if (n.z > 0) this.pintarSatelite(n)
    this.pintarBola(cor, u, cx, cy)
    for (const n of nomes) if (n.z <= 0) this.pintarSatelite(n)
    if (this.velocidade > 2 || this.freando) this.pintarMira(u)

    for (const f of this.faiscas) {
      c.fillStyle = `rgb(${cor} / ${1 - f.vida / f.dura})`
      c.fillRect(f.x, f.y, f.tamanho, f.tamanho)
    }
    if (this.clarao > 0) {
      c.fillStyle = `rgb(${cor} / ${this.clarao * 0.55})`
      c.fillRect(-20, -20, L + 40, A + 40)
    }
  }

  /** Quadra holográfica no chão, com ondas de choque. */
  private pintarChao(cor: string, u: number, cx: number, cy: number) {
    const { c } = this
    const y = 1.75
    c.lineWidth = 1
    c.beginPath()
    for (let i = -8; i <= 8; i++) {
      const [x1, y1] = this.projetar([i * 0.9, y, 7])
      const [x2, y2] = this.projetar([i * 0.9, y, -3.4])
      c.moveTo(x1, y1)
      c.lineTo(x2, y2)
    }
    const passo = (this.tempo * 0.5) % 0.9 // o chão anda na nossa direção
    for (let z = 7; z > -3.4; z -= 0.9) {
      const [x1, y1] = this.projetar([-7.2, y, z - passo])
      const [x2] = this.projetar([7.2, y, z - passo])
      c.moveTo(x1, y1)
      c.lineTo(x2, y1)
    }
    c.strokeStyle = `rgb(${cor} / ${0.13 * this.ligada})`
    c.stroke()
    for (const o of this.ondas) {
      if (o.t < 0) continue
      const r = u * (0.6 + o.t * 6)
      c.strokeStyle = `rgb(${o.cor.join(' ')} / ${(1 - o.t) * 0.9})`
      c.lineWidth = 2 + (1 - o.t) * 7
      c.beginPath()
      c.ellipse(cx, cy + u * 1.35, r, r * 0.34, 0, 0, VOLTA)
      c.stroke()
    }
  }

  /** Feixe do projetor saindo do chão. */
  private pintarFeixe(cor: string, u: number, cx: number, cy: number) {
    const { c } = this
    const baixo = cy + u * 1.9
    const g = c.createLinearGradient(0, baixo, 0, cy - u * 1.1)
    g.addColorStop(0, `rgb(${cor} / ${0.4 * this.ligada})`)
    g.addColorStop(1, `rgb(${cor} / 0)`)
    c.fillStyle = g
    c.beginPath()
    c.moveTo(cx - u * 0.34, baixo)
    c.lineTo(cx - u * 1.35, cy - u * 1.1)
    c.lineTo(cx + u * 1.35, cy - u * 1.1)
    c.lineTo(cx + u * 0.34, baixo)
    c.fill()
    for (const r of [0.34, 0.55, 0.8]) {
      c.strokeStyle = `rgb(${cor} / ${0.55 * this.ligada * (1.1 - r)})`
      c.lineWidth = 2
      c.beginPath()
      c.ellipse(cx, baixo, u * r, u * r * 0.3, 0, 0, VOLTA)
      c.stroke()
    }
  }

  private pintarPoeira(cor: string) {
    const { c } = this
    for (const p of this.poeira) {
      const sobe = (p.y + this.tempo * p.v) % 1
      const a = p.a + this.tempo * 0.12
      const [x, y, k] = this.projetar([Math.cos(a) * p.r, 1.75 - sobe * 4.4, Math.sin(a) * p.r])
      c.fillStyle = `rgb(${cor} / ${Math.sin(sobe * Math.PI) * 0.6})`
      c.fillRect(x, y, 1.8 * k, 1.8 * k)
    }
  }

  private pintarBola(cor: string, u: number, cx: number, cy: number) {
    const { c } = this
    const brilho = c.createRadialGradient(cx, cy, 0, cx, cy, u * 1.7)
    brilho.addColorStop(0, `rgb(${cor} / ${0.34 * this.ligada})`)
    brilho.addColorStop(0.55, `rgb(${cor} / ${0.13 * this.ligada})`)
    brilho.addColorStop(1, `rgb(${cor} / 0)`)
    c.fillStyle = brilho
    c.fillRect(cx - u * 1.7, cy - u * 1.7, u * 3.4, u * 3.4)

    const giro = this.anel * 0.9 + this.tempo * 0.35
    const [sy, cyy] = [Math.sin(giro), Math.cos(giro)]
    const inclina = 0.42 + Math.sin(this.tempo * 0.8) * 0.12
    const [sx, cxx] = [Math.sin(inclina), Math.cos(inclina)]
    const e = this.explosao
    const abre = 1 + (e > 0 ? Math.sin(e * Math.PI) * 0.9 : 0) // as costuras se abrem e voltam

    // Junta as costuras em 4 grupos de brilho (fundo → frente): só 4 riscos por camada
    const grupos: [number, number][][][] = [[], [], [], []]
    const quantas = Math.ceil(COSTURAS.length * this.ligada) // ao ligar, a bola se desenha
    for (let i = 0; i < quantas; i++) {
      let zMedio = 0
      const pontos = COSTURAS[i].map(([x, y, z]): [number, number] => {
        const x1 = x * cyy + z * sy
        const z1 = -x * sy + z * cyy
        const y2 = y * cxx - z1 * sx
        const z2 = y * sx + z1 * cxx
        zMedio += z2 / 4
        const [px, py] = this.projetar([x1 * abre, y2 * abre, z2 * abre])
        return [px, py]
      })
      grupos[Math.min(3, Math.max(0, Math.floor((1 - zMedio) * 2)))].push(pontos)
    }
    const forca = 1 - Math.sin(Math.min(1, e) * Math.PI) * 0.45
    grupos.forEach((linhas, g) => {
      c.beginPath()
      for (const pontos of linhas) pontos.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
      c.lineJoin = 'round'
      c.strokeStyle = `rgb(${cor} / ${[0.05, 0.08, 0.16, 0.24][g] * forca})`
      c.lineWidth = 6
      c.stroke()
      c.strokeStyle = `rgb(${cor} / ${[0.16, 0.26, 0.7, 1][g] * forca})`
      c.lineWidth = g > 1 ? 1.9 : 1.1
      c.stroke()
    })
  }

  private pintarSatelite({ s, p: [x, y, k], z }: { s: Satelite; p: [number, number, number]; z: number }) {
    const { c } = this
    const frente = (2.05 - z) / 4.1 // 0 atrás, 1 na frente
    const tamanho = Math.min(0.42, (this.L * 0.62) / s.largura) * k * (0.62 + frente * 0.42)
    c.globalAlpha = (0.12 + frente ** 2.2 * 0.88) * this.ligada
    c.drawImage(s.imagem, x - (s.largura * tamanho) / 2, y - (s.altura * tamanho) / 2, s.largura * tamanho, s.altura * tamanho)
    c.globalAlpha = 1
  }

  /** Cantos da mira onde o nome sorteado para. */
  private pintarMira(u: number) {
    const { c } = this
    const [x, y] = this.projetar([0, 2.05 * 0.46 + 0.05, -2.05 * 0.92])
    const l = Math.min(this.L * 0.4, u * 2.3)
    const a = u * 0.36
    const q = 14
    c.strokeStyle = COR.sol
    c.lineWidth = 3
    c.lineCap = 'round'
    c.beginPath()
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      c.moveTo(x + sx * l, y + sy * (a - q))
      c.lineTo(x + sx * l, y + sy * a)
      c.lineTo(x + sx * (l - q), y + sy * a)
    }
    c.stroke()
  }
}
