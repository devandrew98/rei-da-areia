// Decide qual tela aparece e liga uma na outra.
import { useState } from 'react'
import { Painel } from './componentes/Painel.tsx'
import { RECENTE, apagarNoite, comecarNoite, desfazer, guardarNoite, jogar, largarNoite, lerDados, usarDados } from './estado/dados.ts'
import * as som from './efeitos/som.ts'
import { legendaAvulsa, legendaDaNoite } from './foto/legenda.ts'
import { ativos, criarSessao, novoId, sortearDeNovo } from './regras/jogo.ts'
import { Cadastro } from './telas/Cadastro.tsx'
import { Final } from './telas/Final.tsx'
import { Foto } from './telas/Foto.tsx'
import { Inicio } from './telas/Inicio.tsx'
import { Jogo } from './telas/Jogo.tsx'
import { Montar } from './telas/Montar.tsx'
import { Noites } from './telas/Noites.tsx'
import { Sorteio } from './telas/Sorteio.tsx'
import { Voz } from './telas/Voz.tsx'

/** "foto" é a da noite que acabou; "fotoAvulsa" abre direto da tela inicial, sem ter marcado jogo. */
type Tela = 'inicio' | 'cadastro' | 'sorteio' | 'montar' | 'jogo' | 'resorteio' | 'final' | 'foto' | 'fotoAvulsa' | 'noites' | 'voz'

export function App() {
  const { sessao, passos, noites, rascunho, mexidoEm } = usarDados()
  // Abriu o app de novo com um jogo rolando há pouco tempo? Volta direto para o placar.
  const [tela, setTela] = useState<Tela>(() => (sessao && Date.now() - mexidoEm < RECENTE ? (sessao.etapa === 'fim' ? 'final' : 'jogo') : 'inicio'))
  const [confirmarOutro, setConfirmarOutro] = useState(false)
  /** A tela da voz abre da inicial e do cadastro, e volta para onde estava */
  const [depoisDaVoz, setDepoisDaVoz] = useState<Tela>('inicio')
  const abrirVoz = (volta: Tela) => { setDepoisDaVoz(volta); setTela('voz') }
  /** A cerimônia só roda na hora em que finaliza; reabrindo o app, mostra direto o resultado. */
  const [festa, setFesta] = useState(false)
  /** Noite do histórico que está aberta (null = a de hoje) */
  const [antiga, setAntiga] = useState<string | null>(null)
  const vista = antiga ? noites.find((n) => n.id === antiga) : sessao

  /** Cria a noite com os nomes na ordem sorteada (ou montada à mão). */
  function comecar(ordem: string[]) {
    const jogadores = rascunho.nomes.map((nome) => ({ id: novoId(), nome, ativo: true }))
    const idDe = (nome: string) => jogadores.find((j) => j.nome === nome)!.id
    comecarNoite(criarSessao(jogadores, ordem.map(idDe), rascunho.config))
    som.apito(0.45)
    setTela('jogo')
  }

  /** Refaz as duplas no meio da noite, sem perder as vitórias. */
  function recomecarDuplas(ordem: string[]) {
    const idDe = (nome: string) => sessao!.jogadores.find((j) => j.ativo && j.nome === nome)!.id
    jogar('sorteio novo das duplas', (s) => sortearDeNovo(s, ordem.map(idDe)))
    som.apito(0.45)
    setTela('jogo')
  }

  if (tela === 'cadastro')
    return <Cadastro aoVoltar={() => setTela('inicio')} aoSortear={() => setTela('sorteio')} aoMontar={() => setTela('montar')} aoAbrirVoz={() => abrirVoz('cadastro')} />
  if (tela === 'sorteio') return <Sorteio nomes={rascunho.nomes} aoVoltar={() => setTela('cadastro')} aoComecar={comecar} />
  if (tela === 'montar') return <Montar nomes={rascunho.nomes} aoVoltar={() => setTela('cadastro')} aoComecar={comecar} />
  if (tela === 'resorteio' && sessao)
    return <Sorteio nomes={ativos(sessao).map((j) => j.nome)} aoVoltar={() => setTela('jogo')} aoComecar={recomecarDuplas} textoComecar="Voltar ao jogo" />
  if (tela === 'jogo' && sessao)
    return <Jogo aoSair={() => setTela('inicio')} aoSortearDeNovo={() => setTela('resorteio')} aoFinalizar={() => {
      guardarNoite(lerDados().sessao!)
      setFesta(true)
      setTela('final')
    }} />

  if (tela === 'final' && vista)
    return (
      <Final
        key={vista.id}
        sessao={vista}
        comCerimonia={festa}
        aoFazerFoto={() => { setFesta(false); setTela('foto') }}
        aoFechar={() => {
          setFesta(false)
          if (antiga) {
            setAntiga(null)
            return setTela('noites')
          }
          largarNoite() // já está guardada no histórico
          setTela('inicio')
        }}
        // Só dá para voltar ao jogo enquanto os passos de hoje existem.
        aoReabrir={antiga || !passos.length ? undefined : () => {
          apagarNoite(vista.id)
          while (lerDados().sessao?.etapa === 'fim' && desfazer());
          setFesta(false)
          setTela('jogo')
        }}
        aoDesempatar={(ids) => {
          const nova = { ...vista, campeoesEscolhidos: ids }
          if (!antiga) jogar('desempate', () => nova)
          guardarNoite(nova)
        }}
      />
    )
  if (tela === 'foto' && vista) return <Foto inicio={legendaDaNoite(vista)} aoVoltar={() => setTela('final')} />
  if (tela === 'fotoAvulsa') return <Foto inicio={legendaAvulsa(rascunho.config.turma)} aoVoltar={() => setTela('inicio')} />
  if (tela === 'voz') return <Voz aoVoltar={() => setTela(depoisDaVoz)} />
  if (tela === 'noites') return <Noites aoVoltar={() => setTela('inicio')} aoAbrir={(id) => { setAntiga(id); setTela('final') }} />

  return (
    <>
      <Inicio
        aoComecar={() => (sessao ? setConfirmarOutro(true) : setTela('cadastro'))}
        aoContinuar={() => setTela(sessao?.etapa === 'fim' ? 'final' : 'jogo')}
        aoFazerFoto={() => setTela('fotoAvulsa')}
        aoVerNoites={() => setTela('noites')}
        aoAbrirVoz={() => abrirVoz('inicio')}
      />
      {confirmarOutro && (
        <Painel titulo="Começar outro?" aoFechar={() => setConfirmarOutro(false)}>
          <p className="painel-texto">O futevôlei que está aberto vai ser apagado, sem campeão.</p>
          <div className="painel-escolhas">
            <button type="button" className="botao largo" onClick={() => { setConfirmarOutro(false); setTela('jogo') }}>Continuar o que está aberto</button>
            <button type="button" className="botao coral largo" onClick={() => { largarNoite(); setConfirmarOutro(false); setTela('cadastro') }}>Apagar e começar outro</button>
          </div>
        </Painel>
      )}
    </>
  )
}
