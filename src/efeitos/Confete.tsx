// Chuva de confete em canvas. "jorros" são estouros que saem de baixo; "chuva" cai de cima por um tempo.
import { useEffect, useRef } from 'react'
import { COR } from '../marca.ts'

const CORES = [COR.sol, COR.mar, COR.coral, COR.branco, COR.solClaro, COR.marClaro]
/** Quanto dura a chuva, em segundos: depois o celular descansa. */
const TEMPO_DA_CHUVA = 14

interface Papel {
  x: number
  y: number
  vx: number
  vy: number
  giro: number
  vgiro: number
  tomba: number
  tamanho: number
  cor: string
  redondo: boolean
}

export function Confete({ jorros = 2, chuva = false, atraso = 0 }: { jorros?: number; chuva?: boolean; atraso?: number }) {
  const tela = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const canvas = tela.current!
    const c = canvas.getContext('2d')!
    // Papel voando não precisa de nitidez: com menos pixels, o celular fica livre para o resto.
    const densidade = Math.min(devicePixelRatio, 1.5)
    let L = 0
    let A = 0
    const medir = () => {
      L = canvas.clientWidth
      A = canvas.clientHeight
      canvas.width = L * densidade
      canvas.height = A * densidade
    }
    const olheiro = new ResizeObserver(medir)
    olheiro.observe(canvas)
    medir()

    const papeis: Papel[] = []
    const criar = (x: number, y: number, vx: number, vy: number): Papel => ({
      x, y, vx, vy,
      giro: Math.random() * 6.3, vgiro: (Math.random() - 0.5) * 9, tomba: Math.random() * 6.3,
      tamanho: 6 + Math.random() * 7, cor: CORES[Math.floor(Math.random() * CORES.length)], redondo: Math.random() < 0.25,
    })
    const estourar = () => {
      for (const lado of [0, 1])
        for (let i = 0; i < 55; i++) {
          const forca = A * (0.75 + Math.random() * 0.75)
          const abre = (0.08 + Math.random() * 0.5) * (lado ? -1 : 1)
          papeis.push(criar(lado ? L + 10 : -10, A * 0.92, Math.sin(abre) * forca, -Math.cos(abre) * forca))
        }
    }

    const inicio = performance.now() + atraso
    let feitos = 0
    let antes = inicio
    let proximaGota = 0
    let quadro = 0
    const laco = (agora: number) => {
      quadro = requestAnimationFrame(laco)
      if (agora < inicio) return
      const dt = Math.min((agora - antes) / 1000, 0.04)
      antes = agora
      const s = (agora - inicio) / 1000
      while (feitos < jorros && s > feitos * 0.55) {
        feitos++
        estourar()
      }
      const chovendo = chuva && s < TEMPO_DA_CHUVA
      if (chovendo && s > proximaGota && papeis.length < 130) {
        proximaGota = s + 0.06
        papeis.push(criar(Math.random() * L, -14, (Math.random() - 0.5) * 60, 60 + Math.random() * 90))
      }
      c.setTransform(densidade, 0, 0, densidade, 0, 0)
      c.clearRect(0, 0, L, A)
      for (let i = papeis.length - 1; i >= 0; i--) {
        const p = papeis[i]
        p.vy += 620 * dt
        p.vx *= 1 - 1.4 * dt
        p.vy = Math.min(p.vy * (1 - 0.7 * dt), 230) // o papel não cai mais rápido que isso
        p.x += (p.vx + Math.sin(s * 2 + p.tomba) * 24) * dt
        p.y += p.vy * dt
        p.giro += p.vgiro * dt
        p.tomba += 6 * dt
        if (p.y > A + 20) {
          papeis.splice(i, 1)
          continue
        }
        const cos = Math.cos(p.giro) * densidade
        const sen = Math.sin(p.giro) * densidade
        const tombo = Math.cos(p.tomba) // tombando no ar
        c.setTransform(cos, sen, -sen * tombo, cos * tombo, p.x * densidade, p.y * densidade)
        c.fillStyle = p.cor
        if (p.redondo) {
          c.beginPath()
          c.arc(0, 0, p.tamanho / 2, 0, 6.3)
          c.fill()
        } else c.fillRect(-p.tamanho / 2, -p.tamanho / 3.2, p.tamanho, p.tamanho / 1.6)
      }
      if (!chovendo && feitos >= jorros && !papeis.length) cancelAnimationFrame(quadro)
    }
    quadro = requestAnimationFrame(laco)
    return () => {
      cancelAnimationFrame(quadro)
      olheiro.disconnect()
    }
  }, [jorros, chuva, atraso])

  return <canvas ref={tela} className="confete" aria-hidden="true" />
}
