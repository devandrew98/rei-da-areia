// O sorteio das duplas: um nome de cada vez, com locutor, suspense e a escalação sendo montada embaixo.
import { useEffect, useRef, useState } from 'react'
import { Ajustado } from '../componentes/Ajustado.tsx'
import { Icone } from '../componentes/Icone.tsx'
import { useSomDeShow } from '../efeitos/audio.ts'
import { useCorDaBarra, useTelaAcesa, useVoltar, vibrar } from '../efeitos/celular.ts'
import { MaquinaDoSorteio } from '../efeitos/maquina.ts'
import { calar, duracaoDaFala, narrar, useVozDisponivel } from '../efeitos/narrador.ts'
import * as som from '../efeitos/som.ts'
import { ajustar, usarDados } from '../estado/dados.ts'
import { falas } from '../regras/falas.ts'
import { embaralhar, vagaDoSorteio, type Vaga } from '../regras/sorteio.ts'
import { Escalacao } from './Escalacao.tsx'
import '../estilo/sorteio.css'

interface Props {
  /** Quem participa, em qualquer ordem */
  nomes: string[]
  aoVoltar: () => void
  /** Recebe os nomes na ordem sorteada */
  aoComecar: (ordem: string[]) => void
  textoComecar?: string
}

type Fase =
  | { tipo: 'abertura' }
  | { tipo: 'suspense'; vaga: Vaga }
  | { tipo: 'nome'; vaga: Vaga; nome: string }
  | { tipo: 'pronto' }

const semMovimento = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function Sorteio({ nomes, aoVoltar, aoComecar, textoComecar = 'Começar o jogo' }: Props) {
  // Cada rodada é um sorteio novo ("sortear de novo" soma 1 e recomeça tudo).
  const [rodada, setRodada] = useState(0)
  return (
    <Rodada key={rodada} nomes={nomes} aoVoltar={aoVoltar} aoComecar={aoComecar} textoComecar={textoComecar} aoRepetir={() => setRodada((r) => r + 1)} />
  )
}

function Rodada({ nomes, aoVoltar, aoComecar, aoRepetir, textoComecar }: Props & { aoRepetir: () => void }) {
  // O resultado já nasce definido e justo; a animação só conta a história.
  const [ordem] = useState(() => embaralhar(nomes))
  const [colocados, setColocados] = useState(0)
  const [fase, setFase] = useState<Fase>({ tipo: 'abertura' })
  const { ajustes } = usarDados()
  const temVoz = useVozDisponivel() !== null
  const tela = useRef<HTMLCanvasElement>(null)
  const nomeGigante = useRef<HTMLDivElement>(null)
  const pular = useRef<() => void>(() => {})
  useVoltar(aoVoltar)
  useTelaAcesa()
  useCorDaBarra('#03111f')
  useSomDeShow(ajustes.sons || ajustes.narrador)

  useEffect(() => {
    let vivo = true
    let soltar: () => void = () => {}
    const interrompido = new Promise<void>((r) => (soltar = r))
    const maquina = new MaquinaDoSorteio(tela.current!, nomes)
    const rapido = semMovimento()

    /** Espera a promessa, a não ser que a pessoa pule ou saia da tela. */
    const esperar = (p: Promise<unknown>) => Promise.race([p, interrompido])
    const segundos = (s: number) => esperar(new Promise((r) => setTimeout(r, s * 1000)))

    const terminar = () => {
      setColocados(ordem.length)
      setFase({ tipo: 'pronto' })
      // A lista de fora foi rolando durante o sorteio: volta para mostrar quem entra primeiro.
      setTimeout(() => document.querySelector('.escalacao-fora > div')?.scrollTo({ top: 0, behavior: 'smooth' }), 60)
      maquina.festejar()
      som.fanfarra()
      som.torcida(2.5)
      vibrar([60, 60, 60, 60, 220])
      void narrar(falas.duplasFeitas(ordem))
    }
    pular.current = () => {
      if (!vivo) return
      vivo = false
      calar()
      som.cortarSons()
      soltar()
      terminar()
    }

    async function sortear() {
      await document.fonts?.ready
      await esperar(Promise.all([narrar(falas.abertura()), segundos(rapido ? 0.6 : 1.9)]))

      for (let i = 0; i < ordem.length; i++) {
        if (!vivo) return
        const nome = ordem[i]
        const vaga = vagaDoSorteio(ordem, i)
        // Quem começa de fora sai um pouco mais rápido, para o sorteio não ficar arrastado.
        const ritmo = i < 4 ? 1 : 0.72

        setFase({ tipo: 'suspense', vaga })
        // A roleta gira e freia enquanto o locutor fala; o nome só sai quando os dois terminam.
        // Com a voz gravada dá para saber quanto a fala dura: a roleta para bem no "é…".
        const suspense = falas.vaga(ordem, i)
        const fala = duracaoDaFala(suspense)
        const freada = 2.1 * ritmo
        const giro = rapido ? 0.5 : Math.max(1.1 * ritmo, fala - freada)
        if (!rapido) {
          som.girar()
          som.coracao(giro + freada)
          maquina.girar()
        }
        const roleta = async () => {
          await segundos(giro)
          if (vivo && !rapido) await esperar(maquina.parar(nome, freada))
        }
        // Celular com voz lenta não segura o sorteio: passou do teto, revela assim mesmo.
        await esperar(Promise.all([Promise.race([narrar(suspense), segundos(Math.max(4.8 * ritmo, fala + 0.3))]), roleta()]))
        if (!vivo) return

        maquina.revelar(nome, vaga.onde)
        som.impacto(vaga.onde)
        vibrar([30, 40, 90])
        setFase({ tipo: 'nome', vaga, nome })
        void narrar(falas.nome(nome))
        await segundos(Math.max(1.25 * ritmo, duracaoDaFala(falas.nome(nome))))
        if (!vivo) return
        await esperar(voarParaVaga(nomeGigante.current, i))
        if (!vivo) return
        setColocados(i + 1)
      }
      vivo = false
      terminar()
    }
    void sortear()

    return () => {
      if (vivo) som.cortarSons() // saiu no meio do suspense
      vivo = false
      soltar()
      calar()
      maquina.destruir()
    }
    // O sorteio roda uma vez por rodada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const pronto = fase.tipo === 'pronto'
  return (
    <main className={`tela sorteio ${pronto ? 'pronto' : ''}`}>
      <canvas ref={tela} className="sorteio-holograma" aria-hidden="true" />

      <header className="sorteio-topo">
        <button type="button" className="redondo" aria-label="Voltar" onClick={aoVoltar}>
          <Icone nome="voltar" />
        </button>
        <span style={{ flex: 1 }} />
        {temVoz && (
          <button type="button" className="redondo" aria-pressed={ajustes.narrador} aria-label={ajustes.narrador ? 'Desligar o locutor' : 'Ligar o locutor'}
            onClick={() => { calar(); ajustar({ narrador: !ajustes.narrador }) }} style={{ opacity: ajustes.narrador ? 1 : 0.5 }}>
            <Icone nome={ajustes.narrador ? 'som' : 'mudo'} />
          </button>
        )}
        {!pronto && (
          <button type="button" className="sorteio-pular" onClick={() => pular.current()}>
            Pular
          </button>
        )}
      </header>

      <div className="sorteio-frase" aria-live="polite">
        {fase.tipo === 'abertura' && <h1 className="sorteio-abertura"><Decifrar texto="Sorteando" /> <Decifrar texto="duplas" /></h1>}
        {(fase.tipo === 'suspense' || fase.tipo === 'nome') && (
          <>
            <p>{fase.vaga.titulo}</p>
            <h1 key={fase.vaga.papel}>
              <Decifrar texto={`${fase.vaga.papel}, é…`} />
            </h1>
          </>
        )}
        {pronto && <h1 className="sorteio-abertura">Duplas feitas!</h1>}
      </div>

      {fase.tipo === 'nome' && (
        <div ref={nomeGigante} className={`nome-gigante ${fase.vaga.onde}`} key={fase.nome}>
          <Ajustado>{fase.nome}</Ajustado>
        </div>
      )}

      <footer className="sorteio-pe">
        <Escalacao nomes={ordem} colocados={colocados} />
        {pronto && (
          <div className="sorteio-botoes">
            <button type="button" className="botao sol grande largo" onClick={() => { calar(); aoComecar(ordem) }}>
              {textoComecar}
            </button>
            <button type="button" className="texto-botao" onClick={aoRepetir}>
              Sortear de novo
            </button>
          </div>
        )}
      </footer>
    </main>
  )
}

/** O nome sai do meio da tela e encolhe até o lugar dele na escalação. */
async function voarParaVaga(el: HTMLElement | null, posicao: number) {
  const vaga = document.querySelector<HTMLElement>(`[data-vaga="${posicao}"]`)
  if (!el || !vaga || semMovimento()) return
  vaga.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  const de = el.getBoundingClientRect()
  const para = vaga.getBoundingClientRect()
  const escala = Math.max(0.16, para.height / de.height)
  await el.animate(
    [
      { transform: 'none', opacity: 1 },
      { transform: `translate(${para.x + para.width / 2 - de.x - de.width / 2}px, ${para.y + para.height / 2 - de.y - de.height / 2}px) scale(${escala})`, opacity: 0.9 },
    ],
    { duration: 430, easing: 'cubic-bezier(.55,0,.25,1)', fill: 'forwards' },
  ).finished
}

const SIMBOLOS = '#%&/=+<>*01X'

/** Texto que aparece como se estivesse sendo decifrado. */
function Decifrar({ texto }: { texto: string }) {
  const [quantas, setQuantas] = useState(semMovimento() ? texto.length : 0)
  useEffect(() => {
    if (quantas >= texto.length) return
    const passo = setTimeout(() => setQuantas((q) => q + 1), 480 / texto.length)
    return () => clearTimeout(passo)
  }, [quantas, texto])
  const embaralhado = [...texto.slice(quantas, quantas + 5)].map((l) => (l === ' ' ? ' ' : SIMBOLOS[Math.floor(Math.random() * SIMBOLOS.length)])).join('')
  return (
    <span className="decifrar">
      {/* quem usa leitor de tela ouve o texto certo, não os símbolos */}
      <span className="so-leitor">{texto}</span>
      <span aria-hidden="true">
        {texto.slice(0, quantas)}
        <i>{embaralhado}</i>
        <u>{texto.slice(quantas + 5)}</u>
      </span>
    </span>
  )
}
