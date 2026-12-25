// As escolhas de regras (pontos, "vai a 3", derrotas). Usadas no cadastro e no painel durante o jogo.
import { useState } from 'react'
import type { Config } from '../regras/tipos.ts'
import { Icone } from './Icone.tsx'

const PONTOS = [7, 10, 12, 15, 20]

/** Botão de liga e desliga. */
export function Chave({ ligado, aoMudar, titulo, detalhe }: { ligado: boolean; aoMudar: (v: boolean) => void; titulo: string; detalhe?: string }) {
  return (
    <button type="button" role="switch" aria-checked={ligado} className="chave" onClick={() => aoMudar(!ligado)}>
      <span>
        {titulo}
        {detalhe && <small>{detalhe}</small>}
      </span>
      <i />
    </button>
  )
}

interface PropsPontos {
  valor: number
  aoMudar: (pontos: number) => void
  /** Durante o jogo não dá para escolher uma meta que alguém já alcançou */
  minimo?: number
}

export function EscolherPontos({ valor, aoMudar, minimo = 1 }: PropsPontos) {
  const [outro, setOutro] = useState(!PONTOS.includes(valor))
  return (
    <>
      <div className="pontos" role="radiogroup" aria-label="Pontos para ganhar o jogo">
        {PONTOS.map((p) => (
          <button key={p} type="button" role="radio" aria-checked={!outro && valor === p} disabled={p < minimo} style={p < minimo ? { opacity: 0.35 } : undefined}
            onClick={() => { setOutro(false); aoMudar(p) }}>
            {p}
          </button>
        ))}
        <button type="button" role="radio" aria-checked={outro} className="outro" onClick={() => setOutro(true)}>
          Outro
        </button>
      </div>
      {outro && (
        <div className="contador">
          <button type="button" aria-label="Menos um ponto" disabled={valor <= Math.max(3, minimo)} onClick={() => aoMudar(valor - 1)}>
            <Icone nome="menos" />
          </button>
          <b aria-live="polite">{valor}</b>
          <button type="button" aria-label="Mais um ponto" disabled={valor >= 50} onClick={() => aoMudar(valor + 1)}>
            <Icone nome="mais" />
          </button>
        </div>
      )}
    </>
  )
}

/** Texto do "vai a 3" com os números da meta escolhida. */
export const textoVaiA3 = (c: Config) => `Empatou em ${c.pontos - 1} a ${c.pontos - 1}, vai a 3`
