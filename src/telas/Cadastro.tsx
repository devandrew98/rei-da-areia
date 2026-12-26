// Cadastro: nomes de quem vai jogar, modo (rodízio ou duplas fixas) e regras do placar.
import { useRef, useState } from 'react'
import { Icone } from '../componentes/Icone.tsx'
import { Chave, EscolherPontos, textoVaiA3 } from '../componentes/Regras.tsx'
import { toque } from '../efeitos/som.ts'
import { useCorDaBarra, useVoltar } from '../efeitos/celular.ts'
import { useVozDisponivel } from '../efeitos/narrador.ts'
import { guardarRascunho, usarDados } from '../estado/dados.ts'
import { chaveDoNome } from '../regras/falas.ts'
import { MINIMO_DE_JOGADORES } from '../regras/jogo.ts'
import { juntarNomes, listarNomes, mesmoNome, separarNomes } from '../regras/nomes.ts'
import type { Config } from '../regras/tipos.ts'
import { usarGravacoes } from '../voz/gravacoes.ts'
import { Gravador, nomeParaGravar, type ParaGravar } from './Gravador.tsx'
import '../estilo/cadastro.css'

interface Props {
  aoVoltar: () => void
  aoSortear: () => void
  aoMontar: () => void
  aoAbrirVoz: () => void
}

export function Cadastro({ aoVoltar, aoSortear, aoMontar, aoAbrirVoz }: Props) {
  const { rascunho, conhecidos, ajustes } = usarDados()
  const gravacoes = usarGravacoes()
  const voz = useVozDisponivel()
  const { nomes, config } = rascunho
  const [digitando, setDigitando] = useState('')
  const [aviso, setAviso] = useState('')
  const [gravando, setGravando] = useState<ParaGravar[] | null>(null)
  const campo = useRef<HTMLTextAreaElement>(null)
  useVoltar(gravando ? () => setGravando(null) : aoVoltar)
  useCorDaBarra(gravando ? '#03111f' : '#f3d79b')

  const mudarConfig = (mudanca: Partial<Config>) => guardarRascunho({ nomes, config: { ...config, ...mudanca } })

  /** Entra um nome digitado, uma lista colada ou uma sugestão. */
  function adicionar(texto: string) {
    const novos = separarNomes(texto)
    if (!novos.length) return
    const { lista, repetidos } = juntarNomes(nomes, novos)
    guardarRascunho({ nomes: lista, config })
    setDigitando('')
    setAviso(repetidos.length ? `${listarNomes(repetidos)} já ${repetidos.length > 1 ? 'estão' : 'está'} na lista. Use um apelido para diferenciar.` : '')
    toque()
  }

  const remover = (nome: string) => {
    guardarRascunho({ nomes: nomes.filter((n) => n !== nome), config })
    setAviso('')
  }

  const sugestoes = conhecidos.filter((c) => !nomes.some((n) => mesmoNome(n, c))).slice(0, 12)
  const faltam = MINIMO_DE_JOGADORES - nomes.length
  const sobraUm = config.modo === 'duplas' && nomes.length % 2 === 1
  const pronto = faltam <= 0 && !sobraUm
  /** Quem narra é a voz gravada, mas estes nomes ninguém gravou */
  const semVoz = ajustes.narrador && voz === 'gravada' ? nomes.filter((n) => !gravacoes.has(chaveDoNome(n))) : []

  return (
    <>
    <main className="tela cadastro" inert={gravando !== null}>
      <header className="cadastro-topo">
        <button type="button" className="redondo" aria-label="Voltar" onClick={aoVoltar}>
          <Icone nome="voltar" />
        </button>
        <h1>Quem vai jogar?</h1>
      </header>

      <div className="cadastro-corpo">
        <div className="cadastro-colunas">
          <section>
            <form className="nome-novo" onSubmit={(e) => { e.preventDefault(); adicionar(digitando); campo.current?.focus() }}>
              <textarea
                ref={campo} id="nome-novo" rows={1} value={digitando} placeholder="Nome ou apelido" aria-label="Nome ou apelido do jogador"
                autoComplete="off" autoCapitalize="words" spellCheck={false} enterKeyHint="done"
                onChange={(e) => {
                  // Colou várias linhas de uma vez (lista do WhatsApp)? Já entra todo mundo.
                  if (/[\n,;]/.test(e.target.value)) adicionar(e.target.value)
                  else { setDigitando(e.target.value); setAviso('') }
                }}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); adicionar(digitando) } }}
              />
              <button type="submit" aria-label="Adicionar jogador">
                <Icone nome="mais" tamanho={28} />
              </button>
            </form>
            {aviso ? <p className="dica erro" role="alert">{aviso}</p> : nomes.length < 4 && <p className="dica">Pode colar a lista do WhatsApp inteira de uma vez.</p>}

            <ul className="fichas" aria-label="Jogadores">
              {nomes.map((nome) => (
                <li key={nome} className="ficha">
                  {nome}
                  <button type="button" aria-label={`Tirar ${nome}`} onClick={() => remover(nome)}>
                    <Icone nome="fechar" tamanho={17} />
                  </button>
                </li>
              ))}
            </ul>

            {semVoz.length > 0 && (
              <div className="falta-voz">
                <p>O locutor ainda não sabe falar {listarNomes(semVoz.length > 3 ? [...semVoz.slice(0, 2), `mais ${semVoz.length - 2}`] : semVoz)}.</p>
                <button type="button" onClick={() => setGravando(semVoz.map(nomeParaGravar))}><Icone nome="voz" tamanho={20} /> Gravar</button>
              </div>
            )}

            {sugestoes.length > 0 && (
              <div className="sugestoes">
                <p>Já jogaram antes</p>
                <div className="fichas">
                  {sugestoes.map((nome) => (
                    <button key={nome} type="button" className="sugestao" onClick={() => adicionar(nome)}>
                      <Icone nome="mais" tamanho={18} /> {nome}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          <div style={{ display: 'grid', gap: 34, alignContent: 'start' }}>
            <section>
              <h2>Como conta a vitória?</h2>
              <div className="modos" role="radiogroup" aria-label="Como conta a vitória">
                <button type="button" role="radio" aria-checked={config.modo === 'rodizio'} className="modo" onClick={() => mudarConfig({ modo: 'rodizio' })}>
                  <b>Rodízio</b>
                  <span>Vale para cada pessoa. A dupla muda durante o jogo.</span>
                </button>
                <button type="button" role="radio" aria-checked={config.modo === 'duplas'} className="modo" onClick={() => mudarConfig({ modo: 'duplas' })}>
                  <b>Duplas fixas</b>
                  <span>Vale para a dupla, que fica junta até o fim.</span>
                </button>
              </div>
              <Roda quantos={nomes.length} modo={config.modo} />
            </section>

            <section>
              <h2>Jogo de quantos pontos?</h2>
              <EscolherPontos valor={config.pontos} aoMudar={(pontos) => mudarConfig({ pontos })} />
              <div style={{ marginTop: 12 }}>
                <Chave ligado={config.vaiA3} aoMudar={(vaiA3) => mudarConfig({ vaiA3 })} titulo={textoVaiA3(config)} detalhe="Zera o placar e quem fizer 3 primeiro ganha." />
                <Chave ligado={config.contarDerrotas} aoMudar={(contarDerrotas) => mudarConfig({ contarDerrotas })} titulo="Mostrar derrotas no ranking" />
              </div>
            </section>

            <section>
              <h2>Se quiser</h2>
              <label className="campo">
                Nome da turma
                <input id="turma" value={config.turma} maxLength={28} placeholder="Futevôlei dos Amigos" autoComplete="off" onChange={(e) => mudarConfig({ turma: e.target.value })} />
                <small>Aparece na foto dos campeões.</small>
              </label>
              <label className="campo">
                Até que horas é a quadra?
                <input id="fim-da-quadra" type="time" value={config.fimDaQuadra} onChange={(e) => mudarConfig({ fimDaQuadra: e.target.value })} />
                <small>O placar avisa quando estiver acabando.</small>
              </label>
              <button type="button" className="linha-de-escolha" onClick={aoAbrirVoz}>
                <span>
                  Voz do locutor
                  <small>{!ajustes.narrador || !voz ? 'Sem locutor. Grave a sua voz!' : voz === 'gravada' ? 'Voz gravada' : 'Voz do celular'}</small>
                </span>
                <b>Trocar</b>
              </button>
              <div>
                <Chave ligado={config.foto !== false} aoMudar={(foto) => mudarConfig({ foto })} titulo="Foto dos campeões no final" detalhe="Com coroa e troféu, pronta para postar." />
              </div>
            </section>
          </div>
        </div>
      </div>

      <footer className="cadastro-pe">
        <button type="button" className="botao coral grande largo" disabled={!pronto} onClick={aoSortear}>
          {faltam > 0 ? (faltam === 1 ? 'Falta 1 jogador' : `Faltam ${faltam} jogadores`) : sobraUm ? 'Falta 1 para fechar as duplas' : <><Icone nome="dados" /> Sortear duplas</>}
        </button>
        {pronto && (
          <button type="button" className="texto-botao" onClick={aoMontar}>
            Montar as duplas na mão
          </button>
        )}
      </footer>
    </main>
    {/* Abre por cima: ao fechar, o cadastro continua como estava. */}
    {gravando && <Gravador itens={gravando} nomes={nomes} aoFechar={() => setGravando(null)} />}
    </>
  )
}

/** Desenho de quem joga e quem espera, com o número real de jogadores. */
function Roda({ quantos, modo }: { quantos: number; modo: Config['modo'] }) {
  if (quantos < MINIMO_DE_JOGADORES) return null
  const fora = quantos - 4
  const grupos = Array.from({ length: Math.ceil(fora / 2) }, (_, i) => (i * 2 + 1 < fora ? 2 : 1))
  let texto: string
  if (fora === 0) texto = 'Com 4, ninguém fica de fora: as mesmas duplas jogam de novo.'
  else if (modo === 'duplas') texto = fora % 2 ? 'Com número ímpar, alguém fica sem dupla. Chame mais um ou use o rodízio.' : 'Quem perde sai e entra a próxima dupla da fila.'
  else if (fora === 1) texto = 'Um espera de fora. Quem perder tira par ou ímpar para jogar com ele.'
  else if (fora % 2) texto = 'A dupla de fora entra. Quem está sozinho joga com quem ganhar o par ou ímpar.'
  else texto = 'Quem perde sai e entra a próxima dupla de fora.'
  return (
    <div className="desenho-da-roda">
      <div className="bolinhas" aria-hidden="true">
        <span className="sol"><i /><i /></span>
        <em>×</em>
        <span className="mar"><i /><i /></span>
        {fora > 0 && <em style={{ marginLeft: 8 }}>fora</em>}
        {grupos.map((n, i) => (
          <span key={i}>{n === 2 ? <><i /><i /></> : <i />}</span>
        ))}
      </div>
      <p>{texto}</p>
    </div>
  )
}
