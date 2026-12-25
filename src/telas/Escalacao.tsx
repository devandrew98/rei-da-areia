// A escalação: as duas duplas que começam e quem fica de fora.
// No sorteio ela vai sendo preenchida; na montagem à mão, dá para tocar em dois nomes e trocar.
import { Ajustado } from '../componentes/Ajustado.tsx'

interface Props {
  /** Nomes na ordem do sorteio (1º e 3º = sol, 2º e 4º = mar, resto de fora) */
  nomes: string[]
  /** Quantas vagas já foram reveladas */
  colocados: number
  /** Se existir, os nomes viram botões */
  aoTocar?: (posicao: number) => void
  escolhido?: number | null
}

export function Escalacao({ nomes, colocados, aoTocar, escolhido = null }: Props) {
  const vaga = (i: number) => {
    const cheio = i < colocados
    const classe = `vaga ${cheio ? 'cheia' : ''} ${escolhido === i ? 'escolhida' : ''}`
    const conteudo = cheio ? <Ajustado>{nomes[i]}</Ajustado> : <span aria-hidden="true">?</span>
    return aoTocar ? (
      <button key={i} type="button" className={classe} data-vaga={i} aria-pressed={escolhido === i} onClick={() => aoTocar(i)}>
        {conteudo}
      </button>
    ) : (
      <div key={i} className={classe} data-vaga={i}>
        {conteudo}
      </div>
    )
  }

  const fora: number[][] = []
  for (let i = 4; i < nomes.length; i += 2) fora.push(i + 1 < nomes.length ? [i, i + 1] : [i])

  return (
    <div className="escalacao">
      <div className="escalacao-quadra">
        <div className="lado sol">{[0, 2].map(vaga)}</div>
        <b aria-label="contra">×</b>
        <div className="lado mar">{[1, 3].map(vaga)}</div>
      </div>
      {fora.length > 0 && (
        <div className="escalacao-fora">
          <p>De fora, na ordem de entrar</p>
          <div>
            {fora.map((grupo) => (
              <div key={grupo[0]} className="grupo-fora">
                {grupo.map(vaga)}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
