// Service worker do Rei da Arena: guarda o app no celular para abrir sem internet.
// Os nomes em maiúsculas abaixo são preenchidos pelo vite.config.ts na hora do build.
const CACHE = 'rei-da-areia-__VERSAO__'
const ARQUIVOS = '__ARQUIVOS__'

// Instalação: baixa e guarda o app inteiro (menos de 1 MB), inclusive o que acha os rostos na foto.
self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches
      .open(CACHE)
      // cache: 'reload' ignora cópias velhas que o navegador tenha guardado
      .then((cache) => cache.addAll(ARQUIVOS.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  )
})

// Ativação: apaga as versões antigas do app.
self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((nomes) =>
        Promise.all(nomes.filter((n) => n.startsWith('rei-da-areia-') && n !== CACHE).map((n) => caches.delete(n))),
      )
      .then(() => self.clients.claim()),
  )
})

/** Na areia é comum o sinal existir mas não carregar nada: passou deste tempo, abre o que está guardado. */
const PACIENCIA = 2500

/** A página tenta a internet primeiro, para pegar atualização, mas sem deixar ninguém esperando. */
async function abrirPagina(pedido) {
  const guardada = await caches.match('./')
  if (!guardada) return fetch(pedido)
  const demorou = new Promise((pronto) => setTimeout(pronto, PACIENCIA))
  // no-cache: pergunta ao site se mudou, em vez de confiar na cópia que o navegador guardou
  const nova = await Promise.race([fetch(pedido, { cache: 'no-cache' }), demorou]).catch(() => null)
  return nova?.ok ? nova : guardada
}

// Pedidos: a página passa pela função acima; o resto vem do que está guardado.
self.addEventListener('fetch', (evento) => {
  const pedido = evento.request
  if (pedido.method !== 'GET' || new URL(pedido.url).origin !== location.origin) return

  if (pedido.mode === 'navigate') {
    evento.respondWith(abrirPagina(pedido))
    return
  }
  evento.respondWith(
    caches.match(pedido).then(
      (guardado) =>
        guardado ||
        fetch(pedido).then((resposta) => {
          if (resposta.ok) {
            const copia = resposta.clone()
            caches.open(CACHE).then((cache) => cache.put(pedido, copia))
          }
          return resposta
        }),
    ),
  )
})
