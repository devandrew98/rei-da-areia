// Porta de entrada: liga o React e deixa o app funcionando sem internet.
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { acordarNosToques } from './efeitos/audio.ts'
import { lerDados } from './estado/dados.ts'
import { carregarGravacoes } from './voz/gravacoes.ts'
import './estilo/base.css'

// O iPhone só deixa sair som depois de um toque: qualquer toque no app já libera o do sorteio.
acordarNosToques(() => lerDados().ajustes.sons || lerDados().ajustes.narrador)
// A voz que alguém gravou neste celular fica pronta na memória, para o locutor não atrasar.
void carregarGravacoes()

createRoot(document.getElementById('raiz')!).render(<App />)

// Guarda o app no celular, para abrir sem internet.
// Só no site publicado (no computador de quem programa, o cache atrapalharia).
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js').catch(() => {
    /* dentro de outro site não é permitido: o app funciona normalmente com internet */
  })
