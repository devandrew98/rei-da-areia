// Porta de entrada: liga o React e deixa o app funcionando sem internet.
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import './estilo/base.css'

createRoot(document.getElementById('raiz')!).render(<App />)

// Guarda o app no celular, para abrir sem internet.
// Só no site publicado (no computador de quem programa, o cache atrapalharia).
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js').catch(() => {
    /* dentro de outro site não é permitido: o app funciona normalmente com internet */
  })
