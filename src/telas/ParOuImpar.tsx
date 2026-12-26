// Par ou ímpar entre os dois que perderam: quem ganha faz dupla com quem estava de fora.
// Pode ser tirado na mão (é só tocar em quem ganhou) ou aqui no app, com animação.
import { useEffect, useRef, useState } from 'react'
import { Ajustado } from '../componentes/Ajustado.tsx'
import { Icone } from '../componentes/Icone.tsx'
import { nomeDe, nomesDe } from '../componentes/TextoDaDupla.ts'
import { Mao } from '../desenhos/Mao.tsx'
import { vibrar } from '../efeitos/celular.ts'
import { calar, duracaoDaFala, narrar } from '../efeitos/narrador.ts'
import * as som from '../efeitos/som.ts'
import { jogar } from '../estado/dados.ts'
import { falas } from '../regras/falas.ts'
import { decidirParOuImpar } from '../regras/jogo.ts'
import { sortearNumero } from '../regras/sorteio.ts'
import type { Sessao } from '../regras/tipos.ts'

type Momento = 'escolha' | 'balanco' | 'resultado'

export function ParOuImpar({ sessao, aoDesfazer }: { sessao: Sessao; aoDesfazer: () => void }) {
  const { esperando, candidatos } = sessao.decisao!
  const [momento, setMomento] = useState<Momento>('escolha')
  const [dedos, setDedos] = useState<[number, number]>([0, 0])
  const [balanco, setBalanco] = useState(0)
  const vivo = useRef(true)
  useEffect(() => {
    vivo.current = true
    return () => {
      vivo.current = false
      calar()
    }
  }, [])

  const soma = dedos[0] + dedos[1]
  // O primeiro é sempre "par" e o segundo "ímpar": a chance é a mesma para os dois.
  const ganhou = candidatos[soma % 2]
  const nomes = candidatos.map((id) => nomeDe(sessao, id))

  function escolher(id: string) {
    calar()
    const depois = jogar(`par ou ímpar de ${nomeDe(sessao, id)}`, (s) => decidirParOuImpar(s, id))
    if (depois?.etapa === 'jogo') som.apito(0.45)
  }

  async function tirarNoApp() {
    setMomento('balanco')
    setDedos([0, 0])
    void narrar(falas.parOuImpar())
    // As três batidas da mão acompanham o "par… ou… ímpar!" de quem gravou.
    const batida = Math.max(520, (duracaoDaFala(falas.parOuImpar()) * 1000) / 3)
    for (let i = 1; i <= 3; i++) {
      setBalanco(i)
      som.toque()
      vibrar(25)
      await new Promise((r) => setTimeout(r, batida))
      if (!vivo.current) return
    }
    // De 0 a 5 dedos: tem 3 pares e 3 ímpares, então é justo.
    const novos: [number, number] = [sortearNumero(6), sortearNumero(6)]
    setDedos(novos)
    setMomento('resultado')
    const total = novos[0] + novos[1]
    som.impacto(total % 2 ? 'mar' : 'sol')
    vibrar([40, 40, 120])
    void narrar(falas.deu(total, nomes[total % 2], nomeDe(sessao, esperando)))
  }

  return (
    <section className={`parimpar ${momento}`} aria-label="Par ou ímpar">
      <header>
        <h1>Par ou ímpar!</h1>
        <p>
          Quem ganhar joga com <b>{nomeDe(sessao, esperando)}</b>
        </p>
      </header>

      <div className="parimpar-maos">
        {candidatos.map((id, i) => {
          const venceu = momento === 'resultado' && id === ganhou
          return (
            <div key={id} className={`parimpar-lado ${i ? 'mar' : 'sol'} ${momento === 'resultado' ? (venceu ? 'venceu' : 'perdeu') : ''}`}>
              <div className="parimpar-mao" key={momento === 'balanco' ? balanco : momento}>
                <Mao dedos={momento === 'resultado' ? dedos[i] : 0} cor={i ? '#8dbcff' : '#ffe27a'} virada={i === 1} />
              </div>
              <b className="parimpar-nome"><Ajustado>{nomes[i]}</Ajustado></b>
              <span>{i ? 'ímpar' : 'par'}</span>
            </div>
          )
        })}
        {momento === 'resultado' && (
          <p className="parimpar-soma">
            {dedos[0]} + {dedos[1]} = <b>{soma}</b>
          </p>
        )}
      </div>

      <footer>
        {momento === 'escolha' && (
          <>
            <p>Tiraram na mão? Toque em quem ganhou:</p>
            <div className="parimpar-quem">
              {candidatos.map((id, i) => (
                <button key={id} type="button" className={`botao ${i ? '' : 'sol'}`} onClick={() => escolher(id)}>
                  <Ajustado>{nomes[i]}</Ajustado>
                </button>
              ))}
            </div>
            <button type="button" className="botao claro largo" onClick={tirarNoApp}>
              <Icone nome="dados" /> Tirar aqui no app
            </button>
            <button type="button" className="texto-botao" onClick={aoDesfazer}>Voltar</button>
          </>
        )}
        {momento === 'resultado' && (
          <>
            <p>
              <b>{nomesDe(sessao, [esperando, ganhou])}</b> contra <b>{nomesDe(sessao, sessao.resultados.at(-1)!.vencedores)}</b>
            </p>
            <button type="button" className="botao sol grande largo" onClick={() => escolher(ganhou)}>
              Começar o jogo {sessao.resultados.length + 1}
            </button>
          </>
        )}
      </footer>
    </section>
  )
}
