// Mexer na turma no meio da noite: chegou gente, alguém foi embora, trocar de lugar, mudar regras.
import { useState } from 'react'
import { Icone } from '../componentes/Icone.tsx'
import { Painel } from '../componentes/Painel.tsx'
import { Chave, EscolherPontos, textoVaiA3 } from '../componentes/Regras.tsx'
import { nomeDe } from '../componentes/TextoDaDupla.ts'
import { useVozDisponivel } from '../efeitos/narrador.ts'
import { ajustar, jogar, usarDados } from '../estado/dados.ts'
import { adicionarJogador, filaEmDuplas, irEmbora, mudarRegras, naQuadra, podeSair, renomear, trocarDeLugar, voltarParaTurma } from '../regras/jogo.ts'
import { limparNome, mesmoNome } from '../regras/nomes.ts'
import type { Config, Sessao } from '../regras/tipos.ts'
import '../estilo/turma.css'

interface Props {
  sessao: Sessao
  aoFechar: () => void
  aoAvisar: (texto: string) => void
  aoSortearDeNovo: () => void
  aoSair: () => void
}

export function PainelTurma({ sessao, aoFechar, aoAvisar, aoSortearDeNovo, aoSair }: Props) {
  const { ajustes } = usarDados()
  const voz = useVozDisponivel()
  const [novo, setNovo] = useState('')
  const [erro, setErro] = useState('')
  const [escolhido, setEscolhido] = useState<string | null>(null)
  const [acao, setAcao] = useState<'trocar' | 'nome' | null>(null)
  const [apelido, setApelido] = useState('')

  const nome = (id: string) => nomeDe(sessao, id)
  /** Nome igual que já está na turma, do jeito que foi escrito lá */
  const jaTem = (n: string, menos?: string) => sessao.jogadores.find((j) => j.id !== menos && mesmoNome(j.nome, n))?.nome
  const foram = sessao.jogadores.filter((j) => !j.ativo)
  const regras = (mudanca: Partial<Config>) => jogar('mudança de regra', (s) => mudarRegras(s, mudanca))
  const soltar = () => { setEscolhido(null); setAcao(null) }

  function chegou() {
    const limpo = limparNome(novo)
    if (!limpo) return
    const igual = jaTem(limpo)
    if (igual) return setErro(`Já tem ${igual} na turma. Use um apelido.`)
    jogar(`chegada de ${limpo}`, (s) => adicionarJogador(s, limpo))
    setNovo('')
    setErro('')
  }

  function tocar(id: string) {
    if (acao === 'trocar' && escolhido && escolhido !== id) {
      jogar(`troca de ${nome(escolhido)} com ${nome(id)}`, (s) => trocarDeLugar(s, escolhido, id))
      return soltar()
    }
    setAcao(null)
    setEscolhido(escolhido === id ? null : id)
  }

  function foiEmbora(id: string) {
    const jogando = naQuadra(sessao).includes(id)
    const depois = jogar(`saída de ${nome(id)}`, (s) => irEmbora(s, id))
    soltar()
    if (jogando && depois) {
      const entrou = naQuadra(depois).find((x) => !naQuadra(sessao).includes(x))
      if (entrou) aoAvisar(`${nome(entrou)} entrou no lugar de ${nome(id)}`)
    }
  }

  function mudarNome() {
    const limpo = limparNome(apelido)
    if (!limpo || !escolhido) return
    const igual = jaTem(limpo, escolhido)
    if (igual) return setErro(`Já tem ${igual} na turma.`)
    jogar(`nome de ${nome(escolhido)}`, (s) => renomear(s, escolhido, limpo))
    setErro('')
    soltar()
  }

  const pessoa = (id: string) => (
    <button key={id} type="button" className={`pessoa ${escolhido === id ? 'escolhida' : ''}`} aria-pressed={escolhido === id} onClick={() => tocar(id)}>
      {nome(id)}
    </button>
  )

  const acoes = escolhido && (
    <div className="acoes-da-pessoa">
      {acao === 'trocar' ? (
        <p>Toque em quem vai trocar de lugar com <b>{nome(escolhido)}</b>.</p>
      ) : acao === 'nome' ? (
        <form onSubmit={(e) => { e.preventDefault(); mudarNome() }}>
          <input id="apelido" value={apelido} onChange={(e) => setApelido(e.target.value)} aria-label="Nome novo" autoFocus autoComplete="off" />
          <button type="submit" className="botao menor">Salvar</button>
        </form>
      ) : (
        <>
          <button type="button" onClick={() => setAcao('trocar')}><Icone nome="trocar" /> Trocar</button>
          <button type="button" onClick={() => { setApelido(nome(escolhido)); setAcao('nome') }}><Icone nome="lapis" /> Nome</button>
          <button type="button" disabled={!podeSair(sessao, escolhido)} onClick={() => foiEmbora(escolhido)}><Icone nome="sair" /> Foi embora</button>
        </>
      )}
      {!acao && !podeSair(sessao, escolhido) && <p>Com só 4 na areia ninguém pode sair. Adicione alguém antes.</p>}
    </div>
  )

  return (
    <Painel titulo="Turma" aoFechar={aoFechar} rodape={acoes || undefined}>
      <h3 className="painel-titulo">Na quadra</h3>
      <div className="turma-quadra">
        <div className="sol">{sessao.partida.sol.map(pessoa)}</div>
        <div className="mar">{sessao.partida.mar.map(pessoa)}</div>
      </div>

      {sessao.fila.length > 0 && <h3 className="painel-titulo">De fora, na ordem de entrar</h3>}
      <ol className="turma-fila">
        {filaEmDuplas(sessao).map((grupo) => (
          <li key={grupo.join()}>{grupo.map(pessoa)}</li>
        ))}
      </ol>

      <form className="nome-novo turma-novo" onSubmit={(e) => { e.preventDefault(); chegou() }}>
        <textarea id="chegou" rows={1} value={novo} placeholder="Chegou mais alguém?" aria-label="Nome de quem chegou" autoComplete="off" autoCapitalize="words" spellCheck={false} enterKeyHint="done"
          onChange={(e) => { setNovo(e.target.value.replace(/\n/g, '')); setErro('') }}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); chegou() } }} />
        <button type="submit" aria-label="Adicionar"><Icone nome="mais" tamanho={28} /></button>
      </form>
      {erro && <p className="dica erro" role="alert">{erro}</p>}

      {foram.length > 0 && (
        <>
          <h3 className="painel-titulo">Foram embora</h3>
          <div className="fichas">
            {foram.map((j) => (
              <button key={j.id} type="button" className="sugestao" onClick={() => jogar(`volta de ${j.nome}`, (s) => voltarParaTurma(s, j.id))}>
                <Icone nome="mais" tamanho={18} /> {j.nome} voltou
              </button>
            ))}
          </div>
        </>
      )}

      <h3 className="painel-titulo">Regras</h3>
      <EscolherPontos valor={sessao.config.pontos} aoMudar={(pontos) => regras({ pontos })} minimo={Math.max(sessao.partida.placar.sol, sessao.partida.placar.mar) + 1} />
      <div style={{ marginTop: 10 }}>
        <Chave ligado={sessao.config.vaiA3} aoMudar={(vaiA3) => regras({ vaiA3 })} titulo={textoVaiA3(sessao.config)} />
        <Chave ligado={sessao.config.contarDerrotas} aoMudar={(contarDerrotas) => regras({ contarDerrotas })} titulo="Mostrar derrotas no ranking" />
        <Chave ligado={ajustes.sons} aoMudar={(sons) => ajustar({ sons })} titulo="Sons" />
        {voz && <Chave ligado={ajustes.narrador} aoMudar={(narrador) => ajustar({ narrador })} titulo="Locutor" detalhe="Narra o sorteio, o vai a 3 e as vitórias." />}
      </div>

      <div className="painel-escolhas" style={{ marginTop: 20 }}>
        <button type="button" className="botao claro largo" onClick={() => { aoFechar(); aoSortearDeNovo() }}>
          <Icone nome="dados" /> Sortear as duplas de novo
        </button>
        <button type="button" className="texto-botao" onClick={aoSair}>Ir para o início (o jogo fica guardado)</button>
      </div>
    </Painel>
  )
}
