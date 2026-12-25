// Confirmação para encerrar a noite. Se tem um jogo pela metade, pergunta o que fazer com ele.
import { Painel } from '../componentes/Painel.tsx'
import { nomesDe } from '../componentes/TextoDaDupla.ts'
import { finalizar, jogoPelaMetade, placarValendo, quemEstaNaFrente } from '../regras/jogo.ts'
import { jogar, largarNoite } from '../estado/dados.ts'
import type { Sessao } from '../regras/tipos.ts'

export function PainelFinalizar({ sessao, aoFechar, aoFinalizar }: { sessao: Sessao; aoFechar: () => void; aoFinalizar: () => void }) {
  const metade = jogoPelaMetade(sessao)
  const lider = metade ? quemEstaNaFrente(sessao) : null
  const jogos = sessao.resultados.length
  const placar = placarValendo(sessao.partida)
  const temCampeao = jogos > 0 || lider !== null

  const encerrar = (contarAtual: boolean) => {
    jogar('fim do futevôlei', (s) => finalizar(s, contarAtual))
    aoFinalizar()
  }

  if (!temCampeao)
    return (
      <Painel titulo="Finalizar futevôlei" aoFechar={aoFechar}>
        <p className="painel-texto">Nenhum jogo terminou ainda, então não tem campeão. Quer largar este futevôlei?</p>
        <div className="painel-escolhas">
          <button type="button" className="botao largo" onClick={aoFechar}>Continuar jogando</button>
          <button type="button" className="botao coral largo" onClick={() => { largarNoite(); aoFechar() }}>Largar e voltar ao início</button>
        </div>
      </Painel>
    )

  return (
    <Painel titulo="Finalizar futevôlei" aoFechar={aoFechar}>
      <p className="painel-texto">
        {metade
          ? `O jogo ${sessao.partida.numero} está ${placar.sol} a ${placar.mar}. O que fazer com ele?`
          : `Foram ${jogos} ${jogos === 1 ? 'jogo' : 'jogos'}. Bora ver quem reinou?`}
      </p>
      <div className="painel-escolhas">
        {metade && lider && (
          <button type="button" className="botao coral largo" onClick={() => encerrar(true)}>
            Dar a vitória para {nomesDe(sessao, sessao.partida[lider])}
          </button>
        )}
        {jogos > 0 && (
          <button type="button" className={`botao largo ${metade && lider ? 'claro' : 'coral'}`} onClick={() => encerrar(false)}>
            {metade ? 'Finalizar sem contar este jogo' : 'Finalizar futevôlei'}
          </button>
        )}
        <button type="button" className="botao largo" onClick={aoFechar}>
          {metade ? 'Voltar e terminar o jogo' : 'Continuar jogando'}
        </button>
      </div>
    </Painel>
  )
}
