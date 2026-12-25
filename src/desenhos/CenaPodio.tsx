// O pódio na praia, degrau por degrau. "ate" diz o que já apareceu:
// 0 nada, 1 terceiro lugar, 2 segundo lugar, 3 campeões com coroa e troféu.
import { useEffect, useRef, type ReactNode } from 'react'
import { POSES, bonecoSvg } from './boneco.ts'
import { COROA_URL, DEGRAUS, TROFEU_URL, degrauSvg, lugarDoTrofeu, lugares, poseDoCampeao, raios, topoDaCabeca, visualDe } from './podio.ts'
import { areia, ceu } from './praia.ts'

interface Props {
  /** Quantas pessoas em cada degrau */
  pessoas: number[]
  ate: number
  /** Pixels ocupados por título e botões: o pódio se ajeita no que sobra */
  livre: { cima: number; baixo: number; esquerda: number }
  /** O que escrever embaixo de cada degrau */
  legendas: ReactNode[]
}

/** Altura do texto embaixo de cada degrau. */
const LEGENDA = 74

export function CenaPodio({ pessoas, ate, livre, legendas }: Props) {
  const caixa = useRef<HTMLDivElement>(null)
  const svg = useRef<SVGSVGElement>(null)

  useEffect(() => {
    const alvo = caixa.current!
    const enquadrar = () => {
      const { width, height } = alvo.getBoundingClientRect()
      if (!width || !height) return
      // Do troféu lá no alto até o pé do pódio são 346 unidades; de um lado a outro, 372.
      const sobra = height - livre.cima - livre.baixo - LEGENDA
      const escala = Math.max(0.45, Math.min((width - livre.esquerda) / 372, sobra / 346, 2.1))
      const horizonte = Math.min(height * (livre.esquerda ? 0.6 : 0.47), height - livre.baixo - LEGENDA - 204 * escala)
      const largura = width / escala
      svg.current!.setAttribute('viewBox', `${-largura / 2 - livre.esquerda / 2 / escala} ${-horizonte / escala} ${largura} ${height / escala}`)
      // As legendas são HTML: estas medidas mantêm cada uma embaixo do seu degrau.
      alvo.style.setProperty('--u', `${escala}px`)
      alvo.style.setProperty('--h', `${horizonte}px`)
      alvo.style.setProperty('--meio', `${(width + livre.esquerda) / 2}px`)
    }
    const olheiro = new ResizeObserver(enquadrar)
    olheiro.observe(alvo)
    enquadrar()
    return () => olheiro.disconnect()
  }, [livre.cima, livre.baixo, livre.esquerda])

  const trofeu = lugarDoTrofeu(pessoas[0] ?? 1)
  const desenhoDoTrofeu = <image className="podio-trofeu" href={TROFEU_URL} x={trofeu.x} y={trofeu.y} width={trofeu.largura} height={trofeu.altura} />
  return (
    <div ref={caixa} className="podio">
      <svg ref={svg} aria-hidden="true" preserveAspectRatio="xMidYMid slice">
        <g dangerouslySetInnerHTML={{ __html: ceu }} />
        <g transform="translate(0 -40)">
          <g className={`podio-raios ${ate >= 3 ? 'acesos' : ''}`} dangerouslySetInnerHTML={{ __html: raios }} />
        </g>
        <g dangerouslySetInnerHTML={{ __html: areia }} />
        {[2, 1, 0].map((i) => {
          if (!pessoas[i] || ate < 3 - i) return null
          return (
            <g key={i} className="podio-degrau">
              <ellipse cx={DEGRAUS[i].x} cy="197" rx="66" ry="6" fill="#b98a45" opacity=".6" />
              <g dangerouslySetInnerHTML={{ __html: degrauSvg(i) }} />
              {lugares(i, pessoas[i]).map((p, k) => (
                <g key={k} transform={`translate(${p.x} ${p.y}) scale(${p.escala})`}>
                  <g className={i === 0 ? 'podio-pulo' : ''} style={{ animationDelay: `${0.5 + k * 0.17}s` }}>
                    <g dangerouslySetInnerHTML={{ __html: bonecoSvg(i === 0 ? poseDoCampeao(pessoas[0]) : k % 2 ? POSES.espera : POSES.pose, visualDe(i, k)) }} />
                    {i === 0 && <Coroa k={k} />}
                    {/* campeão sozinho: o troféu pula junto com a mão dele */}
                    {i === 0 && pessoas[0] === 1 && <g transform={`scale(${1 / p.escala}) translate(${-p.x} ${-p.y})`}>{desenhoDoTrofeu}</g>}
                  </g>
                </g>
              ))}
              {i === 0 && pessoas[0] !== 1 && desenhoDoTrofeu}
            </g>
          )
        })}
      </svg>
      <div className="podio-legendas">
        {[1, 0, 2].map((i) => (
          <div key={i} className={ate >= 3 - i && pessoas[i] ? 'visivel' : ''}>
            {legendas[i]}
          </div>
        ))}
      </div>
    </div>
  )
}

/** A coroa despenca do céu e quica na cabeça. As medidas são do boneco em tamanho natural. */
function Coroa({ k }: { k: number }) {
  const c = topoDaCabeca({ x: 0, y: 0, escala: 1 })
  return <image className="podio-coroa" style={{ animationDelay: `${0.75 + k * 0.22}s` }} href={COROA_URL} x={c.x - c.largura / 2} y={c.y - c.largura * 0.65} width={c.largura} height={c.largura * 0.75} />
}
