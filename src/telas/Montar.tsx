// Montar as duplas na mão: toque em dois nomes para trocar os dois de lugar.
import { useState } from 'react'
import { Icone } from '../componentes/Icone.tsx'
import { useCorDaBarra, useVoltar } from '../efeitos/celular.ts'
import { toque } from '../efeitos/som.ts'
import { Escalacao } from './Escalacao.tsx'
import '../estilo/sorteio.css'

interface Props {
  nomes: string[]
  aoVoltar: () => void
  aoComecar: (ordem: string[]) => void
}

export function Montar({ nomes, aoVoltar, aoComecar }: Props) {
  // A lista chega como foi digitada (1º e 2º juntos); na escalação, dupla é 1º com 3º. Daí esta arrumação.
  const [ordem, setOrdem] = useState(() => [nomes[0], nomes[2], nomes[1], nomes[3], ...nomes.slice(4)])
  const [escolhido, setEscolhido] = useState<number | null>(null)
  useVoltar(aoVoltar)
  useCorDaBarra('#03111f')

  function tocar(i: number) {
    toque()
    if (escolhido === null) return setEscolhido(i)
    if (escolhido !== i)
      setOrdem((o) => o.map((nome, n) => (n === i ? o[escolhido] : n === escolhido ? o[i] : nome)))
    setEscolhido(null)
  }

  return (
    <main className="tela sorteio montar">
      <header className="sorteio-topo">
        <button type="button" className="redondo" aria-label="Voltar" onClick={aoVoltar}>
          <Icone nome="voltar" />
        </button>
      </header>
      <div className="sorteio-frase">
        <h1>Quem começa?</h1>
        <p>{escolhido === null ? 'Toque em dois nomes para trocar de lugar.' : `Agora toque em quem troca com ${ordem[escolhido]}.`}</p>
      </div>
      <footer className="sorteio-pe">
        <Escalacao nomes={ordem} colocados={ordem.length} aoTocar={tocar} escolhido={escolhido} />
        <div className="sorteio-botoes">
          <button type="button" className="botao sol grande largo" onClick={() => aoComecar(ordem)}>
            Começar o jogo
          </button>
        </div>
      </footer>
    </main>
  )
}
