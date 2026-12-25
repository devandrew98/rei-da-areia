// Mão do par ou ímpar: punho fechado ou de 1 a 5 dedos, com os dedos esticando na hora.
const DEDOS = [
  { x: 30, giro: -9, alto: 58 }, // indicador
  { x: 52, giro: -3, alto: 66 }, // médio
  { x: 74, giro: 4, alto: 60 }, // anelar
  { x: 95, giro: 12, alto: 47 }, // mínimo
]

export function Mao({ dedos, cor, virada = false }: { dedos: number; cor: string; virada?: boolean }) {
  const traco = { stroke: '#06263f', strokeWidth: 5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }
  return (
    <svg className="mao" viewBox="-14 -6 150 172" style={virada ? { transform: 'scaleX(-1)' } : undefined} aria-hidden="true">
      {DEDOS.map((d, i) => {
        const aberto = i < Math.min(dedos, 4)
        const alto = aberto ? d.alto : 16
        return (
          <g key={d.x} transform={`rotate(${aberto ? d.giro : 0} ${d.x} 84)`}>
            <rect x={d.x - 10.5} y={84 - alto} width="21" height={alto + 24} rx="10.500" fill={cor} {...traco} style={{ transition: 'all .16s cubic-bezier(.2,1.6,.4,1)' }} />
          </g>
        )
      })}
      {/* palma e punho */}
      <path d="M18 84h88v34c0 16-9 24-20 28v18H40v-18c-13-5-22-14-22-30Z" fill={cor} {...traco} />
      {/* polegar: aberto só no 5; senão, dobrado por cima da palma */}
      {dedos === 5 ? (
        <path d="M22 122C6 114-2 104-6 92c-3-10 9-16 15-7 5 8 9 11 15 14" fill={cor} {...traco} />
      ) : (
        <path d="M22 108c8-9 22-9 33-5 11 4 9 17-2 16-9-1-13 0-18 5" fill={cor} {...traco} />
      )}
      <path d="M40 152h46" {...traco} fill="none" opacity=".35" />
    </svg>
  )
}
