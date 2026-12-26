// Compartilhar e salvar: usa o menu do próprio celular (Instagram, WhatsApp...) quando existe.
import { NOME_DO_APP } from '../marca.ts'
import { nomesDe } from '../componentes/TextoDaDupla.ts'
import { campeoes, ranking } from '../regras/ranking.ts'
import type { Sessao } from '../regras/tipos.ts'

/** Quando o app roda dentro de uma página que bloqueia downloads, ela pode oferecer o próprio jeito de salvar. */
type SalvarDaPagina = (arquivo: { filename: string; data: Blob }) => Promise<unknown>
const salvarDaPagina = () => (window as unknown as { salvarArquivo?: SalvarDaPagina }).salvarArquivo

/** "expirou": o celular só abre o menu logo depois de um toque; é só tocar de novo. */
export type Desfecho = 'compartilhado' | 'copiado' | 'salvo' | 'cancelado' | 'expirou' | 'falhou'

const desistiu = (e: unknown) => e instanceof DOMException && e.name === 'AbortError'

/** Texto do ranking para mandar no grupo. */
export function textoDoRanking(s: Sessao): string {
  const linhas = ranking(s).map((l) => {
    const v = `${l.vitorias} ${l.vitorias === 1 ? 'vitória' : 'vitórias'}`
    const d = s.config.contarDerrotas ? `, ${l.derrotas} ${l.derrotas === 1 ? 'derrota' : 'derrotas'}` : ''
    return `${l.posicao}º ${nomesDe(s, l.ids)}: ${v}${d}`
  })
  const dia = new Date(s.criadaEm).toLocaleDateString('pt-BR')
  const titulo = `🏐 ${s.config.turma || 'Futevôlei'}, ${dia}`
  const topo = s.etapa === 'fim' && campeoes(s).length ? `\n🏆 ${nomesDe(s, campeoes(s))}` : ''
  return `${titulo}${topo}\n\n${linhas.join('\n')}\n\n${NOME_DO_APP}`
}

/** Abre o menu de compartilhar; se não existir, copia o texto. */
export async function compartilharTexto(texto: string): Promise<Desfecho> {
  if (navigator.share) {
    try {
      await navigator.share({ text: texto })
      return 'compartilhado'
    } catch (e) {
      if (desistiu(e)) return 'cancelado'
    }
  }
  try {
    await navigator.clipboard.writeText(texto)
    return 'copiado'
  } catch {
    return 'falhou'
  }
}

/** Este navegador consegue mandar imagem direto para outro app? */
export function podeCompartilharImagem(): boolean {
  try {
    return !!navigator.canShare?.({ files: [new File([''], 'foto.jpg', { type: 'image/jpeg' })] })
  } catch {
    return false
  }
}

export async function compartilharImagem(imagem: Blob, arquivo: string): Promise<Desfecho> {
  try {
    await navigator.share({ files: [new File([imagem], arquivo, { type: imagem.type })] })
    return 'compartilhado'
  } catch (e) {
    if (desistiu(e)) return 'cancelado'
    return e instanceof DOMException && e.name === 'NotAllowedError' ? 'expirou' : 'falhou'
  }
}

/** iPhone e iPad: "baixar" manda para a pasta Arquivos; pelo menu dá para "Salvar Imagem" direto nas Fotos. */
export const ehApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

export async function salvarImagem(imagem: Blob, arquivo: string): Promise<Desfecho> {
  const daPagina = salvarDaPagina()
  if (daPagina) {
    try {
      await daPagina({ filename: arquivo, data: imagem })
      return 'salvo'
    } catch {
      return 'cancelado'
    }
  }
  if (ehApple() && podeCompartilharImagem()) return compartilharImagem(imagem, arquivo)
  // Dentro de outro site, ou no navegador do Instagram e do Facebook, o download não funciona.
  if (window.self !== window.top || /Instagram|FBAN|FBAV/.test(navigator.userAgent)) return 'falhou'
  const url = URL.createObjectURL(imagem)
  const link = document.createElement('a')
  link.href = url
  link.download = arquivo
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 20000)
  return 'salvo'
}
