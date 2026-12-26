// Editor da foto dos campeões: põe a foto, as coroas caem na cabeça de cada um,
// e dá para arrastar, aumentar, girar, trocar a moldura e o texto. Depois é salvar ou postar.
// Regra da casa: nada aqui faz a pessoa esperar. O que é pesado roda separado, e os botões ficam sempre livres.
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type MouseEvent, type PointerEvent, type WheelEvent } from 'react'
import { Icone } from '../componentes/Icone.tsx'
import { Painel } from '../componentes/Painel.tsx'
import { cenaDosCampeoes } from '../desenhos/podio.ts'
import { useCorDaBarra, useTelaAcesa, useVoltar, vibrar } from '../efeitos/celular.ts'
import { compartilharImagem, ehApple, podeCompartilharImagem, salvarImagem } from '../efeitos/compartilhar.ts'
import * as som from '../efeitos/som.ts'
import {
  ALTURA, CHAO, ENQUADRE_PADRAO, L, TEMPO_DA_QUEDA, daFotoParaTela, daTelaParaFoto, desenharArte, encaixe, enquadrarRostos, gerarImagem,
  nadaGuardado, noLetreiro, prenderEnquadre, prepararArte, quadroDaFoto, type Arte, type Enquadre, type Formato, type Foto as FotoPronta, type Moldura,
} from '../foto/arte.ts'
import { abrirDesenho, abrirFoto, prepararAbertura } from '../foto/carregar.ts'
import { partesDaData, textosDaLegenda, titulosPara, type Legenda } from '../foto/legenda.ts'
import { acharCoroas, coroasNoMeio, prepararDetector, type CoroaNaFoto, type LugarDaCoroa } from '../foto/rostos.ts'
import '../estilo/foto.css'

const MOLDURAS: { id: Moldura; nome: string }[] = [
  { id: 'praia', nome: 'Praia' },
  { id: 'figurinha', nome: 'Figurinha' },
  { id: 'arena', nome: 'Arena' },
]

/** A foto na moldura, com os rostos dos campeões que já foram achados. */
interface Base {
  foto: FotoPronta
  rostos: LugarDaCoroa[]
}

/** Tempo máximo (ms) procurando rostos. Passou disso, as coroas entram para pôr com o dedo. */
const PRAZO = 8000
/** Quanto dura o deslize da foto até os campeões, em ms. */
const TEMPO_DO_DESLIZE = 420

const esperar = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
/** Espera a tela ser desenhada, para uma conta pesada não atrasar o que a pessoa está vendo. */
const telaPintada = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r)))

let proximoId = 1

export function Foto({ inicio, aoVoltar }: { inicio: Legenda; aoVoltar: () => void }) {
  const [legenda, setLegenda] = useState(inicio)
  const [formato, setFormato] = useState<Formato>('story')
  const [moldura, setMoldura] = useState<Moldura>('praia')
  const [real, setReal] = useState<Base | null>(null)
  const [desenhos, setDesenhos] = useState<Record<string, Base>>({})
  const [coroas, setCoroas] = useState<CoroaNaFoto[]>([])
  /** Enquadres que a pessoa mudou com o dedo; os outros são automáticos */
  const [enquadres, setEnquadres] = useState<Record<string, Enquadre>>({})
  const [escolhida, setEscolhida] = useState<number | null>(null)
  const [ocupado, setOcupado] = useState<'abrindo' | 'procurando' | null>(null)
  const [preparando, setPreparando] = useState<'salvar' | 'compartilhar' | null>(null)
  const [textos, setTextos] = useState(false)
  const [aviso, setAviso] = useState<{ texto: string; n: number } | null>(null)
  const [paraSegurar, setParaSegurar] = useState<string | null>(null)
  const [pronto, setPronto] = useState(false)
  /** Largura do desenho na tela, em pixels de verdade */
  const [largura, setLargura] = useState(540)

  const tela = useRef<HTMLCanvasElement>(null)
  const camera = useRef<HTMLInputElement>(null)
  const galeria = useRef<HTMLInputElement>(null)
  const quedas = useRef(new Map<number, number>())

  useTelaAcesa()
  useVoltar(aoVoltar)
  useCorDaBarra('#03111f')
  const avisar = (texto: string) => setAviso({ texto, n: Date.now() })
  const escrever = (parte: Partial<Legenda>) => setLegenda((l) => ({ ...l, ...parte }))
  /** Na foto avulsa, quem diz quantos ganharam é o número de coroas. */
  const quantos = legenda.campeoes ?? (coroas.length || 2)

  // Deixa tudo pronto: letras, desenhos e o detector de rostos, que roda separado e não pesa aqui.
  useEffect(() => {
    let vivo = true
    void prepararArte().then(() => vivo && setPronto(true))
    prepararDetector()
    prepararAbertura()
    return () => {
      vivo = false
    }
  }, [])

  // O celular mostra a foto bem menor que o arquivo final: desenhar só os pixels que aparecem deixa tudo leve.
  useEffect(() => {
    const olheiro = new ResizeObserver(([e]) => {
      const l = e.contentRect.width * Math.max(1.5, Math.min(devicePixelRatio, 2))
      if (l) setLargura(Math.round(Math.min(L, l)))
    })
    olheiro.observe(tela.current!)
    return () => olheiro.disconnect()
  }, [])

  // Enquanto não tem foto, aparece um desenho dos campeões. Um de cada vez, começando pela moldura que está na tela.
  const semFoto = !real
  const desenhados = inicio.campeoes ?? 2
  const desenhosFeitos = useRef(new Set<string>())
  useEffect(() => {
    if (!semFoto) return
    let vivo = true
    void (async () => {
      for (const id of [moldura, ...MOLDURAS.map((m) => m.id)]) {
        const chave = `${id}-${formato}`
        if (desenhosFeitos.current.has(chave)) continue
        desenhosFeitos.current.add(chave)
        const cena = cenaDaMoldura(id, formato, desenhados)
        const foto = await abrirDesenho(cena.svg, cena.l, cena.a, 0.55)
        if (!vivo) return void desenhosFeitos.current.delete(chave)
        setDesenhos((d) => ({ ...d, [chave]: { foto, rostos: cena.cabecas } }))
        await telaPintada()
      }
    })()
    return () => {
      vivo = false
    }
    // A moldura só decide qual vem primeiro; trocar de moldura não precisa refazer nada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semFoto, formato])

  /** Junta tudo o que a arte precisa para uma moldura. */
  const montar = useCallback(
    (m: Moldura): Arte | null => {
      const chave = `${m}-${formato}`
      const base = real ?? desenhos[chave]
      if (!base) return null
      return {
        formato,
        moldura: m,
        foto: base.foto,
        enquadre: !real ? ENQUADRE_PADRAO : (enquadres[chave] ?? enquadrarRostos(base.foto, quadroDaFoto(m, formato), base.rostos)),
        coroas: real ? coroas : base.rostos.map((r, i) => ({ ...r, id: -1 - i })),
        comTrofeu: !!real,
        ...textosDaLegenda(legenda, quantos),
      }
    },
    [formato, real, desenhos, enquadres, coroas, legenda, quantos],
  )
  const arte = useMemo(() => montar(moldura), [montar, moldura])
  const miniaturas = useMemo(() => MOLDURAS.map((m) => (pronto ? montar(m.id) : null)), [montar, pronto])

  // -------------------------------------------------------------------------
  // Desenhar na tela e deixar o arquivo final pronto
  // -------------------------------------------------------------------------
  const arteAtual = useRef<Arte | null>(null)
  arteAtual.current = arte
  const guardados = useRef(nadaGuardado())
  /** A foto deslizando até os campeões que acabaram de ser achados */
  const deslize = useRef<{ de: Enquadre; inicio: number } | null>(null)
  const quadro = useRef(0)
  const desenhar = useCallback(() => {
    cancelAnimationFrame(quadro.current)
    quadro.current = requestAnimationFrame(function passo() {
      const c = tela.current?.getContext('2d')
      let a = arteAtual.current
      if (!c || !a) return
      const agora = performance.now()
      for (const [id, comecou] of quedas.current) if (agora - comecou > TEMPO_DA_QUEDA) quedas.current.delete(id)
      const d = deslize.current
      if (d) {
        const t = (agora - d.inicio) / TEMPO_DO_DESLIZE
        if (t >= 1) deslize.current = null
        else a = { ...a, enquadre: entre(d.de, a.enquadre, 1 - (1 - Math.max(0, t)) ** 3) }
      }
      desenharArte(c, a, c.canvas.width / L, guardados.current, { inicio: quedas.current, agora })
      if (quedas.current.size || deslize.current) quadro.current = requestAnimationFrame(passo)
    })
  }, [])
  useEffect(() => {
    if (pronto) desenhar()
  }, [arte, pronto, largura, desenhar])
  useEffect(() => () => cancelAnimationFrame(quadro.current), [])

  const imagem = useRef<{ arte: Arte; blob: Blob } | null>(null)
  const gerar = useCallback(async (a: Arte): Promise<Blob> => {
    if (imagem.current?.arte === a) return imagem.current.blob
    let completa = a
    if (!a.comTrofeu) {
      // Sem foto de verdade: o desenho da tela é reduzido, então refaz no tamanho cheio.
      const cena = cenaDaMoldura(a.moldura, a.formato, desenhados)
      completa = { ...a, foto: await abrirDesenho(cena.svg, cena.l, cena.a) }
    }
    const blob = await gerarImagem(completa)
    imagem.current = { arte: a, blob }
    return blob
  }, [desenhados])
  useEffect(() => {
    if (!arte || !pronto || !real || ocupado) return
    // Parou de mexer? O arquivo já fica pronto: o menu de compartilhar do iPhone só abre se for na hora do toque.
    const t = setTimeout(() => {
      if (!dedos.current.size) void gerar(arte).catch(() => {})
    }, 1200)
    return () => clearTimeout(t)
  }, [arte, pronto, real, ocupado, gerar])

  // -------------------------------------------------------------------------
  // Pôr a foto
  // -------------------------------------------------------------------------
  /** Conta as fotos escolhidas: se trocar de foto no meio da procura, o resultado da antiga é ignorado */
  const vez = useRef(0)
  /** O que está na tela agora, para quem está no meio de uma espera poder consultar */
  const ocupadoAgora = useRef(ocupado)
  ocupadoAgora.current = ocupado
  /** Outros rostos da foto, para o botão de mais coroa */
  const sobraram = useRef<LugarDaCoroa[]>([])
  useEffect(() => () => void vez.current++, [])

  async function receberFoto(e: ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0]
    e.target.value = '' // para poder escolher a mesma foto de novo
    if (!arquivo) return
    const minha = ++vez.current
    setOcupado('abrindo')
    let foto: FotoPronta
    try {
      foto = await abrirFoto(arquivo)
    } catch {
      if (minha === vez.current) {
        setOcupado(null)
        avisar('Não consegui abrir esta foto. Tente outra.')
      }
      return
    }
    if (minha !== vez.current) return
    setEnquadres({})
    setCoroas([])
    setEscolhida(null)
    sobraram.current = []
    setReal({ foto, rostos: [] })
    setOcupado('procurando')
    void coroar(foto, minha)
  }

  /** Procura os campeões com a foto já na tela; a pessoa pode ir mexendo enquanto isso. */
  async function coroar(foto: FotoPronta, minha: number) {
    const procurados = legenda.campeoes ?? 2
    let achados: LugarDaCoroa[] = []
    await telaPintada()
    try {
      achados = await Promise.race([acharCoroas(foto.tamanhos[0], procurados), esperar(PRAZO).then(() => [])])
    } catch {
      /* sem internet na primeira vez, celular muito antigo...: as coroas vão para o meio, logo abaixo */
    }
    if (minha !== vez.current) return
    const donos = achados.slice(0, procurados).sort((a, b) => a.u - b.u)
    sobraram.current = achados.slice(procurados)
    if (arteAtual.current) deslize.current = { de: arteAtual.current.enquadre, inicio: performance.now() }
    setOcupado(null)
    setReal({ foto, rostos: donos })
    largarCoroas(donos.length ? donos : coroasNoMeio(procurados))
    if (!donos.length) avisar('Não achei os rostos. Arraste cada coroa até a cabeça.')
    else if (donos.length < procurados) avisar(legenda.campeoes ? 'Faltou alguém? Toque em "+ Coroa".' : 'Ganhou mais gente? Toque em "+ Coroa".')
    else if (!legenda.nomes) avisar('Toque no letreiro e escreva os nomes.')
    else avisar('Coroados! Dá para arrastar e ajustar.')
  }

  /** Solta coroas do céu, uma depois da outra. */
  function largarCoroas(lugares: LugarDaCoroa[], juntar = false) {
    const novas = lugares.map((l) => ({ ...l, id: proximoId++ }))
    novas.forEach((k, i) => {
      const espera = 60 + i * 170
      quedas.current.set(k.id, performance.now() + espera)
      setTimeout(() => {
        som.coroa()
        vibrar(30)
      }, espera + TEMPO_DA_QUEDA * 0.55)
    })
    setCoroas((antigas) => (juntar ? [...antigas, ...novas] : novas))
    return novas
  }

  function maisUmaCoroa() {
    const a = arteAtual.current
    if (!a) return
    const q = quadroDaFoto(a.moldura, a.formato)
    // Tem mais alguém na foto? A coroa já vai para a cabeça certa, e a foto se ajeita para caber todo mundo.
    const proxima = sobraram.current.shift()
    if (proxima) {
      const { x, y } = daFotoParaTela(a, proxima.u, proxima.v)
      if (Math.abs(x - q.cx) > q.l / 2 || Math.abs(y - q.cy) > q.a / 2) setEnquadres({})
      deslize.current = { de: a.enquadre, inicio: performance.now() }
      setReal((r) => r && { ...r, rostos: [...r.rostos, proxima] })
      largarCoroas([proxima], true)
      return
    }
    const { u, v } = daTelaParaFoto(a, q.cx, q.cy - q.a * 0.12)
    const tamanho = coroas.length ? coroas.reduce((s, k) => s + k.tamanho, 0) / coroas.length : 0.24
    const [nova] = largarCoroas([{ u, v, tamanho, giro: 0 }], true)
    setEscolhida(nova.id)
  }

  function tirarCoroa(id: number) {
    setCoroas((c) => c.filter((k) => k.id !== id))
    setEscolhida(null)
    som.voltou()
  }

  // -------------------------------------------------------------------------
  // Dedos: um arrasta, dois aumentam e giram. Vale para a coroa escolhida ou para a foto.
  // -------------------------------------------------------------------------
  const dedos = useRef(new Map<number, { x: number; y: number }>())
  const gesto = useRef<{ alvo: number | null; arte: Arte; inicio: { x: number; y: number }[]; andou: boolean } | null>(null)
  /** O último toque foi um arrasto, ou pegou uma coroa? Então ele não conta como toque no letreiro. */
  const mexeu = useRef(false)

  const paraArte = (e: { clientX: number; clientY: number }) => {
    const caixa = tela.current!.getBoundingClientRect()
    const k = L / caixa.width
    return { x: (e.clientX - caixa.x) * k, y: (e.clientY - caixa.y) * k }
  }
  const mudarEnquadre = (a: Arte, e: Enquadre) => {
    deslize.current = null
    setEnquadres((t) => ({ ...t, [`${a.moldura}-${a.formato}`]: prenderEnquadre(a.foto, quadroDaFoto(a.moldura, a.formato), e) }))
  }
  const mudarCoroa = (id: number, novo: Partial<CoroaNaFoto>) => setCoroas((c) => c.map((k) => (k.id === id ? { ...k, ...novo } : k)))

  /** Qual coroa está debaixo do dedo? A mais perto ganha, com folga para dedo grande. */
  function coroaEm(a: Arte, p: { x: number; y: number }) {
    let melhor: { id: number; longe: number } | null = null
    for (const k of a.coroas) {
      const c = daFotoParaTela(a, k.u, k.v)
      const tamanho = k.tamanho * c.larguraDaFoto
      const giro = k.giro + c.giro
      const longe = Math.hypot(p.x - (c.x + Math.sin(giro) * tamanho * 0.25), p.y - (c.y - Math.cos(giro) * tamanho * 0.25))
      if (longe < Math.max(70, tamanho * 0.6) && (!melhor || longe < melhor.longe)) melhor = { id: k.id, longe }
    }
    return melhor?.id ?? null
  }

  function recomecarGesto(alvo: number | null, andou: boolean) {
    gesto.current = { alvo, arte: arteAtual.current!, inicio: [...dedos.current.values()].map((d) => ({ ...d })), andou }
  }

  function aoEncostar(e: PointerEvent<HTMLDivElement>) {
    if (!dedos.current.size) mexeu.current = false
    if (!real || !arteAtual.current || (e.target as HTMLElement).closest('button')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    if (dedos.current.size >= 2) return
    dedos.current.set(e.pointerId, paraArte(e))
    if (dedos.current.size === 1) {
      const alvo = coroaEm(arteAtual.current, paraArte(e))
      if (alvo !== null) {
        mexeu.current = true
        setEscolhida(alvo)
      }
      recomecarGesto(alvo, false)
    } else {
      // Segundo dedo: continua na coroa que já estava escolhida, ou mexe na foto.
      mexeu.current = true
      recomecarGesto(gesto.current?.alvo ?? escolhida, true)
    }
  }

  function aoArrastar(e: PointerEvent<HTMLDivElement>) {
    const g = gesto.current
    if (!g || !dedos.current.has(e.pointerId)) return
    dedos.current.set(e.pointerId, paraArte(e))
    const agora = [...dedos.current.values()]
    const [a0, b0] = g.inicio
    const [a1, b1] = agora
    if (!g.andou && Math.hypot(a1.x - a0.x, a1.y - a0.y) < 14) return // tremidinha do dedo não é arrasto
    g.andou = true
    mexeu.current = true

    const meio0 = b0 ? { x: (a0.x + b0.x) / 2, y: (a0.y + b0.y) / 2 } : a0
    const meio1 = b0 ? { x: (a1.x + b1.x) / 2, y: (a1.y + b1.y) / 2 } : a1
    const aumento = b0 ? Math.hypot(a1.x - b1.x, a1.y - b1.y) / Math.max(1, Math.hypot(a0.x - b0.x, a0.y - b0.y)) : 1
    const giro = b0 ? Math.atan2(b1.y - a1.y, b1.x - a1.x) - Math.atan2(b0.y - a0.y, b0.x - a0.x) : 0

    if (g.alvo !== null) {
      const k = g.arte.coroas.find((x) => x.id === g.alvo)
      if (!k) return
      const c = daFotoParaTela(g.arte, k.u, k.v)
      const { u, v } = daTelaParaFoto(g.arte, c.x + meio1.x - meio0.x, c.y + meio1.y - meio0.y)
      mudarCoroa(k.id, { u, v, tamanho: Math.min(1.5, Math.max(0.03, k.tamanho * aumento)), giro: k.giro + giro })
      return
    }
    const q = quadroDaFoto(g.arte.moldura, g.arte.formato)
    const { dx, dy } = encaixe(g.arte.foto, q, g.arte.enquadre)
    // Posição dos dedos no espaço da foto (que pode estar inclinado, na figurinha)
    const local = (p: { x: number; y: number }) => ({
      x: (p.x - q.cx) * Math.cos(q.giro) + (p.y - q.cy) * Math.sin(q.giro),
      y: -(p.x - q.cx) * Math.sin(q.giro) + (p.y - q.cy) * Math.cos(q.giro),
    })
    const m0 = local(meio0)
    const m1 = local(meio1)
    // O ponto da foto que estava embaixo dos dedos continua embaixo deles.
    mudarEnquadre(g.arte, { ...g.arte.enquadre, zoom: g.arte.enquadre.zoom * aumento, x: (m1.x - (m0.x - dx) * aumento) / q.l, y: (m1.y - (m0.y - dy) * aumento) / q.a })
  }

  function aoSoltar(e: PointerEvent<HTMLDivElement>) {
    const g = gesto.current
    if (!dedos.current.delete(e.pointerId) || !g) return
    if (dedos.current.size) recomecarGesto(g.alvo, true) // sobrou um dedo: continua arrastando dali
    else {
      if (!g.andou && g.alvo === null) setEscolhida(null) // toque fora: solta a coroa
      gesto.current = null
    }
  }

  /** Tocou no título ou nos nomes? Abre direto o lugar de escrever. */
  function aoTocar(e: MouseEvent<HTMLDivElement>) {
    if (mexeu.current || (e.target as HTMLElement).closest('button')) return
    if (noLetreiro(moldura, formato, paraArte(e).y)) setTextos(true)
  }

  /** Alça da coroa: puxa para aumentar e girar com um dedo só. */
  function puxarAlca(e: PointerEvent<HTMLButtonElement>, k: CoroaNaFoto) {
    e.stopPropagation()
    const a = arteAtual.current!
    const c = daFotoParaTela(a, k.u, k.v)
    const p0 = paraArte(e)
    const alca = e.currentTarget
    alca.setPointerCapture(e.pointerId)
    const mover = (ev: globalThis.PointerEvent) => {
      const p = paraArte(ev)
      mudarCoroa(k.id, {
        tamanho: Math.min(1.5, Math.max(0.03, (k.tamanho * Math.hypot(p.x - c.x, p.y - c.y)) / Math.max(1, Math.hypot(p0.x - c.x, p0.y - c.y)))),
        giro: k.giro + Math.atan2(p.y - c.y, p.x - c.x) - Math.atan2(p0.y - c.y, p0.x - c.x),
      })
    }
    const soltar = () => {
      alca.removeEventListener('pointermove', mover)
      alca.removeEventListener('pointerup', soltar)
      alca.removeEventListener('pointercancel', soltar)
    }
    alca.addEventListener('pointermove', mover)
    alca.addEventListener('pointerup', soltar)
    alca.addEventListener('pointercancel', soltar)
  }

  /** No computador, a rodinha do mouse aumenta a coroa escolhida ou a foto. */
  function aoRodar(e: WheelEvent) {
    const a = arteAtual.current
    if (!real || !a) return
    const fator = Math.exp(-e.deltaY * 0.0012)
    const k = coroas.find((x) => x.id === escolhida)
    if (k) mudarCoroa(k.id, { tamanho: Math.min(1.5, Math.max(0.03, k.tamanho * fator)) })
    else mudarEnquadre(a, { ...a.enquadre, zoom: a.enquadre.zoom * fator })
  }

  // -------------------------------------------------------------------------
  // Salvar e compartilhar
  // -------------------------------------------------------------------------
  const { dia, mes, ano } = partesDaData(legenda.quando)
  const arquivo = `rei-da-areia-${ano}-${mes}-${dia}-${formato}.jpg`
  const entregando = useRef(false)

  async function entregar(como: 'salvar' | 'compartilhar') {
    if (!arteAtual.current || entregando.current) return
    entregando.current = true
    setEscolhida(null)
    const jaEstava = !ocupado && imagem.current?.arte === arteAtual.current
    if (!jaEstava) setPreparando(como)
    try {
      // Ainda abrindo a foto ou procurando os rostos? Espera as coroas entrarem.
      while (ocupadoAgora.current) await telaPintada()
      const blob = await gerar(arteAtual.current)
      setPreparando(null)
      const desfecho = como === 'salvar' ? await salvarImagem(blob, arquivo) : await compartilharImagem(blob, arquivo)
      if (desfecho === 'salvo') avisar('Foto salva!')
      else if (desfecho === 'compartilhado' && como === 'compartilhar') avisar('Foto enviada!')
      // Demorou a ficar pronta e o celular não abriu o menu: agora ela já está pronta, o próximo toque abre.
      else if (desfecho === 'expirou' && !jaEstava) avisar(`Foto pronta! Toque de novo em ${como === 'salvar' ? 'Salvar' : 'Postar'}.`)
      // Último recurso, funciona em qualquer celular: segurar o dedo na imagem.
      else if (desfecho === 'expirou' || desfecho === 'falhou') setParaSegurar(URL.createObjectURL(blob))
    } catch {
      avisar('Não consegui montar a imagem. Tente de novo.')
    } finally {
      entregando.current = false
      setPreparando(null)
    }
  }

  const coroaEscolhida = real ? coroas.find((k) => k.id === escolhida) : undefined
  const podeMandar = podeCompartilharImagem()
  const { titulo, nomes } = textosDaLegenda(legenda, quantos)

  return (
    <main className="tela foto">
      <header className="foto-topo">
        <button type="button" className="redondo" aria-label="Voltar" onClick={aoVoltar}>
          <Icone nome="voltar" />
        </button>
        <div className="foto-formato" role="radiogroup" aria-label="Tamanho da foto">
          {(['story', 'feed'] as const).map((f) => (
            <button key={f} type="button" role="radio" aria-checked={formato === f} onClick={() => setFormato(f)}>
              {f === 'story' ? 'Story' : 'Feed'}
            </button>
          ))}
        </div>
        <button type="button" className="redondo" aria-label="Mudar os textos" onClick={() => setTextos(true)}>
          <Icone nome="lapis" />
        </button>
      </header>

      <div className="foto-meio">
        <div className={`palco ${formato} ${real ? 'mexe' : ''}`} onPointerDown={aoEncostar} onPointerMove={aoArrastar} onPointerUp={aoSoltar} onPointerCancel={aoSoltar} onClick={aoTocar} onWheel={aoRodar}>
          <canvas ref={tela} width={largura} height={Math.round((largura * ALTURA[formato]) / L)} role="img" aria-label={`Foto dos campeões: ${titulo}, ${nomes}`} />
          {ocupado && (
            <div key={ocupado} className={`varredura ${ocupado}`} role="status">
              {ocupado === 'procurando' && <i />}
              <p>{ocupado === 'abrindo' ? 'Abrindo a foto…' : 'Procurando os campeões…'}</p>
            </div>
          )}
          {arte && coroaEscolhida && <Alcas arte={arte} coroa={coroaEscolhida} aoPuxar={puxarAlca} aoTirar={tirarCoroa} />}
        </div>
      </div>

      <footer className="foto-pe">
        <div className="molduras" role="radiogroup" aria-label="Moldura">
          {MOLDURAS.map((m, i) => (
            <button key={m.id} type="button" role="radio" aria-checked={moldura === m.id} onClick={() => { deslize.current = null; setMoldura(m.id); som.toque() }}>
              <Miniatura arte={miniaturas[i]} formato={formato} mexendo={() => dedos.current.size > 0} />
              {m.nome}
            </button>
          ))}
        </div>

        {real ? (
          <div className="foto-ferramentas">
            <button type="button" aria-label="Trocar foto" onClick={() => galeria.current!.click()}><Icone nome="imagem" tamanho={21} /> Trocar</button>
            <button type="button" aria-label="Mais coroa" disabled={!!ocupado} onClick={maisUmaCoroa}><Icone nome="coroa" tamanho={21} /> + Coroa</button>
            <button type="button" aria-label="Escrever os nomes" onClick={() => setTextos(true)}><Icone nome="lapis" tamanho={21} /> Nomes</button>
          </div>
        ) : (
          <div className="foto-escolher">
            <button type="button" className="botao sol" onClick={() => camera.current!.click()}><Icone nome="camera" /> Tirar foto</button>
            <button type="button" className="botao sol" onClick={() => galeria.current!.click()}><Icone nome="imagem" /> Galeria</button>
          </div>
        )}

        <div className="foto-acoes">
          <button type="button" className={`botao ${podeMandar ? 'claro' : 'coral'}`} disabled={!arte} aria-busy={preparando === 'salvar'} onClick={() => entregar('salvar')}>
            <Icone nome="baixar" /> {preparando === 'salvar' ? 'Preparando…' : 'Salvar'}
          </button>
          {podeMandar && (
            <button type="button" className="botao coral" disabled={!arte} aria-busy={preparando === 'compartilhar'} onClick={() => entregar('compartilhar')}>
              <Icone nome="enviar" /> {preparando === 'compartilhar' ? 'Preparando…' : 'Postar'}
            </button>
          )}
        </div>
        <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={receberFoto} />
        <input ref={galeria} type="file" accept="image/*" hidden onChange={receberFoto} />
      </footer>

      {textos && (
        <Painel titulo="Textos da foto" aoFechar={() => setTextos(false)} rodape={<button type="button" className="botao largo" onClick={() => setTextos(false)}>Pronto</button>}>
          <label className="foto-campo primeiro">
            Nomes (pode pôr o @ do Instagram)
            <input value={legenda.nomes} maxLength={90} placeholder="Quem ganhou?" onChange={(e) => escrever({ nomes: e.target.value })} autoComplete="off" autoCapitalize="words" enterKeyHint="done" />
          </label>
          <h3 className="painel-titulo">Título</h3>
          <div className="fichas">
            {titulosPara(quantos).map((t) => (
              <button key={t} type="button" className={`sugestao ${t === titulo ? 'escolhido' : ''}`} aria-pressed={t === titulo} onClick={() => escrever({ titulo: t })}>{t}</button>
            ))}
          </div>
          <label className="foto-campo">
            Ou escreva o seu
            <input value={titulo} maxLength={28} onChange={(e) => escrever({ titulo: e.target.value })} autoComplete="off" enterKeyHint="done" />
          </label>
          <label className="foto-campo">
            Turma, lugar e data
            <input value={legenda.evento} maxLength={60} onChange={(e) => escrever({ evento: e.target.value })} autoComplete="off" enterKeyHint="done" />
          </label>
          {!legenda.noite && (
            <label className="foto-campo">
              Quantas vitórias? (se quiser mostrar)
              <input value={legenda.vitorias ?? ''} inputMode="numeric" maxLength={3} placeholder="Ex.: 5" autoComplete="off" enterKeyHint="done"
                onChange={(e) => { const n = e.target.value.replace(/\D/g, ''); escrever({ vitorias: n ? Number(n) : null }) }} />
            </label>
          )}
        </Painel>
      )}
      {paraSegurar && (
        <Painel titulo="Salvar a foto" aoFechar={() => { URL.revokeObjectURL(paraSegurar); setParaSegurar(null) }}>
          <p className="painel-texto">{ehApple() ? 'Segure o dedo na foto e toque em "Salvar em Fotos".' : 'Segure o dedo na foto (ou clique com o botão direito) e escolha "Baixar imagem".'}</p>
          <img className="foto-segurar" src={paraSegurar} alt="Foto dos campeões pronta" />
        </Painel>
      )}
      {aviso && <div key={aviso.n} className="aviso foto-aviso" role="status">{aviso.texto}</div>}
    </main>
  )
}

/** Desenho dos campeões no pódio, no tamanho do espaço da foto. */
function cenaDaMoldura(m: Moldura, formato: Formato, quantos: number) {
  const { l, a } = quadroDaFoto(m, formato)
  return { l, a, ...cenaDosCampeoes(quantos, l, a, CHAO[m]) }
}

/** Um ponto do caminho entre dois enquadres (t de 0 a 1). */
function entre(de: Enquadre, ate: Enquadre, t: number): Enquadre {
  const meio = (a: number, b: number) => a + (b - a) * t
  return { zoom: meio(de.zoom, ate.zoom), x: meio(de.x, ate.x), y: meio(de.y, ate.y), sobra: Math.max(de.sobra, ate.sobra) }
}

/** Contorno da coroa escolhida, com o botão de tirar e a alça de aumentar e girar. */
function Alcas({ arte, coroa, aoPuxar, aoTirar }: { arte: Arte; coroa: CoroaNaFoto; aoPuxar: (e: PointerEvent<HTMLButtonElement>, k: CoroaNaFoto) => void; aoTirar: (id: number) => void }) {
  const c = daFotoParaTela(arte, coroa.u, coroa.v)
  const largura = coroa.tamanho * c.larguraDaFoto
  const H = ALTURA[arte.formato]
  return (
    <div className="alcas" style={{ left: `${(c.x / L) * 100}%`, top: `${(c.y / H) * 100}%`, width: `${(largura / L) * 100}%`, aspectRatio: '200 / 150', transform: `translate(-50%, -82.7%) rotate(${coroa.giro + c.giro}rad)`, transformOrigin: '50% 82.7%' }}>
      <button type="button" className="alca-tirar" aria-label="Tirar esta coroa" onClick={() => aoTirar(coroa.id)}><Icone nome="fechar" tamanho={18} /></button>
      <button type="button" className="alca-girar" aria-label="Arraste para aumentar e girar a coroa" onPointerDown={(e) => aoPuxar(e, coroa)}><Icone nome="trocar" tamanho={18} /></button>
    </div>
  )
}

/** Prévia pequena de cada moldura, desenhada com a foto de verdade. */
function Miniatura({ arte, formato, mexendo }: { arte: Arte | null; formato: Formato; mexendo: () => boolean }) {
  const tela = useRef<HTMLCanvasElement>(null)
  const guardados = useRef(nadaGuardado())
  const largura = 132
  useEffect(() => {
    if (!arte) return
    // Espera a pessoa parar e tirar o dedo: a prévia não precisa acompanhar o arrasto.
    const t = setInterval(() => {
      if (mexendo()) return
      clearInterval(t)
      desenharArte(tela.current!.getContext('2d')!, arte, largura / L, guardados.current)
    }, 220)
    return () => clearInterval(t)
    // "mexendo" só consulta os dedos na hora: não é motivo para redesenhar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arte])
  return <canvas ref={tela} width={largura} height={Math.round((largura * ALTURA[formato]) / L)} aria-hidden="true" />
}
