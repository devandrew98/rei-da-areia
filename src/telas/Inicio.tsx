// Tela inicial: o cartaz de praia e os botões para começar ou continuar.
import { Icone } from '../componentes/Icone.tsx'
import { CenaPraia } from '../desenhos/CenaPraia.tsx'
import { coroaSvg, svgParaUrl } from '../desenhos/ouro.ts'
import { useCorDaBarra } from '../efeitos/celular.ts'
import { usarDados } from '../estado/dados.ts'
import { placarValendo } from '../regras/jogo.ts'
import type { Sessao } from '../regras/tipos.ts'
import '../estilo/inicio.css'

interface Props {
  aoComecar: () => void
  aoContinuar: () => void
  aoFazerFoto: () => void
  aoVerNoites: () => void
  aoAbrirVoz: () => void
}

/** No computador o título é grande e desce mais: o horizonte acompanha, para nada ficar em cima do mar. */
const telaLarga = () => matchMedia('(min-height: 561px) and (orientation: landscape)').matches

export function Inicio({ aoComecar, aoContinuar, aoFazerFoto, aoVerNoites, aoAbrirVoz }: Props) {
  const { sessao, noites } = usarDados()
  useCorDaBarra('#ffc914')
  return (
    <main className="tela inicio">
      <CenaPraia horizonte={telaLarga() ? 0.5 : 0.45} />
      <header className="inicio-titulo">
        <img src={svgParaUrl(coroaSvg)} alt="" />
        <h1>
          <span>Rei da</span> <span>Arena</span>
        </h1>
        <p>Sorteio, placar e campeões do futevôlei</p>
      </header>
      <div className="inicio-acoes">
        {sessao && <Continuar sessao={sessao} aoContinuar={aoContinuar} />}
        <button type="button" className="botao coral grande largo" onClick={aoComecar}>
          {sessao ? 'Começar outro' : 'Começar futevôlei'}
        </button>
        <button type="button" className="botao claro largo" onClick={aoFazerFoto}>
          <Icone nome="camera" /> Foto dos campeões
        </button>
        <div className="inicio-extras">
          <button type="button" className="texto-botao" onClick={aoAbrirVoz}>Voz do locutor</button>
          {noites.length > 0 && <button type="button" className="texto-botao" onClick={aoVerNoites}>Noites anteriores</button>}
        </div>
      </div>
    </main>
  )
}

/** Cartão do futevôlei que ficou aberto. */
function Continuar({ sessao, aoContinuar }: { sessao: Sessao; aoContinuar: () => void }) {
  const nome = (id: string) => sessao.jogadores.find((j) => j.id === id)?.nome ?? '?'
  const { sol, mar, numero } = sessao.partida
  const placar = placarValendo(sessao.partida)
  return (
    <button type="button" className="continuar" onClick={aoContinuar}>
      <b>Continuar o jogo {numero}</b>
      <small>
        {sol.map(nome).join(' e ')} contra {mar.map(nome).join(' e ')}
      </small>
      <i>
        {placar.sol}×{placar.mar}
      </i>
    </button>
  )
}
