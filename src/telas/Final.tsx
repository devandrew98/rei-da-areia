// O grande final: terceiro, segundo, rufar de tambor e... os campeões, com coroa e troféu.
import { useEffect, useRef, useState } from 'react'
import { Ajustado } from '../componentes/Ajustado.tsx'
import { Icone } from '../componentes/Icone.tsx'
import { Painel } from '../componentes/Painel.tsx'
import { ListaDeJogos, Tabela } from '../componentes/Tabela.tsx'
import { nomeDe, nomesDe } from '../componentes/TextoDaDupla.ts'
import { CenaPodio } from '../desenhos/CenaPodio.tsx'
import { Confete } from '../efeitos/Confete.tsx'
import { useSomDeShow } from '../efeitos/audio.ts'
import { useCorDaBarra, useTelaAcesa, useVoltar, vibrar } from '../efeitos/celular.ts'
import { compartilharTexto, textoDoRanking } from '../efeitos/compartilhar.ts'
import { calar, duracaoDaFala, narrar } from '../efeitos/narrador.ts'
import * as som from '../efeitos/som.ts'
import { lerDados } from '../estado/dados.ts'
import { falas } from '../regras/falas.ts'
import { campeoes, duplaDaNoite, empatadosNoTopo, maiorSequencia, melhoresNoSaldo, podio } from '../regras/ranking.ts'
import type { Sessao } from '../regras/tipos.ts'
import '../estilo/final.css'

interface Props {
  sessao: Sessao
  /** false = mostra direto o resultado, sem repetir a cerimônia (noites antigas) */
  comCerimonia: boolean
  aoFazerFoto: () => void
  aoFechar: () => void
  /** Só existe logo depois de finalizar: volta para o jogo se foi engano */
  aoReabrir?: () => void
  /** Troca os campeões quando deu empate no topo */
  aoDesempatar: (ids: string[]) => void
}

/** 0 fim de jogo, 1 terceiro, 2 segundo, 3 suspense, 4 campeões */
type Ato = 0 | 1 | 2 | 3 | 4

const vitorias = (n: number) => `${n} ${n === 1 ? 'vitória' : 'vitórias'}`

function duracao(s: Sessao): string {
  const minutos = Math.max(1, Math.round(((s.terminadaEm ?? Date.now()) - s.criadaEm) / 60000))
  if (minutos < 60) return `${minutos} min`
  return `${Math.floor(minutos / 60)}h${String(minutos % 60).padStart(2, '0')}`
}

/** Quanto o título (em cima) e os botões (embaixo) ocupam, conforme a tela e o número de campeões. */
function espacoLivre(quantos: number) {
  const { innerWidth: L, innerHeight: A } = window
  if (A <= 520 && L >= 620) return { cima: 8, baixo: 4, esquerda: 0 } // celular deitado: título de um lado, botões do outro
  if (L >= 900 && L > A) return { cima: 24, baixo: 20, esquerda: L * 0.38 } // computador: tudo à esquerda, pódio grande à direita
  const letra = A <= 700 ? Math.min(84, Math.max(34, L * 0.11)) : Math.min(104, Math.max(42, L * 0.136))
  return { cima: (A <= 700 ? 40 : 72) + letra * Math.min(quantos, 3), baixo: 166, esquerda: 0 }
}

export function Final({ sessao, comCerimonia, aoFazerFoto, aoFechar, aoReabrir, aoDesempatar }: Props) {
  const degraus = podio(sessao)
  const donos = campeoes(sessao)
  const [ato, setAto] = useState<Ato>(comCerimonia ? 0 : 4)
  const [ranking, setRanking] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const pular = useRef(() => {})
  useTelaAcesa()
  useVoltar(aoFechar)
  useCorDaBarra('#ffc914')
  useSomDeShow(comCerimonia && (lerDados().ajustes.sons || lerDados().ajustes.narrador))

  useEffect(() => {
    if (!comCerimonia) return
    let vivo = true
    let soltar = () => {}
    const interrompido = new Promise<void>((r) => (soltar = r))
    const segundos = (s: number) => Promise.race([new Promise((r) => setTimeout(r, s * 1000)), interrompido])
    const nomes = (ids: string[]) => ids.map((id) => nomeDe(sessao, id))

    const coroar = () => {
      setAto(4)
      som.impacto('sol')
      som.fanfarra()
      som.torcida(4)
      donos.forEach((_, k) => setTimeout(som.coroa, 1300 + k * 220))
      vibrar([80, 50, 80, 50, 80, 50, 400])
      void narrar(falas.campeoes(nomes(donos), nomesDe(sessao, donos), vitorias(degraus[0]?.[0].vitorias ?? 0)))
    }
    pular.current = () => {
      if (!vivo) return
      vivo = false
      calar()
      som.cortarSons()
      soltar()
      coroar()
    }
    async function cerimonia() {
      som.apito(0.35, 0.35, 0.9)
      void narrar(falas.fimDeJogo())
      await segundos(Math.max(1.6, duracaoDaFala(falas.fimDeJogo()) + 0.2))
      for (const i of [2, 1] as const) {
        if (!vivo) return
        if (!degraus[i]) continue
        setAto(i === 2 ? 1 : 2)
        som.impacto(i === 2 ? 'fora' : 'mar')
        vibrar(60)
        const ids = degraus[i].flatMap((l) => l.ids)
        const fala = falas.lugar(i === 2 ? 3 : 2, nomes(ids), nomesDe(sessao, ids))
        await Promise.race([Promise.all([narrar(fala), segundos(1.4)]), segundos(Math.max(2.9, duracaoDaFala(fala) + 0.2))])
      }
      if (!vivo) return
      setAto(3)
      // O tambor rufa até a frase terminar, e mais um instante de suspense.
      const suspense = Math.max(2, duracaoDaFala(falas.suspense()) + 0.5)
      som.tambor(suspense)
      void narrar(falas.suspense())
      await segundos(suspense)
      if (!vivo) return
      vivo = false
      coroar()
    }
    void cerimonia()
    return () => {
      if (vivo) som.cortarSons() // foi direto para a foto, no meio da cerimônia
      vivo = false
      soltar()
      calar()
    }
    // A cerimônia acontece uma vez só.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const topo = empatadosNoTopo(sessao)
  const noSaldo = melhoresNoSaldo(sessao)
  const desempatado = sessao.campeoesEscolhidos.length > 0
  const daParaDesempatar = topo.length > 1 && noSaldo.length < topo.flatMap((l) => l.ids).length
  const sequencia = maiorSequencia(sessao)
  const dupla = sessao.config.modo === 'rodizio' ? duplaDaNoite(sessao) : null
  const comFoto = sessao.config.foto !== false

  const mandar = async () => {
    if ((await compartilharTexto(textoDoRanking(sessao))) === 'copiado') setCopiado(true)
  }

  return (
    <main className={`tela final ato-${ato}`}>
      <CenaPodio
        pessoas={degraus.map((d) => d.flatMap((l) => l.ids).length)}
        ate={ato === 4 ? 3 : Math.min(ato, 2)}
        livre={espacoLivre(donos.length)}
        legendas={degraus.map((d, i) => (
          <>
            {i > 0 && <b>{nomesDe(sessao, d.flatMap((l) => l.ids))}</b>}
            <span>{vitorias(d[0].vitorias)}</span>
          </>
        ))}
      />
      {ato === 4 && <Confete jorros={comCerimonia ? 4 : 1} chuva={comCerimonia} />}

      <header className="final-topo">
        {ato === 4 && (
          <button type="button" className="redondo" aria-label="Fechar" onClick={aoFechar}>
            <Icone nome="fechar" />
          </button>
        )}
        <span style={{ flex: 1 }} />
        {ato < 4 && <button type="button" className="final-pular" onClick={() => pular.current()}>Pular</button>}
      </header>

      <div className="final-titulo" aria-live="polite">
        {ato === 0 && (
          <div key="fim">
            <h1>Fim de jogo!</h1>
            <p>{sessao.resultados.length} {sessao.resultados.length === 1 ? 'jogo' : 'jogos'} em {duracao(sessao)} de areia</p>
          </div>
        )}
        {ato === 1 && <h1 key="3">3º lugar</h1>}
        {ato === 2 && <h1 key="2">2º lugar</h1>}
        {ato === 3 && <h1 key="s" className="final-suspense">E quem reinou na arena foi…</h1>}
        {ato === 4 && (
          <div key="c" className="final-campeoes">
            <p>1º lugar</p>
            <h1 className={donos.length > 2 ? 'muitos' : ''}>
              {donos.length > 3 ? nomesDe(sessao, donos) : donos.map((id) => <Ajustado key={id}>{nomeDe(sessao, id)}</Ajustado>)}
            </h1>
          </div>
        )}
      </div>

      {ato === 4 && (
        <footer className="final-pe">
          {daParaDesempatar && (
            <button type="button" className="texto-botao" onClick={() => aoDesempatar(desempatado ? [] : noSaldo)}>
              {desempatado ? 'Dividir o título entre os empatados' : 'Deu empate: decidir no saldo de pontos'}
            </button>
          )}
          {/* Desligou a foto nas regras? Ela fica como opção pequena, e o destaque vai para mandar o resultado. */}
          {comFoto ? (
            <button type="button" className="botao coral grande largo" onClick={aoFazerFoto}><Icone nome="camera" /> Fazer a foto</button>
          ) : (
            <button type="button" className="botao coral grande largo" onClick={mandar}><Icone nome={copiado ? 'certo' : 'enviar'} /> {copiado ? 'Copiado!' : 'Mandar resultado'}</button>
          )}
          <div className="final-botoes">
            <button type="button" className="botao claro menor" onClick={() => setRanking(true)}><Icone nome="trofeu" tamanho={20} /> Ranking</button>
            {comFoto ? (
              <button type="button" className="botao claro menor" onClick={mandar}><Icone nome={copiado ? 'certo' : 'enviar'} tamanho={20} /> {copiado ? 'Copiado!' : 'Mandar'}</button>
            ) : (
              <button type="button" className="botao claro menor" onClick={aoFazerFoto}><Icone nome="camera" tamanho={20} /> Foto</button>
            )}
          </div>
        </footer>
      )}
      {/* Está com pressa? Não precisa ver a cerimônia toda para chegar na foto. */}
      {ato < 4 && comFoto && (
        <button type="button" className="botao claro final-direto" onClick={aoFazerFoto}><Icone nome="camera" /> Ir direto para a foto</button>
      )}

      {ranking && (
        <Painel titulo="Como foi a noite" aoFechar={() => setRanking(false)}
          rodape={aoReabrir && <button type="button" className="texto-botao" onClick={aoReabrir}>Finalizou sem querer? Voltar ao jogo</button>}>
          <ul className="destaques">
            {sequencia && sequencia.seguidas > 1 && (
              <li><span>Maior sequência</span><b>{nomesDe(sessao, sequencia.vencedores)}</b> {sequencia.seguidas} seguidas</li>
            )}
            {dupla && dupla.vitorias > 1 && <li><span>Dupla que mais ganhou junta</span><b>{nomesDe(sessao, dupla.ids)}</b> {vitorias(dupla.vitorias)}</li>}
          </ul>
          <Tabela sessao={sessao} />
          <h3 className="painel-titulo">Jogos</h3>
          <ListaDeJogos sessao={sessao} />
        </Painel>
      )}
    </main>
  )
}
