// O placar. Metade amarela, metade azul, a rede no meio: tocou no lado, ponto para ele.
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Ajustado } from '../componentes/Ajustado.tsx'
import { Icone } from '../componentes/Icone.tsx'
import { nomeDe, nomesDe } from '../componentes/TextoDaDupla.ts'
import { bolaSvg, coroaSvg, svgParaUrl } from '../desenhos/ouro.ts'
import { useCorDaBarra, useTelaAcesa, useVoltar, vibrar } from '../efeitos/celular.ts'
import { narrar } from '../efeitos/narrador.ts'
import * as som from '../efeitos/som.ts'
import { desfazer, jogar, usarDados } from '../estado/dados.ts'
import { PainelFinalizar } from '../paineis/Finalizar.tsx'
import { PainelRanking } from '../paineis/Ranking.tsx'
import { PainelTurma } from '../paineis/Turma.tsx'
import { falas } from '../regras/falas.ts'
import { PONTOS_DESEMPATE, metaValendo, placarValendo, pontoDoJogo, pontuar, preverProximos } from '../regras/jogo.ts'
import type { Lado, Sessao } from '../regras/tipos.ts'
import { ParOuImpar } from './ParOuImpar.tsx'
import { Vitoria } from './Vitoria.tsx'
import '../estilo/jogo.css'

const COROA = svgParaUrl(coroaSvg)
const BOLA = svgParaUrl(bolaSvg)
/** Dois toques mais rápidos que isto no mesmo lado contam como um só (toque sem querer). */
const TOQUE_DUPLO = 280

interface Props {
  aoSair: () => void
  aoSortearDeNovo: () => void
  aoFinalizar: () => void
}

export function Jogo({ aoSair, aoSortearDeNovo, aoFinalizar }: Props) {
  const { sessao, passos } = usarDados()
  const [painel, setPainel] = useState<'ranking' | 'turma' | 'finalizar' | null>(null)
  const [aviso, setAviso] = useState<{ texto: string; n: number } | null>(null)
  const [vaiA3, setVaiA3] = useState(false)
  const ultimoToque = useRef<Record<Lado, number>>({ sol: 0, mar: 0 })
  useTelaAcesa()
  useVoltar(aoSair)
  useCorDaBarra(sessao?.etapa === 'vitoria' && sessao.resultados.at(-1)?.ladoVencedor === 'mar' ? '#0a5bd3' : '#ffc914')

  const avisar = (texto: string) => setAviso({ texto, n: Date.now() })

  function marcar(lado: Lado) {
    const antes = sessao
    if (!antes || antes.etapa !== 'jogo') return
    const agora = performance.now()
    if (agora - ultimoToque.current[lado] < TOQUE_DUPLO) return
    ultimoToque.current[lado] = agora

    const depois = jogar(`ponto de ${nomesDe(antes, antes.partida[lado])}`, (s) => pontuar(s, lado))
    if (!depois) return
    vibrar(35)
    if (depois.etapa === 'vitoria') return // a tela de vitória cuida do som
    if (depois.partida.desempate && !antes.partida.desempate) {
      setVaiA3(true)
      som.vaiA3()
      vibrar([80, 60, 80, 60, 200])
      void narrar(falas.vaiA3(antes.config.pontos))
      return
    }
    som.ponto(lado, placarValendo(depois.partida)[lado])
  }

  function voltarUm() {
    const oque = desfazer()
    if (!oque) return
    setVaiA3(false)
    som.voltou()
    vibrar(20)
    avisar(`Desfeito: ${oque}`)
  }

  // Teclado no computador: setas marcam, Z desfaz.
  const acoes = useRef({ marcar, voltarUm })
  acoes.current = { marcar, voltarUm }
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.repeat || document.querySelector('dialog[open]')) return
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') acoes.current.marcar('sol')
      else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') acoes.current.marcar('mar')
      else if (e.key.toLowerCase() === 'z') acoes.current.voltarUm()
      else return
      e.preventDefault()
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [])

  // O cartaz "vai a 3" some sozinho.
  useEffect(() => {
    if (!vaiA3) return
    const t = setTimeout(() => setVaiA3(false), 2100)
    return () => clearTimeout(t)
  }, [vaiA3])

  if (!sessao) return null
  const { partida, config } = sessao
  const parado = sessao.etapa !== 'jogo'

  return (
    <main className={`tela jogo ${partida.desempate ? 'em-desempate' : ''}`}>
      <div className="quadra" inert={parado}>
        <LadoDaQuadra sessao={sessao} lado="sol" aoMarcar={marcar} />
        <LadoDaQuadra sessao={sessao} lado="mar" aoMarcar={marcar} />

        <div className="rede">
          <div className="rede-malha" />
          <div className="rede-faixa">
            <span>{partida.desempate ? 'Vai a 3!' : `Jogo ${partida.numero}`}</span>
            <button type="button" className="rede-desfazer" aria-label="Desfazer" disabled={!passos.length} onClick={voltarUm}>
              <Icone nome="desfazer" tamanho={27} />
            </button>
            <span>{partida.desempate ? `${partida.placar.sol} a ${partida.placar.mar}` : `até ${metaValendo(partida, config)}`}</span>
          </div>
        </div>
      </div>

      <nav className="jogo-pe" inert={parado}>
        <VemAi sessao={sessao} />
        <Relogio fim={config.fimDaQuadra} aoAcabar={() => avisar('Acabou o horário da quadra!')} />
        <div className="jogo-botoes">
          <button type="button" onClick={() => setPainel('ranking')}>
            <Icone nome="trofeu" /> Ranking
          </button>
          <button type="button" onClick={() => setPainel('turma')}>
            <Icone nome="turma" /> Turma
          </button>
          <button type="button" onClick={() => setPainel('finalizar')}>
            <Icone nome="bandeira" /> Finalizar
          </button>
        </div>
      </nav>

      {vaiA3 && (
        <div className="cartaz-vai-a-3" role="alert" onClick={() => setVaiA3(false)}>
          <p>{config.pontos - 1} a {config.pontos - 1}</p>
          <b>Vai<br />a 3!</b>
          <p>Zerou. Quem fizer 3 primeiro ganha.</p>
        </div>
      )}
      {sessao.etapa === 'vitoria' && <Vitoria key={sessao.resultados.length} sessao={sessao} aoDesfazer={voltarUm} aoFinalizar={() => setPainel('finalizar')} aoVerRanking={() => setPainel('ranking')} />}
      {sessao.etapa === 'parimpar' && <ParOuImpar key={sessao.resultados.length} sessao={sessao} aoDesfazer={voltarUm} />}

      {painel === 'ranking' && <PainelRanking sessao={sessao} aoFechar={() => setPainel(null)} />}
      {painel === 'turma' && <PainelTurma sessao={sessao} aoFechar={() => setPainel(null)} aoAvisar={avisar} aoSortearDeNovo={aoSortearDeNovo} aoSair={aoSair} />}
      {painel === 'finalizar' && <PainelFinalizar sessao={sessao} aoFechar={() => setPainel(null)} aoFinalizar={aoFinalizar} />}
      {aviso && <div key={aviso.n} className="aviso" role="status">{aviso.texto}</div>}
    </main>
  )
}

/** Uma metade da quadra: ela inteira é o botão de marcar ponto. */
function LadoDaQuadra({ sessao, lado, aoMarcar }: { sessao: Sessao; lado: Lado; aoMarcar: (lado: Lado) => void }) {
  const { partida, config } = sessao
  const pontos = placarValendo(partida)[lado]
  const nomes = partida[lado].map((id) => nomeDe(sessao, id))
  const falta1 = pontoDoJogo(partida, config, lado)
  const seguidas = partida.reis === lado ? (sessao.resultados.at(-1)?.seguidas ?? 0) : 0
  const [ondas, setOndas] = useState<{ x: number; y: number; n: number }[]>([])

  const tocar = (e: PointerEvent<HTMLButtonElement>) => {
    const caixa = e.currentTarget.getBoundingClientRect()
    const onda = { x: e.clientX - caixa.x, y: e.clientY - caixa.y, n: Date.now() + Math.random() }
    setOndas((o) => [...o.slice(-2), onda])
  }

  return (
    <button type="button" className={`metade ${lado}`} onPointerDown={tocar} onClick={() => aoMarcar(lado)}
      aria-label={`Ponto para ${nomes.join(' e ')}. Placar ${pontos}`}>
      {ondas.map((o) => (
        <i key={o.n} className="onda" style={{ left: o.x, top: o.y }} />
      ))}
      <span className="metade-nomes">
        {nomes.map((n, i) => (
          <Ajustado key={i}>{n}</Ajustado>
        ))}
      </span>
      <span className="metade-numero">
        <b className={pontos > 9 ? 'dois' : ''} key={`${partida.numero}-${partida.desempate ? 'd' : 'n'}-${pontos}`}>{pontos}</b>
      </span>
      <span className="metade-marcas">
        {seguidas > 0 && (
          <span className="marca reis">
            <img src={COROA} alt="" /> {seguidas === 1 ? '1 vitória' : `${seguidas} seguidas`}
          </span>
        )}
        {partida.saque === lado && (
          <span className="marca saque">
            <img src={BOLA} alt="" /> Saca
          </span>
        )}
        {falta1 && <span className="marca match">Ponto do jogo!</span>}
        {partida.desempate && (
          <span className="tres" aria-hidden="true">
            {Array.from({ length: PONTOS_DESEMPATE }, (_, i) => (
              <i key={i} className={i < pontos ? 'feito' : ''} />
            ))}
          </span>
        )}
      </span>
    </button>
  )
}

/** Quem entra no próximo jogo. */
function VemAi({ sessao }: { sessao: Sessao }) {
  const p = preverProximos(sessao)
  if (p.situacao === 'revanche') return null
  let texto = nomesDe(sessao, p.ids)
  if (p.situacao === 'quem-perder') texto += ' + quem perder'
  if (p.situacao === 'parimpar') texto += ` + ${p.entre!.map((id) => nomeDe(sessao, id)).join(' ou ')}`
  return (
    <p className="vem-ai">
      Vem aí: <b>{texto}</b>
    </p>
  )
}

/** Quanto falta para acabar o horário da quadra. */
function Relogio({ fim, aoAcabar }: { fim: string; aoAcabar: () => void }) {
  const [minutos, setMinutos] = useState<number | null>(null)
  const avisou = useRef(false)
  const acabar = useRef(aoAcabar)
  acabar.current = aoAcabar
  useEffect(() => {
    if (!/^\d\d:\d\d$/.test(fim)) return setMinutos(null)
    const conferir = () => {
      const [h, m] = fim.split(':').map(Number)
      const alvo = new Date()
      alvo.setHours(h, m, 0, 0)
      let falta = Math.ceil((alvo.getTime() - Date.now()) / 60000)
      if (falta < -12 * 60) falta += 24 * 60 // quadra que passa da meia-noite
      setMinutos(falta)
      if (falta <= 0 && falta > -3 && !avisou.current) {
        avisou.current = true
        som.apito(0.5, 0.5, 0.9)
        acabar.current()
      }
    }
    conferir()
    const t = setInterval(conferir, 15000)
    return () => clearInterval(t)
  }, [fim])
  if (minutos === null || minutos > 24 * 60) return null
  const texto = minutos <= 0 ? 'Horário da quadra acabou' : minutos < 60 ? `Faltam ${minutos} min de quadra` : `Quadra até ${fim}`
  return (
    <p className={`relogio ${minutos <= 10 ? 'acabando' : ''}`}>
      <Icone nome="relogio" tamanho={18} /> {texto}
    </p>
  )
}
