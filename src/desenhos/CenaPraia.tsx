// Tela inicial viva: um rali de futevôlei que nunca termina.
// O React só monta o SVG; quem mexe nos jogadores e na bola é o laço de animação.
import { useEffect, useRef } from 'react'
import { POSES, VISUAIS, criarBoneco, misturar, type NomeDaPose } from './boneco.ts'
import { bolaSvg, svgParaUrl } from './ouro.ts'
import { areia, ceu, quadra, rede } from './praia.ts'

const BOLA = 24 // tamanho da bola na cena
const ESCALA = 0.72

/** Cada jogador: onde fica, para que lado olha e qual jogada faz. */
const JOGADORES: { x: number; y: number; virado: boolean; visual: number; jogada: NomeDaPose; pulo: number }[] = [
  { x: -146, y: 178, virado: false, visual: 0, jogada: 'peito', pulo: 0 },
  { x: -82, y: 194, virado: false, visual: 1, jogada: 'cabeceio', pulo: 16 },
  { x: 142, y: 176, virado: true, visual: 2, jogada: 'pe', pulo: 0 },
  { x: 78, y: 192, virado: true, visual: 3, jogada: 'shark', pulo: 12 },
]

/** O rali: quem toca na bola, em que ordem, e quanto tempo ela voa até o próximo. */
const TOQUES = [
  { quem: 1, voo: 1.15, altura: 74 }, // cabeceia por cima da rede
  { quem: 2, voo: 1.0, altura: 92 }, // levanta com o pé
  { quem: 3, voo: 0.72, altura: 14 }, // shark attack!
  { quem: 0, voo: 1.1, altura: 84 }, // mata no peito
]
const VOLTA = TOQUES.reduce((s, t) => s + t.voo, 0)

/** Ponto em que cada jogador encosta na bola. */
function contato(i: number): [number, number] {
  const j = JOGADORES[i]
  const lado = j.virado ? -1 : 1
  const no = {
    cabeceio: [36, -160], pe: [58, -58], shark: [46, -170], peito: [12, -122],
  }[j.jogada as 'cabeceio' | 'pe' | 'shark' | 'peito']
  return [j.x + no[0] * ESCALA * lado, j.y - j.pulo + no[1] * ESCALA]
}

const suave = (t: number) => t * t * (3 - 2 * t)

export function CenaPraia({ horizonte = 0.45 }: { horizonte?: number }) {
  const svg = useRef<SVGSVGElement>(null)
  const fundo = useRef<SVGGElement>(null)
  const frente = useRef<SVGGElement>(null)
  const bola = useRef<SVGImageElement>(null)
  const sombra = useRef<SVGEllipseElement>(null)

  // A "câmera": no celular mostra a quadra inteira; no computador, mais praia dos lados.
  useEffect(() => {
    const alvo = svg.current!
    const enquadrar = () => {
      const { width, height } = alvo.getBoundingClientRect()
      if (!width || !height) return
      const proporcao = width / height
      const largura = Math.max(410, 600 * proporcao)
      const altura = largura / proporcao
      alvo.setAttribute('viewBox', `${-largura / 2} ${-altura * horizonte} ${largura} ${altura}`)
    }
    const olheiro = new ResizeObserver(enquadrar)
    olheiro.observe(alvo)
    enquadrar()
    return () => olheiro.disconnect()
  }, [horizonte])

  useEffect(() => {
    // Quem está mais ao fundo é desenhado antes da rede.
    const bonecos = JOGADORES.map((j) => criarBoneco(j.y < 185 ? fundo.current! : frente.current!, VISUAIS[j.visual]))
    const parado = matchMedia('(prefers-reduced-motion: reduce)').matches
    const inicio = performance.now()
    let quadro = 0

    const desenhar = (agora: number) => {
      const tempo = parado ? 2.25 : ((agora - inicio) / 1000) % VOLTA

      // Em qual toque estamos, e quanto do voo já passou
      let i = 0
      let t = tempo
      while (t > TOQUES[i].voo) t -= TOQUES[i++].voo
      const de = contato(TOQUES[i].quem)
      const para = contato(TOQUES[(i + 1) % TOQUES.length].quem)
      const f = t / TOQUES[i].voo
      const x = de[0] + (para[0] - de[0]) * f
      const y = de[1] + (para[1] - de[1]) * f - 4 * TOQUES[i].altura * f * (1 - f)
      bola.current!.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((tempo * 300) % 360).toFixed(0)})`)
      sombra.current!.setAttribute('cx', x.toFixed(1))
      sombra.current!.setAttribute('rx', (5 + Math.max(0, 9 + y / 22)).toFixed(1))

      JOGADORES.forEach((j, n) => {
        // Quanto falta (ou já passou) para o toque deste jogador
        let quando = 0
        for (const toque of TOQUES) {
          if (toque.quem === n) break
          quando += toque.voo
        }
        let d = tempo - quando
        if (d > VOLTA / 2) d -= VOLTA
        if (d < -VOLTA / 2) d += VOLTA
        // Arma a jogada em 0,34 s, volta em 0,5 s
        const forca = d < -0.34 || d > 0.5 ? 0 : d < 0 ? suave(1 + d / 0.34) : suave(1 - d / 0.5)
        const balanco = Math.sin(agora / 320 + n * 1.7) * 1.6
        const pose = misturar(POSES.espera, POSES[j.jogada], forca)
        bonecos[n].posar(pose, j.x, j.y - forca * j.pulo + (1 - forca) * balanco * 0.6, ESCALA, j.virado)
      })
      if (!parado) quadro = requestAnimationFrame(desenhar)
    }
    quadro = requestAnimationFrame(desenhar)
    return () => {
      cancelAnimationFrame(quadro)
      fundo.current?.replaceChildren()
      frente.current?.replaceChildren()
    }
  }, [])

  return (
    <svg ref={svg} className="cena" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <g dangerouslySetInnerHTML={{ __html: ceu + areia + quadra }} />
      <g>
        {JOGADORES.map((j) => (
          <ellipse key={j.x} cx={j.x} cy={j.y + 1} rx="26" ry="5" fill="#b98a45" opacity=".55" />
        ))}
        <ellipse ref={sombra} cy="196" ry="3.500" rx="9" fill="#b98a45" opacity=".6" />
      </g>
      <g ref={fundo} />
      <g dangerouslySetInnerHTML={{ __html: rede }} />
      <g ref={frente} />
      <image ref={bola} href={svgParaUrl(bolaSvg)} x={-BOLA / 2} y={-BOLA / 2} width={BOLA} height={BOLA} />
    </svg>
  )
}
