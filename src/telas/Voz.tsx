// Voz do locutor: escolher quem narra, gravar as frases e os nomes da turma, e levar a voz para outro celular.
import { useEffect, useRef, useState } from 'react'
import { Icone } from '../componentes/Icone.tsx'
import { Painel } from '../componentes/Painel.tsx'
import { useSomDeShow } from '../efeitos/audio.ts'
import { ehApple, useCorDaBarra, useVoltar } from '../efeitos/celular.ts'
import { baixar, compartilharArquivo, podeCompartilhar } from '../efeitos/compartilhar.ts'
import { temVozDoCelular, useVozDisponivel } from '../efeitos/narrador.ts'
import { ajustar, usarDados } from '../estado/dados.ts'
import { FRASES, PARTES, chaveDoNome } from '../regras/falas.ts'
import { mesmoNome } from '../regras/nomes.ts'
import { desempacotar, empacotar } from '../voz/arquivo.ts'
import { ouvirTrecho, pararExemplo, tocarExemplo } from '../voz/exemplo.ts'
import { apagarGravacoes, guardarGravacoes, usarGravacoes } from '../voz/gravacoes.ts'
import { Gravador, fraseParaGravar, nomeParaGravar, type ParaGravar } from './Gravador.tsx'
import '../estilo/cadastro.css'
import '../estilo/voz.css'

const TODAS = PARTES.flatMap((p) => p.chaves)

export function Voz({ aoVoltar }: { aoVoltar: () => void }) {
  const { ajustes, rascunho, sessao, conhecidos } = usarDados()
  const gravacoes = usarGravacoes()
  const disponivel = useVozDisponivel()
  const [gravando, setGravando] = useState<ParaGravar[] | null>(null)
  const [aviso, setAviso] = useState('')
  const [apagando, setApagando] = useState(false)
  const arquivo = useRef<HTMLInputElement>(null)
  useVoltar(gravando ? () => setGravando(null) : aoVoltar)
  useCorDaBarra(gravando ? '#03111f' : '#f3d79b')
  useSomDeShow()
  useEffect(() => pararExemplo, [])

  const nomes = [...rascunho.nomes, ...(sessao?.jogadores.map((j) => j.nome) ?? []), ...conhecidos]
    .filter((n, i, todos) => todos.findIndex((x) => mesmoNome(x, n)) === i)
    .slice(0, 40)
  const faltam = TODAS.filter((c) => !gravacoes.has(c))
  const nomesSemVoz = nomes.filter((n) => !gravacoes.has(chaveDoNome(n)))
  const gravadas = TODAS.length - faltam.length
  const voz = ajustes.narrador ? disponivel : null

  const gravarFrases = () => setGravando((faltam.length ? faltam : TODAS).map(fraseParaGravar))

  function escolher(qual: 'gravada' | 'celular' | null) {
    pararExemplo()
    if (qual === 'gravada' && !gravacoes.size) return gravarFrases()
    ajustar(qual ? { voz: qual, narrador: true } : { narrador: false })
  }

  async function mandar() {
    const dados = new Blob([empacotar(gravacoes)], { type: 'text/plain' })
    const desfecho = podeCompartilhar('text/plain') ? await compartilharArquivo(dados, 'voz-do-locutor.txt') : baixar(dados, 'voz-do-locutor.txt')
    if (desfecho === 'salvo') setAviso('Arquivo salvo na pasta de downloads.')
    else if (desfecho === 'expirou') setAviso('Toque de novo para abrir o menu de compartilhar.')
    else if (desfecho === 'falhou') setAviso('Não consegui mandar por aqui. Abra o app no Safari ou no Chrome.')
  }

  async function trazer(escolhido: File | undefined) {
    if (!escolhido) return
    try {
      const novas = desempacotar(await escolhido.text())
      if (!novas.length) throw new Error('vazio')
      await guardarGravacoes(novas)
      ajustar({ voz: 'gravada', narrador: true })
      setAviso(`Voz nova no app: ${novas.length} ${novas.length === 1 ? 'gravação' : 'gravações'}.`)
    } catch {
      setAviso('Este arquivo não é uma voz do Rei da Arena.')
    }
  }

  const opcao = (qual: 'gravada' | 'celular' | null, titulo: string, detalhe: string) => (
    <button type="button" role="radio" aria-checked={voz === qual} className="modo" onClick={() => escolher(qual)}>
      <b>{titulo}</b>
      <span>{detalhe}</span>
    </button>
  )

  return (
    <>
    <main className="tela cadastro" inert={gravando !== null}>
      <header className="cadastro-topo">
        <button type="button" className="redondo" aria-label="Voltar" onClick={aoVoltar}><Icone nome="voltar" /></button>
        <h1>Voz do locutor</h1>
      </header>

      <div className="cadastro-corpo">
        <div className="cadastro-colunas">
          <section>
            <h2>Quem narra?</h2>
            <div className="modos voz-modos" role="radiogroup" aria-label="Quem narra">
              {opcao('gravada', 'Voz gravada', gravacoes.size ? `${gravadas} de ${TODAS.length} frases e ${gravacoes.size - gravadas} ${gravacoes.size - gravadas === 1 ? 'nome' : 'nomes'}.` : 'A sua ou a de quem quiser. Ninguém gravou ainda.')}
              {temVozDoCelular() && opcao('celular', 'Voz do celular', ehApple() ? 'Robotizada, e no iPhone abafa os outros sons.' : 'Já vem pronta, mas é robotizada.')}
              {opcao(null, 'Sem locutor', 'Só os efeitos do sorteio e do placar.')}
            </div>
            <div className="voz-gravar">
              <progress max={TODAS.length} value={gravadas} aria-label="Frases gravadas" />
              {faltam.length ? (
                <button type="button" className="botao largo" onClick={gravarFrases}><Icone nome="voz" /> {gravadas ? `Continuar (faltam ${faltam.length})` : 'Gravar as frases'}</button>
              ) : (
                <button type="button" className="texto-botao" onClick={gravarFrases}>Gravar todas de novo</button>
              )}
            </div>
          </section>

          <section>
            <h2>Nomes da turma</h2>
            {nomes.length ? (
              <>
                <p className="dica">Cada um pode gravar o próprio nome. É só passar o celular.</p>
                <div className="fichas">
                  {nomes.map((n) => {
                    const tem = gravacoes.has(chaveDoNome(n))
                    return (
                      <button key={n} type="button" className={`sugestao ${tem ? 'gravado' : ''}`} aria-label={tem ? `Ouvir ${n}` : `Gravar ${n}`} onClick={() => (tem ? ouvirTrecho(chaveDoNome(n)) : setGravando([nomeParaGravar(n)]))}>
                        <Icone nome={tem ? 'som' : 'voz'} tamanho={18} /> {n}
                      </button>
                    )
                  })}
                </div>
                {nomesSemVoz.length > 1 && (
                  <button type="button" className="botao claro largo voz-nomes" onClick={() => setGravando(nomesSemVoz.map(nomeParaGravar))}>
                    <Icone nome="voz" /> Gravar os {nomesSemVoz.length} que faltam
                  </button>
                )}
              </>
            ) : (
              <p className="dica">Os nomes aparecem aqui depois que você cadastrar quem vai jogar.</p>
            )}
          </section>

          {gravacoes.size > 0 && (
            <section>
              <h2>Ouvir e regravar</h2>
              {PARTES.map((parte) => (
                <div key={parte.titulo} className="voz-lista">
                  <h3>{parte.titulo}</h3>
                  <ul>
                    {parte.chaves.map((c) => (
                      <li key={c}>
                        <button type="button" className="redondo" aria-label={`Ouvir: ${FRASES[c].texto}`} disabled={!gravacoes.has(c)} onClick={() => ouvirTrecho(c)}><Icone nome="som" tamanho={21} /></button>
                        <span>{FRASES[c].texto}</span>
                        <button type="button" className="redondo" aria-label={`Gravar: ${FRASES[c].texto}`} onClick={() => setGravando([fraseParaGravar(c)])}><Icone nome="voz" tamanho={21} /></button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              {nomes.some((n) => gravacoes.has(chaveDoNome(n))) && (
                <div className="voz-lista">
                  <h3>Nomes</h3>
                  <ul>
                    {nomes.filter((n) => gravacoes.has(chaveDoNome(n))).map((n) => (
                      <li key={n}>
                        <button type="button" className="redondo" aria-label={`Ouvir o nome ${n}`} onClick={() => ouvirTrecho(chaveDoNome(n))}><Icone nome="som" tamanho={21} /></button>
                        <span>{n}</span>
                        <button type="button" className="redondo" aria-label={`Gravar o nome ${n}`} onClick={() => setGravando([nomeParaGravar(n)])}><Icone nome="voz" tamanho={21} /></button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          <section>
            <h2>Levar para outro celular</h2>
            <p className="dica">A voz fica guardada só neste aparelho. Mande o arquivo para quem quiser usar, ou para ter uma cópia.</p>
            <div className="voz-arquivo">
              <button type="button" className="botao claro menor" disabled={!gravacoes.size} onClick={mandar}><Icone nome="enviar" tamanho={20} /> Mandar</button>
              <button type="button" className="botao claro menor" onClick={() => arquivo.current!.click()}><Icone nome="baixar" tamanho={20} /> Trazer</button>
            </div>
            <input ref={arquivo} type="file" accept=".txt,text/plain" hidden aria-label="Arquivo com a voz" onChange={(e) => { void trazer(e.target.files?.[0]); e.target.value = '' }} />
            {aviso && <p className="dica" role="status"><b>{aviso}</b></p>}
            {gravacoes.size > 0 && <button type="button" className="texto-botao voz-apagar" onClick={() => setApagando(true)}>Apagar todas as gravações</button>}
          </section>
        </div>
      </div>

      {gravacoes.size > 0 && (
        <footer className="cadastro-pe">
          <button type="button" className="botao coral grande largo" onClick={() => void tocarExemplo(nomes)}><Icone nome="som" /> Ouvir como fica</button>
        </footer>
      )}

      {apagando && (
        <Painel titulo="Apagar a voz?" aoFechar={() => setApagando(false)}>
          <p className="painel-texto">As {gravacoes.size} gravações somem deste aparelho e não dá para recuperar.</p>
          <div className="painel-escolhas">
            <button type="button" className="botao largo" onClick={() => setApagando(false)}>Manter</button>
            <button type="button" className="botao coral largo" onClick={() => { pararExemplo(); void apagarGravacoes([...gravacoes.keys()]); ajustar({ voz: null }); setApagando(false) }}>Apagar tudo</button>
          </div>
        </Painel>
      )}
    </main>
    {/* Abre por cima: ao fechar, a lista continua na mesma altura. */}
    {gravando && <Gravador itens={gravando} nomes={nomes} aoFechar={() => setGravando(null)} />}
    </>
  )
}
