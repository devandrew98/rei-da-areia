// A lista do ranking, usada no painel, no final da noite e no histórico.
import { nomesDe } from './TextoDaDupla.ts'
import { Icone } from './Icone.tsx'
import { ranking } from '../regras/ranking.ts'
import type { Sessao } from '../regras/tipos.ts'
import '../estilo/ranking.css'

export function Tabela({ sessao }: { sessao: Sessao }) {
  const linhas = ranking(sessao)
  const maximo = Math.max(1, linhas[0]?.vitorias ?? 0)
  return (
    <ol className="tabela">
      {linhas.map((l) => {
        const lider = l.posicao === 1 && l.vitorias > 0
        const jogos = l.vitorias + l.derrotas
        return (
          <li key={l.chave} className={lider ? 'lider' : ''}>
            {/* a barra atrás do nome mostra a proporção de vitórias em relação ao líder */}
            <i style={{ width: `${(l.vitorias / maximo) * 100}%` }} />
            <span className="posicao">{lider ? <Icone nome="coroa" tamanho={26} /> : `${l.posicao}º`}</span>
            <span className="quem">
              <b>{nomesDe(sessao, l.ids)}</b>
              <small>
                {jogos === 0
                  ? 'ainda não jogou'
                  : sessao.config.contarDerrotas
                    ? `${l.derrotas} ${l.derrotas === 1 ? 'derrota' : 'derrotas'}`
                    : `${jogos} ${jogos === 1 ? 'jogo' : 'jogos'}`}
                {jogos > 0 && `, saldo ${l.saldo > 0 ? '+' : ''}${l.saldo}`}
              </small>
            </span>
            <span className="vitorias">
              <b>{l.vitorias}</b> {l.vitorias === 1 ? 'vitória' : 'vitórias'}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

/** Todos os jogos da noite, do último para o primeiro. */
export function ListaDeJogos({ sessao }: { sessao: Sessao }) {
  if (!sessao.resultados.length) return null
  return (
    <ol className="lista-de-jogos" reversed>
      {[...sessao.resultados].reverse().map((r) => (
        <li key={r.numero}>
          <span>{r.numero}</span>
          <p>
            <b>{nomesDe(sessao, r.vencedores)}</b> {r.placar[0]} a {r.placar[1]} {nomesDe(sessao, r.perdedores)}
            {r.desempate && <em> foi a 3: {r.desempate[0]} a {r.desempate[1]}</em>}
          </p>
        </li>
      ))}
    </ol>
  )
}
