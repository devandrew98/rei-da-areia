// Porta de entrada: liga o React e deixa o app funcionando sem internet.
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import './estilo/base.css'

createRoot(document.getElementById('raiz')!).render(<App />)

// Só no site publicado (no computador de quem programa, o cache atrapalharia).
if (import.meta.env.PROD && 'serviceWorker' in navigator) void guardarNoAparelho()

/** Guarda o app no celular, para abrir sem internet. */
async function guardarNoAparelho() {
  try {
    await navigator.serviceWorker.register('./sw.js')
    const registro = await navigator.serviceWorker.ready
    // Uns segundos depois de abrir, guarda também o detector de rostos (menos para quem economiza dados).
    const economiza = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
    if (!economiza) setTimeout(() => registro.active?.postMessage('guardar-o-resto'), 6000)
  } catch {
    /* dentro de outro site não é permitido: o app funciona normalmente com internet */
  }
}
