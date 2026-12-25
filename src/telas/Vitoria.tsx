// Acabou um jogo: a cor de quem ganhou toma a tela inteira.
import { useEffect } from 'react'
import { Ajustado } from '../componentes/Ajustado.tsx'
import { Icone } from '../componentes/Icone.tsx'
import { nomeDe, nomesDe } from '../componentes/TextoDaDupla.ts'
import { coroaSvg, svgParaUrl } from '../desenhos/ouro.ts'
import { Confete } from '../efeitos/Confete.tsx'
import { vibrar } from '../efeitos/celular.ts'
import { narrar } from '../efeitos/narrador.ts'
import * as som from '../efeitos/som.ts'
import { jogar } from '../estado/dados.ts'
import { preverProximos, proximoJogo } from '../regras/jogo.ts'
import type { Resultado, Sessao } from '../regras/tipos.ts'

interface Props {
  sessao: Sessao
  aoDesfazer: () => void
  aoFinalizar: () => void
  aoVerRanking: () => void
}

/** "10 a 7", ou "3 a 2 no desempate" */
export const textoDoPlacar = (r: Resultado) =>
  r.desempate ? `${r.desempate[0]} a ${r.desempate[1]} no vai a 3` : `${r.placar[0]} a ${r.placar[1]}`

export function Vitoria({ sessao, aoDesfazer, aoFinalizar, aoVerRanking }: Props) {
  const r = sessao.resultados.at(-1)!
  const proximos = preverProximos(sessao)
  const nomes = r.vencedores.map((id) => nomeDe(sessao, id))

  useEffect(() => {
    som.apito(0.16, 0.7)
    const t = setTimeout(som.vitoria, 520)
    vibrar([60, 50, 60, 50, 260])
    void narrar(`Vitória de ${nomes[0]} e ${nomes[1]}!${r.seguidas > 1 ? ` ${r.seguidas} seguidas!` : ''}`)
    return () => clearTimeout(t)
    // Só uma vez por jogo terminado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function seguir() {
    const depois = jogar('começo do próximo jogo', (s) => proximoJogo(s))
    if (depois?.etapa === 'jogo') som.apito(0.45)
  }

  const parImpar = proximos.situacao === 'parimpar'
  return (
    <section className={`vitoria ${r.ladoVencedor}`} aria-label="Fim de jogo">
      <Confete jorros={2} atraso={250} />
      <div className="vitoria-meio">
        <img className="vitoria-coroa" src={svgParaUrl(coroaSvg)} alt="" />
        <p className="vitoria-titulo">Vitória!</p>
        <h1>
          {nomes.map((n, i) => (
            <Ajustado key={i}>{n}</Ajustado>
          ))}
        </h1>
        <p className="vitoria-placar">
          {textoDoPlacar(r)}
          {r.seguidas > 1 && <span>{r.seguidas} seguidas</span>}
        </p>
      </div>

      <div className="vitoria-pe">
        <p>
          {proximos.situacao === 'revanche' || proximos.ids.every((id) => r.perdedores.includes(id)) ? (
            <>Revanche: <b>{nomesDe(sessao, r.perdedores)}</b> querem de volta</>
          ) : parImpar ? (
            <><b>{nomesDe(sessao, proximos.entre!)}</b> tiram par ou ímpar para jogar com <b>{nomesDe(sessao, proximos.ids)}</b></>
          ) : (
            <>Agora entram <b>{nomesDe(sessao, proximos.ids)}</b></>
          )}
        </p>
        <button type="button" className={`botao grande largo ${r.ladoVencedor === 'sol' ? 'tinta' : 'sol'}`} onClick={seguir}>
          {parImpar ? 'Tirar par ou ímpar' : `Começar o jogo ${r.numero + 1}`}
        </button>
        <div className="vitoria-extras">
          <button type="button" onClick={aoDesfazer}><Icone nome="desfazer" tamanho={20} /> Foi engano</button>
          <button type="button" onClick={aoVerRanking}><Icone nome="trofeu" tamanho={20} /> Ranking</button>
          <button type="button" onClick={aoFinalizar}><Icone nome="bandeira" tamanho={20} /> Finalizar</button>
        </div>
      </div>
    </section>
  )
}
