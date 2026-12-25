// Texto de uma linha que encolhe até caber na largura disponível (nome comprido não quebra nem corta).
import { useLayoutEffect, useRef } from 'react'

export function Ajustado({ children, className = '' }: { children: string; className?: string }) {
  const texto = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = texto.current!
    const caixa = el.parentElement!
    const medir = () => {
      el.style.fontSize = ''
      const cabe = caixa.clientWidth
      const tem = el.offsetWidth
      if (cabe > 0 && tem > cabe) el.style.fontSize = `${Math.floor((cabe / tem) * 990) / 1000}em`
    }
    medir()
    const olheiro = new ResizeObserver(medir)
    olheiro.observe(caixa)
    void document.fonts?.ready.then(medir) // a letra do app pode chegar depois
    return () => olheiro.disconnect()
  }, [children])
  return (
    <span className={`ajustado ${className}`}>
      <span ref={texto}>{children}</span>
    </span>
  )
}
