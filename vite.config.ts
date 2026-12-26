// Configuração do Vite: React + um plugin pequeno que gera o "sw.js",
// o arquivo que deixa o app abrir sem internet (na areia o sinal costuma ser ruim).
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/** Lista todos os arquivos de uma pasta (com subpastas). */
function listar(pasta: string): string[] {
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = join(pasta, nome)
    return statSync(caminho).isDirectory() ? listar(caminho) : [caminho]
  })
}

/**
 * Gera o service worker no fim do build.
 * A versão do cache é um resumo do conteúdo: mudou qualquer arquivo, muda a versão,
 * e o celular baixa o app novo sozinho (não precisa subir número na mão).
 */
function appSemInternet(): Plugin {
  let saida = ''
  return {
    name: 'app-sem-internet',
    apply: 'build',
    configResolved(config) {
      saida = config.build.outDir
    },
    generateBundle(_opcoes, pacote) {
      const gerados = Object.keys(pacote)
      const publicos = listar('public').map((c) => relative('public', c).replaceAll('\\', '/'))
      // A capa só aparece na prévia do link e a licença é só para ler: não precisam ocupar espaço no celular.
      const arquivos = ['./', ...[...gerados, ...publicos].filter((n) => !/\.(map|txt)$/.test(n) && n !== 'capa.jpg')]

      const resumo = createHash('sha256')
      for (const item of Object.values(pacote)) {
        resumo.update(item.fileName)
        resumo.update(item.type === 'chunk' ? item.code : item.source)
      }
      for (const nome of publicos) resumo.update(readFileSync(join('public', nome)))
      const versao = resumo.digest('hex').slice(0, 12)

      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: readFileSync('src/sw.modelo.js', 'utf8')
          .replace('__VERSAO__', versao)
          .replace("'__ARQUIVOS__'", JSON.stringify(arquivos)),
      })
      this.info(`app sem internet: versão ${versao}, ${arquivos.length} arquivos (${saida})`)
    },
  }
}

export default defineConfig({
  // Caminhos relativos: funciona em qualquer endereço (GitHub Pages, Vercel, pasta local...)
  base: './',
  plugins: [react(), appSemInternet()],
  build: { target: 'es2022' },
})
