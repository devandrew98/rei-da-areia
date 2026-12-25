// Painel que sobe de baixo (ou aparece no meio, no computador). Usa o <dialog> do navegador:
// o botão voltar do Android, o Esc e o foco do teclado já funcionam sozinhos.
import { useEffect, useRef, type ReactNode } from 'react'
import { Icone } from './Icone.tsx'

interface Props {
  titulo: string
  aoFechar: () => void
  children: ReactNode
  /** Botões presos embaixo, sempre visíveis */
  rodape?: ReactNode
}

export function Painel({ titulo, aoFechar, children, rodape }: Props) {
  const caixa = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialogo = caixa.current!
    if (!dialogo.open) dialogo.showModal()
  }, [])

  return (
    <dialog
      ref={caixa}
      className="painel"
      aria-label={titulo}
      onCancel={(e) => {
        e.preventDefault()
        aoFechar()
      }}
      // Toque fora do painel fecha
      onClick={(e) => e.target === caixa.current && aoFechar()}
    >
      <div className="painel-dentro">
        <header className="painel-topo">
          <h2>{titulo}</h2>
          <button type="button" className="redondo" aria-label="Fechar" onClick={aoFechar}>
            <Icone nome="fechar" />
          </button>
        </header>
        <div className="painel-corpo">{children}</div>
        {rodape && <footer className="painel-rodape">{rodape}</footer>}
      </div>
    </dialog>
  )
}
