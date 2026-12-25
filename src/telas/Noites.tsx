// Noites anteriores: toque numa delas para rever o pódio, o ranking e refazer a foto.
import { useState } from 'react'
import { Icone } from '../componentes/Icone.tsx'
import { Painel } from '../componentes/Painel.tsx'
import { nomesDe } from '../componentes/TextoDaDupla.ts'
import { useCorDaBarra, useVoltar } from '../efeitos/celular.ts'
import { apagarNoite, usarDados } from '../estado/dados.ts'
import { campeoes, empatadosNoTopo } from '../regras/ranking.ts'
import type { Sessao } from '../regras/tipos.ts'
import '../estilo/cadastro.css'
import '../estilo/noites.css'

const dia = (s: Sessao) => new Date(s.criadaEm).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })

export function Noites({ aoVoltar, aoAbrir }: { aoVoltar: () => void; aoAbrir: (id: string) => void }) {
  const { noites } = usarDados()
  const [apagar, setApagar] = useState<Sessao | null>(null)
  useVoltar(aoVoltar)
  useCorDaBarra('#f3d79b')

  return (
    <main className="tela cadastro">
      <header className="cadastro-topo">
        <button type="button" className="redondo" aria-label="Voltar" onClick={aoVoltar}>
          <Icone nome="voltar" />
        </button>
        <h1>Noites anteriores</h1>
      </header>
      <div className="cadastro-corpo">
        {noites.length === 0 && <p className="painel-texto">Quando você finalizar um futevôlei, ele aparece aqui.</p>}
        <ul className="noites">
          {noites.map((s) => {
            const vitorias = empatadosNoTopo(s)[0]?.vitorias ?? 0
            return (
              <li key={s.id}>
                <button type="button" className="noite" onClick={() => aoAbrir(s.id)}>
                  <small>{dia(s)}</small>
                  <b>{nomesDe(s, campeoes(s))}</b>
                  <span>
                    {vitorias} {vitorias === 1 ? 'vitória' : 'vitórias'} em {s.resultados.length} {s.resultados.length === 1 ? 'jogo' : 'jogos'}
                  </span>
                  {s.config.turma && <span className="noite-turma">{s.config.turma}</span>}
                </button>
                <button type="button" className="redondo" aria-label={`Apagar a noite de ${dia(s)}`} onClick={() => setApagar(s)}>
                  <Icone nome="lixo" tamanho={21} />
                </button>
              </li>
            )
          })}
        </ul>
      </div>
      {apagar && (
        <Painel titulo="Apagar esta noite?" aoFechar={() => setApagar(null)}>
          <p className="painel-texto">A noite de {dia(apagar)} some deste aparelho e não dá para recuperar.</p>
          <div className="painel-escolhas">
            <button type="button" className="botao largo" onClick={() => setApagar(null)}>Manter</button>
            <button type="button" className="botao coral largo" onClick={() => { apagarNoite(apagar.id); setApagar(null) }}>Apagar</button>
          </div>
        </Painel>
      )}
    </main>
  )
}
