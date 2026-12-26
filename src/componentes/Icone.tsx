// Ícones do app, desenhados na mesma espessura.
const DESENHOS = {
  voltar: <path d="M15 5l-7 7 7 7" />,
  fechar: <path d="M6 6l12 12M18 6L6 18" />,
  mais: <path d="M12 5v14M5 12h14" />,
  menos: <path d="M5 12h14" />,
  desfazer: <path d="M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3" />,
  trofeu: <path d="M7 4h10v6a5 5 0 01-10 0zM7 6H4c0 3 1 5 3.500 5M17 6h3c0 3-1 5-3.500 5M12 15v4M8 20h8" />,
  turma: <path d="M9 11a3.500 3.500 0 100-7 3.500 3.500 0 000 7zM2.500 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 4.500a3.500 3.500 0 010 6.500M18 14.500c2.200.7 3.500 2.500 3.500 5.500" />,
  bandeira: <path d="M5 21V4M5 4c5-2 8 2 14 0v10c-6 2-9-2-14 0" />,
  som: <path d="M4 9.500v5h3.500L12 19V5L7.500 9.500zM16 9a4.500 4.500 0 010 6M18.500 6.500a8 8 0 010 11" />,
  mudo: <path d="M4 9.500v5h3.500L12 19V5L7.500 9.500zM16.500 9.500l5 5M21.500 9.500l-5 5" />,
  voz: <path d="M12 14.500a3 3 0 003-3v-5a3 3 0 00-6 0v5a3 3 0 003 3zM6 11.500a6 6 0 0012 0M12 17.500V21" />,
  camera: <path d="M4 8h3.500L9 5.500h6L16.500 8H20a1 1 0 011 1v9a1 1 0 01-1 1H4a1 1 0 01-1-1V9a1 1 0 011-1zM12 16.500a3.500 3.500 0 100-7 3.500 3.500 0 000 7z" />,
  imagem: <path d="M4 5h16a1 1 0 011 1v12a1 1 0 01-1 1H4a1 1 0 01-1-1V6a1 1 0 011-1zM3.500 16l5-5 4 4 3-3 5 5M15.500 9.500h.01" />,
  enviar: <path d="M12 15V4M8 7.500L12 3.500l4 4M6 11H5v9h14v-9h-1" />,
  baixar: <path d="M12 4v11M8 11.500l4 4 4-4M5 20h14" />,
  dados: <path d="M5 4h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1zM8.500 8.500h.01M15.500 8.500h.01M12 12h.01M8.500 15.500h.01M15.500 15.500h.01" />,
  pular: <path d="M6 5l7 7-7 7M18 5v14" />,
  trocar: <path d="M4 8h14l-3.500-3.500M20 16H6l3.500 3.500" />,
  lapis: <path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3" />,
  sair: <path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9" />,
  relogio: <path d="M12 21a9 9 0 100-18 9 9 0 000 18zM12 7.500V12l3 2" />,
  coroa: <path d="M4 18h16M4.500 15L3 7l5 3.500L12 5l4 5.500L21 7l-1.500 8z" />,
  lixo: <path d="M5 7h14M9.500 7V4.500h5V7M7 7l1 13h8l1-13" />,
  regras: <path d="M5 7h9M18 7h1M5 17h1M10 17h9M16 9a2 2 0 100-4 2 2 0 000 4zM8 19a2 2 0 100-4 2 2 0 000 4z" />,
  certo: <path d="M5 12.500l4.500 4.500L19 7" />,
} as const

export type NomeDoIcone = keyof typeof DESENHOS

export function Icone({ nome, tamanho = 24 }: { nome: NomeDoIcone; tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {DESENHOS[nome]}
    </svg>
  )
}
