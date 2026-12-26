// Estúdio do locutor: mostra uma frase de cada vez e percebe sozinho quando a pessoa terminou de falar.
import { useEffect, useRef, useState } from 'react'
import { Ajustado } from '../componentes/Ajustado.tsx'
import { Icone } from '../componentes/Icone.tsx'
import { useSomDeShow } from '../efeitos/audio.ts'
import { ehApple, useCorDaBarra, useTelaAcesa, useVoltar, vibrar } from '../efeitos/celular.ts'
import { calar } from '../efeitos/narrador.ts'
import { ajustar } from '../estado/dados.ts'
import { FRASES, chaveDoNome, type ChaveDaFrase } from '../regras/falas.ts'
import { guardarGravacoes, pedirParaNaoApagar } from '../voz/gravacoes.ts'
import { ouvirTrecho, pararExemplo, tocarExemplo } from '../voz/exemplo.ts'
import { abrirMicrofone, daParaGravar, type Microfone } from '../voz/microfone.ts'
import { Ouvinte, silencioDoFim } from '../voz/ouvinte.ts'
import { tratarVoz } from '../voz/tratar.ts'
import '../estilo/voz.css'

export interface ParaGravar {
  chave: string
  texto: string
  dica: string
}
export const fraseParaGravar = (chave: ChaveDaFrase): ParaGravar => ({ chave, ...FRASES[chave] })
export const nomeParaGravar = (nome: string): ParaGravar => ({ chave: chaveDoNome(nome), texto: nome, dica: 'Gritando o nome, bem animado!' })

const ehNome = ({ chave }: ParaGravar) => chave.startsWith('nome:')

type Fase = 'antes' | 'abrindo' | 'ouvindo' | 'guardado' | 'fim'
/** Barulho do lugar a partir do qual a gravação começa a sair ruim. */
const BARULHENTO = 0.006

interface Props {
  itens: ParaGravar[]
  /** Quem vai jogar, para o "ouvir como ficou" imitar o sorteio */
  nomes: string[]
  aoFechar: () => void
}

export function Gravador({ itens, nomes, aoFechar }: Props) {
  const [fase, setFase] = useState<Fase>('antes')
  const [i, setI] = useState(0)
  const [falando, setFalando] = useState(false)
  const [recado, setRecado] = useState('')
  const [erro, setErro] = useState('')
  const mic = useRef<Microfone | null>(null)
  const ouvinte = useRef<Ouvinte | null>(null)
  const anel = useRef<HTMLDivElement>(null)
  const vivo = useRef(true)
  /** Barulho do lugar, aprendido na frase anterior */
  const piso = useRef(0)
  useTelaAcesa()
  useSomDeShow()
  useVoltar(aoFechar)
  useCorDaBarra('#03111f')

  const largarMicrofone = () => {
    ouvinte.current = null
    mic.current?.fechar()
    mic.current = null
  }
  useEffect(() => {
    vivo.current = true
    calar()
    return () => {
      vivo.current = false
      largarMicrofone()
      pararExemplo()
    }
  }, [])

  async function comecar() {
    pararExemplo()
    setErro('')
    setFase('abrindo')
    try {
      const novo = await abrirMicrofone(ouvir, () => {
        // Ligação, outro app ou tela bloqueada: o celular tomou o microfone de volta.
        largarMicrofone()
        setErro('O microfone parou.')
        setFase('antes')
      })
      if (!vivo.current) return novo.fechar()
      mic.current = novo
      pedirParaNaoApagar()
      escutar(i)
    } catch (e) {
      if (!vivo.current) return
      setErro(motivo(e))
      setFase('antes')
    }
  }

  function escutar(n: number, aviso = '') {
    ouvinte.current = new Ouvinte(mic.current!.taxa, silencioDoFim(itens[n].texto), piso.current)
    setI(n)
    setFalando(false)
    setRecado(aviso)
    setFase('ouvindo')
  }

  /** Chega um pedacinho de som do microfone, umas 50 vezes por segundo. */
  function ouvir(som: Float32Array) {
    const o = ouvinte.current
    if (!o) return
    const antes = o.estado
    o.ouvir(som)
    anel.current?.style.setProperty('--nivel', o.nivel.toFixed(2))
    if (o.estado === antes) return
    if (o.estado === 'pronto') void guardar(o)
    else setFalando(o.estado === 'falando')
  }

  // A função de cima fica presa ao microfone, então o número da frase atual vem por aqui.
  const atual = useRef(0)
  atual.current = i

  async function guardar(o: Ouvinte) {
    const n = atual.current
    ouvinte.current = null
    piso.current = o.piso
    setFalando(false)
    const som = tratarVoz(o.fala(), mic.current!.taxa)
    if (!som) return escutar(n, 'Não ouvi direito. Fale de novo, mais perto do celular.')
    const primeira = guardarGravacoes([[itens[n].chave, som as Int16Array<ArrayBuffer>]])
    // Gravou a própria voz? É ela que vale a partir de agora.
    ajustar({ voz: 'gravada', narrador: true })
    setFase('guardado')
    vibrar(30)
    const [guardou] = await Promise.all([primeira, new Promise((r) => setTimeout(r, 650))])
    if (!vivo.current || !mic.current) return
    if (!guardou) setErro('Este navegador não deixa guardar: a voz some quando você fechar a página.')
    if (n + 1 < itens.length) return escutar(n + 1)
    largarMicrofone()
    setFase('fim')
  }

  /** Lugar barulhento, em que o app não percebe o silêncio: a pessoa avisa que acabou. */
  function terminarAgora() {
    const o = ouvinte.current
    if (!o) return
    o.terminar()
    void guardar(o)
  }

  function pular() {
    if (i + 1 < itens.length) return escutar(i + 1)
    largarMicrofone()
    setFase('fim')
  }

  // Está demorando para ouvir alguma coisa? Diz o que pode ser.
  useEffect(() => {
    if (fase !== 'ouvindo' || falando) return
    const t = setTimeout(() => {
      const barulho = ouvinte.current?.piso ?? 0
      setRecado(barulho > BARULHENTO ? 'Tem muito barulho aí. Um lugar mais quieto grava melhor.' : 'Pode falar! Chegue mais perto se precisar.')
    }, 7000)
    return () => clearTimeout(t)
  }, [fase, falando, i])

  const item = itens[i]
  const umSo = itens.length === 1
  const soNomes = itens.every(ehNome)
  // Nome comprido encolhe para caber numa linha; frase quebra em várias.
  const texto = ehNome(item) ? <Ajustado>{item.texto}</Ajustado> : item.texto
  const gravando = fase === 'ouvindo' || fase === 'guardado'
  return (
    <main className="tela gravador">
      <header className="gravador-topo">
        <button type="button" className="redondo" aria-label="Fechar" onClick={aoFechar}><Icone nome="fechar" /></button>
        {gravando && (
          <>
            <progress max={itens.length} value={i + (fase === 'guardado' ? 1 : 0)} aria-label="Frases gravadas" />
            <span>{i + 1} de {itens.length}</span>
          </>
        )}
      </header>

      {gravando ? (
        <div className="gravador-meio">
          <div ref={anel} className={`gravador-anel ${falando ? 'falando' : ''} ${fase}`} aria-hidden="true">
            <Icone nome={fase === 'guardado' ? 'certo' : 'voz'} tamanho={46} />
          </div>
          <p className="gravador-estado" role="status">{fase === 'guardado' ? 'Gravado!' : falando ? 'Gravando…' : 'Fale agora'}</p>
          <h1 key={item.chave} className={item.texto.length > 24 ? 'longa' : ''}>{texto}</h1>
          <p>{recado || item.dica}</p>
        </div>
      ) : fase === 'fim' ? (
        <div className="gravador-meio">
          <div className="gravador-anel guardado" aria-hidden="true"><Icone nome="certo" tamanho={46} /></div>
          <h1 className="longa">Voz gravada!</h1>
          <p>Ela já vale para o sorteio, o jogo e o final.</p>
        </div>
      ) : (
        <div className="gravador-meio">
          <div className="gravador-anel" aria-hidden="true"><Icone nome="voz" tamanho={46} /></div>
          <h1 className="longa">{umSo ? texto : i ? 'Vamos continuar' : soNomes ? 'Os nomes da turma' : 'Você é o locutor'}</h1>
          <p>
            {umSo
              ? item.dica
              : i ? `Você parou na ${i + 1} de ${itens.length}.`
              : soNomes
                ? 'Aparece um nome de cada vez. Grite bem animado e fique quieto um instante: o app percebe e passa para o próximo sozinho.'
                : 'Aparece uma frase de cada vez. Leia em voz alta e fique quieto um instante: o app percebe e passa para a próxima sozinho.'}
          </p>
          {itens.length > 4 && !i && !erro && <p>São {itens.length}, {itens.length < 18 ? 'menos de 2 minutos' : `uns ${Math.round((itens.length * 5.5) / 60)} minutos`}. Dá para parar e continuar depois.</p>}
        </div>
      )}

      <footer className="gravador-pe">
        {erro && <p className="gravador-erro" role="alert">{erro}</p>}
        {gravando ? (
          <div className="gravador-botoes">
            <button type="button" disabled={!i || fase === 'guardado'} onClick={() => escutar(i - 1)}><Icone nome="desfazer" /> Refazer a anterior</button>
            {falando
              ? <button type="button" onClick={terminarAgora}><Icone nome="certo" /> Pronto</button>
              : <button type="button" disabled={fase === 'guardado'} onClick={pular}><Icone nome="pular" /> Pular</button>}
          </div>
        ) : fase === 'fim' ? (
          <>
            <button type="button" className="botao sol grande largo" onClick={() => (umSo ? ouvirTrecho(item.chave) : void tocarExemplo(nomes))}><Icone nome="som" /> Ouvir como ficou</button>
            <div className="gravador-fim">
              {umSo && <button type="button" className="texto-botao" onClick={comecar}>Gravar de novo</button>}
              <button type="button" className="texto-botao" onClick={aoFechar}>Concluir</button>
            </div>
          </>
        ) : daParaGravar() ? (
          <button type="button" className="botao sol grande largo" disabled={fase === 'abrindo'} onClick={comecar}>
            {fase === 'abrindo' ? 'Libere o microfone…' : i ? 'Continuar' : erro ? 'Tentar de novo' : 'Começar a gravar'}
          </button>
        ) : (
          <p className="gravador-erro">Este navegador não deixa gravar. Abra o app no Safari ou no Chrome.</p>
        )}
      </footer>
    </main>
  )
}

/** Por que o microfone não abriu, em palavras de gente. */
function motivo(e: unknown): string {
  const nome = e instanceof DOMException ? e.name : ''
  if (nome === 'NotAllowedError')
    // O iPhone só volta a perguntar depois de abrir a página de novo.
    return ehApple() ? 'O microfone não foi liberado. Feche o app, abra de novo e toque em Permitir.' : 'O microfone está bloqueado para este site. Libere nos ajustes do navegador e tente de novo.'
  if (nome === 'NotFoundError') return 'Não achei microfone neste aparelho.'
  if (nome === 'NotReadableError') return 'Outro app está usando o microfone. Feche ele e tente de novo.'
  return 'Não consegui abrir o microfone. Tente de novo.'
}
