// Recursos do aparelho: vibrar, manter a tela acesa, botão voltar do Android e cor da barra de cima.
import { useEffect, useRef } from 'react'

/** iPhone e iPad (que às vezes se apresenta como Mac). */
export const ehApple = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

export function vibrar(padrao: number | number[]) {
  try {
    navigator.vibrate?.(padrao)
  } catch {
    /* iPhone não vibra por site: tudo bem */
  }
}

/** Não deixa a tela apagar enquanto o componente está na tela (ninguém quer desbloquear o celular a cada ponto). */
export function useTelaAcesa() {
  useEffect(() => {
    let trava: WakeLockSentinel | null = null
    let saiu = false
    const acender = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const nova = await navigator.wakeLock?.request('screen')
        if (saiu) void nova?.release()
        else trava = nova ?? null
      } catch {
        /* bateria fraca ou navegador antigo */
      }
    }
    void acender()
    // Ao trocar de app o celular solta a trava: pede de novo quando voltar.
    document.addEventListener('visibilitychange', acender)
    return () => {
      saiu = true
      document.removeEventListener('visibilitychange', acender)
      void trava?.release()
    }
  }, [])
}

/** Botão "voltar" do Android (e Esc no computador) chama a sua função em vez de sair do site. */
export function useVoltar(aoVoltar: () => void) {
  const funcao = useRef(aoVoltar)
  funcao.current = aoVoltar
  useEffect(() => {
    if (!('CloseWatcher' in window)) return
    let vivo = true
    let vigia: { onclose: (() => void) | null; destroy(): void }
    const vigiar = () => {
      vigia = new (window as unknown as { CloseWatcher: new () => typeof vigia }).CloseWatcher()
      vigia.onclose = () => {
        if (!vivo) return
        vigiar()
        funcao.current()
      }
    }
    try {
      vigiar()
    } catch {
      return
    }
    return () => {
      vivo = false
      vigia.destroy()
    }
  }, [])
}

/** Pinta a barra do navegador com a cor do topo da tela. */
export function useCorDaBarra(cor: string) {
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', cor)
  }, [cor])
}
