// Editor da foto dos campeões: põe a foto, as coroas caem na cabeça de cada um (e, com a turma toda, também as
// medalhas e a lanterna). Dá para arrastar, trocar, aumentar, girar, mudar a moldura e o texto. Depois é salvar ou postar.
// Regra da casa: nada aqui faz a pessoa esperar. O que é pesado roda separado, e os botões ficam sempre livres.
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type MouseEvent, type PointerEvent, type WheelEvent } from 'react'
import { Icone } from '../componentes/Icone.tsx'
import { Painel } from '../componentes/Painel.tsx'
import { svgParaUrl } from '../desenhos/ouro.ts'
import { cenaDosCampeoes } from '../desenhos/podio.ts'
import { DESENHO_DO_PREMIO } from '../desenhos/premios.ts'
import { ehApple, useCorDaBarra, useTelaAcesa, useVoltar, vibrar } from '../efeitos/celular.ts'
import { compartilharArquivo, podeCompartilhar, salvarImagem } from '../efeitos/compartilhar.ts'
import * as som from '../efeitos/som.ts'
import {
  ALTURA, CHAO, ENQUADRE_PADRAO, L, TEMPO_DA_QUEDA, caixaDoPremio, daFotoParaTela, daTelaParaFoto, desenharArte, encaixe, enquadrarRostos, gerarImagem,
  nadaGuardado, noLetreiro, prenderEnquadre, prepararArte, quadroDaFoto, type Arte, type Enquadre, type Formato, type Foto as FotoPronta, type Moldura,
} from '../foto/arte.ts'
import { abrirDesenho, abrirFoto, prepararAbertura } from '../foto/carregar.ts'
import { partesDaData, textosDaLegenda, titulosPara, type Legenda } from '../foto/legenda.ts'
import {
  PREMIOS, distribuir, ehFotoDaTurma, inverterPremios, juntarGente, lugarDoPremio, principais, reguaDoPremio, rostoPerto, soltarPremio, trocarTipo,
  type Premio, type PremioNaFoto,
} from '../foto/premios.ts'
import type { Cabeca, LugarDaCoroa } from '../foto/procurar.ts'
import { acharGente, coroasNoMeio, prepararDetector } from '../foto/rostos.ts'
import '../estilo/foto.css'

const MOLDURAS: { id: Moldura; nome: string }[] = [
  { id: 'praia', nome: 'Praia' },
  { id: 'figurinha', nome: 'Figurinha' },
  { id: 'arena', nome: 'Arena' },
]

/** A foto na moldura, e os rostos que o enquadre automático precisa mostrar: os de quem ganhou prêmio. */
interface Base {
  foto: FotoPronta
  rostos: LugarDaCoroa[]
}

const NOME_DO_PREMIO: Record<Premio, string> = { coroa: 'Coroa', prata: 'Prata', bronze: 'Bronze', lanterna: 'Lanterna' }
const IMAGEM_DO_PREMIO = Object.fromEntries(PREMIOS.map((p) => [p, svgParaUrl(DESENHO_DO_PREMIO[p])])) as Record<Premio, string>
const SOM_DO_PREMIO: Record<Premio, () => void> = { coroa: som.coroa, prata: som.medalha, bronze: som.medalha, lanterna: som.lanterna }

/** Tempo máximo (ms) procurando rostos. Passou disso, as coroas entram para pôr com o dedo. */
const PRAZO = 8000
/** Quanto dura o deslize da foto até os campeões, em ms. */
const TEMPO_DO_DESLIZE = 420
/** Quanto dura o voo de um prêmio que trocou de pessoa, em ms. */
const TEMPO_DO_VOO = 280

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
  const [premios, setPremios] = useState<PremioNaFoto[]>([])
  /** Todo mundo que o detector achou na foto. A ordem não muda: os prêmios guardam a posição do dono nesta lista */
  const [gente, setGente] = useState<Cabeca[]>([])
  /** Pódio completo (a turma toda) ou só as coroas dos campeões */
  const [podio, setPodio] = useState(false)
  /** Escolhendo qual prêmio vai entrar */
  const [somando, setSomando] = useState(false)
  /** Rosto em que o prêmio que está sendo arrastado vai grudar */
  const [alvo, setAlvo] = useState<number | null>(null)
  /** Enquadres que a pessoa mudou com o dedo; os outros são automáticos */
  const [enquadres, setEnquadres] = useState<Record<string, Enquadre>>({})
  const [escolhida, setEscolhida] = useState<number | null>(null)
  const [ocupado, setOcupado] = useState<'abrindo' | 'procurando' | null>(null)
  const [preparando, setPreparando] = useState<'salvar' | 'compartilhar' | null>(null)
  const [textos, setTextos] = useState(false)
  /** Título escrito pela pessoa (vazio = está usando um dos prontos) */
  const [tituloProprio, setTituloProprio] = useState('')
  const [aviso, setAviso] = useState<{ texto: string; n: number } | null>(null)
  const [paraSegurar, setParaSegurar] = useState<string | null>(null)
  const [pronto, setPronto] = useState(false)
  /** Largura do desenho na tela, em pixels de verdade */
  const [largura, setLargura] = useState(540)

  const tela = useRef<HTMLCanvasElement>(null)
  const camera = useRef<HTMLInputElement>(null)
  const galeria = useRef<HTMLInputElement>(null)
  const quedas = useRef(new Map<number, number>())
  /** Prêmios indo de uma pessoa para outra: de onde saíram e quando */
  const voos = useRef(new Map<number, { de: LugarDaCoroa; inicio: number }>())

  useTelaAcesa()
  useVoltar(aoVoltar)
  useCorDaBarra('#03111f')
  const avisar = (texto: string) => setAviso({ texto, n: Date.now() })
  const escrever = (parte: Partial<Legenda>) => setLegenda((l) => ({ ...l, ...parte }))
  /** Na foto avulsa, quem diz quantos ganharam é o número de coroas. */
  const quantos = legenda.campeoes ?? (premios.filter((p) => p.tipo === 'coroa').length || 2)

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
        premios: real ? premios : base.rostos.map((r, i) => ({ ...r, id: -1 - i, tipo: 'coroa' as const, dono: null })),
        comTrofeu: !!real,
        ...textosDaLegenda(legenda, quantos),
      }
    },
    [formato, real, desenhos, enquadres, premios, legenda, quantos],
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
      if (voos.current.size) {
        a = { ...a, premios: a.premios.map((p) => {
          const voo = voos.current.get(p.id)
          const t = voo ? (agora - voo.inicio) / TEMPO_DO_VOO : 1
          if (t >= 1) voos.current.delete(p.id)
          return voo && t < 1 ? { ...p, ...noCaminho(voo.de, p, 1 - (1 - t) ** 3) } : p
        }) }
      }
      desenharArte(c, a, c.canvas.width / L, guardados.current, { inicio: quedas.current, agora })
      if (quedas.current.size || deslize.current || voos.current.size) quadro.current = requestAnimationFrame(passo)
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
  /** A procura caprichada, que roda por trás depois que as coroas já caíram */
  const completando = useRef<Promise<Cabeca[]> | null>(null)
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
    setPremios([])
    setGente([])
    setPodio(false)
    setSomando(false)
    setEscolhida(null)
    completando.current = null
    setReal({ foto, rostos: [] })
    setOcupado('procurando')
    void coroar(foto, minha)
  }

  /** Procura os campeões com a foto já na tela; a pessoa pode ir mexendo enquanto isso. */
  async function coroar(foto: FotoPronta, minha: number) {
    const procurados = legenda.campeoes ?? 2
    let achados: Cabeca[] = []
    await telaPintada()
    try {
      achados = await Promise.race([acharGente(foto.tamanhos[0], procurados), esperar(PRAZO).then(() => [])])
    } catch {
      /* sem internet na primeira vez, celular muito antigo...: as coroas vão para o meio, logo abaixo */
    }
    if (minha !== vez.current) return
    const turma = ehFotoDaTurma(achados, legenda.premiacao)
    setOcupado(null)
    setGente(achados)
    setPodio(turma)
    if (achados.length) premiar(foto, achados, turma)
    else largarPremios(coroasNoMeio(procurados).map((l) => ({ ...l, tipo: 'coroa', dono: null })))

    if (!achados.length) avisar('Não achei os rostos. Arraste cada coroa até a cabeça.')
    else if (turma) avisar('Pódio montado! Errou a ordem? Toque em Inverter ou arraste.')
    else if (achados.length < procurados) avisar(legenda.campeoes ? 'Faltou alguém? Toque em "+ Prêmio".' : 'Ganhou mais gente? Toque em "+ Prêmio".')
    else if (!legenda.nomes) avisar('Toque no letreiro e escreva o título e os nomes.')
    else avisar('Coroados! Dá para arrastar e ajustar.')

    // Com as coroas já na tela, procura com calma quem mais está na foto: serve para o pódio e para grudar o prêmio arrastado.
    if (!achados.length || achados.length >= legenda.pessoas) return
    completando.current = esperar(TEMPO_DA_QUEDA)
      .then(() => acharGente(foto.tamanhos[0], legenda.pessoas, true))
      .then((mais) => juntarGente(achados, mais, foto.width / foto.height))
      .catch(() => achados)
    const todos = await completando.current
    if (minha !== vez.current) return
    completando.current = null
    setGente(todos)
    if (!turma && ehFotoDaTurma(todos, legenda.premiacao)) avisar(`Achei ${principais(todos).length} pessoas! Toque em "Pódio" para pôr as medalhas.`)
  }

  /** Distribui os prêmios por ordem na foto e ajeita o enquadre para todos aparecerem. */
  function premiar(foto: FotoPronta, gente: Cabeca[], todos: boolean) {
    const novos = distribuir(gente, legenda.premiacao, todos).map(({ dono, tipo }) => ({ tipo, dono, ...lugarDoPremio(tipo, gente[dono], foto.width / foto.height) }))
    enquadrar(foto, novos.map((p) => gente[p.dono]))
    largarPremios(novos)
  }

  /** Desliza a foto até mostrar estes rostos. */
  function enquadrar(foto: FotoPronta, rostos: LugarDaCoroa[]) {
    if (arteAtual.current) deslize.current = { de: arteAtual.current.enquadre, inicio: performance.now() }
    setReal({ foto, rostos })
  }

  /** Solta prêmios do céu, um depois do outro. */
  function largarPremios(novos: Omit<PremioNaFoto, 'id'>[], juntar = false) {
    const prontos = novos.map((p) => ({ ...p, id: proximoId++ }))
    prontos.forEach((p, i) => {
      const espera = 60 + i * 170
      quedas.current.set(p.id, performance.now() + espera)
      setTimeout(() => {
        SOM_DO_PREMIO[p.tipo]()
        vibrar(30)
      }, espera + TEMPO_DA_QUEDA * 0.55)
    })
    setPremios((antigos) => (juntar ? [...antigos, ...prontos] : prontos))
    return prontos
  }

  const proporcao = real ? real.foto.width / real.foto.height : 1

  function maisUm(tipo: Premio) {
    const a = arteAtual.current
    setSomando(false)
    if (!a || !real) return
    const q = quadroDaFoto(a.moldura, a.formato)
    // Tem alguém na foto sem prêmio? Já vai para essa pessoa, e a foto se ajeita para caber todo mundo.
    const livre = gente.findIndex((_, i) => !premios.some((p) => p.dono === i))
    if (livre >= 0) {
      const { x, y } = daFotoParaTela(a, gente[livre].u, gente[livre].v)
      if (Math.abs(x - q.cx) > q.l / 2 || Math.abs(y - q.cy) > q.a / 2) setEnquadres({})
      enquadrar(real.foto, [...real.rostos, gente[livre]])
      largarPremios([{ tipo, dono: livre, ...lugarDoPremio(tipo, gente[livre], proporcao) }], true)
      return
    }
    const { u, v } = daTelaParaFoto(a, q.cx, q.cy - q.a * 0.12)
    const regua = premios.length ? premios.reduce((s, p) => s + reguaDoPremio(p), 0) / premios.length : 0.24
    const [novo] = largarPremios([trocarTipo({ id: 0, tipo: 'coroa', dono: null, u, v, tamanho: regua, giro: 0 }, tipo, gente, proporcao)], true)
    setEscolhida(novo.id)
  }

  /** Liga e desliga o pódio completo: coroa, prata, bronze e lanterna, da esquerda para a direita. */
  async function trocarPodio() {
    if (!real) return
    const { foto } = real
    let todos = gente
    if (!podio && completando.current) {
      setOcupado('procurando')
      const minha = vez.current
      todos = await completando.current
      if (minha !== vez.current) return
      setOcupado(null)
      setGente(todos)
    }
    if (!podio && todos.length < 2) return avisar('Só achei uma pessoa. Use "+ Prêmio" e arraste até as outras.')
    setPodio(!podio)
    setEnquadres({})
    if (todos.length) premiar(foto, todos, !podio)
    avisar(podio ? 'Só as coroas dos campeões.' : 'Pódio montado! Errou a ordem? Toque em Inverter ou arraste.')
  }

  function inverter() {
    if (!real) return
    const virados = inverterPremios(premios, gente, proporcao)
    if (!virados) return avisar('Assim todos têm o mesmo prêmio. Para mudar, toque num deles.')
    setEnquadres({})
    enquadrar(real.foto, virados.flatMap((p) => (p.dono === null ? [] : [gente[p.dono]])))
    largarPremios(virados)
  }

  function mudarTipo(id: number, tipo: Premio) {
    setPremios((todos) => todos.map((p) => (p.id === id ? trocarTipo(p, tipo, gente, proporcao) : p)))
    SOM_DO_PREMIO[tipo]()
  }

  function tirarPremio(id: number) {
    setPremios((todos) => todos.filter((p) => p.id !== id))
    setEscolhida(null)
    som.voltou()
  }

  // -------------------------------------------------------------------------
  // Dedos: um arrasta, dois aumentam e giram. Vale para o prêmio escolhido ou para a foto.
  // -------------------------------------------------------------------------
  const dedos = useRef(new Map<number, { x: number; y: number }>())
  const gesto = useRef<{ alvo: number | null; arte: Arte; inicio: { x: number; y: number }[]; andou: boolean } | null>(null)
  /** O último toque foi um arrasto, ou pegou um prêmio? Então ele não conta como toque no letreiro. */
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
  const mudarPremio = (id: number, novo: Partial<PremioNaFoto>) => setPremios((todos) => todos.map((p) => (p.id === id ? { ...p, ...novo } : p)))

  /** Qual prêmio está debaixo do dedo? O mais perto ganha, com folga para dedo grande. */
  function premioEm(a: Arte, p: { x: number; y: number }) {
    let melhor: { id: number; longe: number } | null = null
    for (const k of a.premios) {
      const caixa = caixaDoPremio(a, k)
      const longe = Math.hypot(p.x - caixa.x, p.y - caixa.y)
      if (longe < Math.max(70, Math.max(caixa.l, caixa.a) * 0.58) && (!melhor || longe < melhor.longe)) melhor = { id: k.id, longe }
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
      const alvo = premioEm(arteAtual.current, paraArte(e))
      if (alvo !== null) {
        mexeu.current = true
        setEscolhida(alvo)
      }
      recomecarGesto(alvo, false)
    } else {
      // Segundo dedo: continua no prêmio que já estava escolhido, ou mexe na foto.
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
      const k = g.arte.premios.find((x) => x.id === g.alvo)
      if (!k) return
      const c = daFotoParaTela(g.arte, k.u, k.v)
      const { u, v } = daTelaParaFoto(g.arte, c.x + meio1.x - meio0.x, c.y + meio1.y - meio0.y)
      const novo = { u, v, tamanho: Math.min(1.5, Math.max(0.02, k.tamanho * aumento)), giro: k.giro + giro }
      mudarPremio(k.id, novo)
      const perto = b0 ? null : rostoPerto({ ...k, ...novo }, gente, proporcao)
      setAlvo(perto === k.dono ? null : perto)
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
    if (dedos.current.size) return recomecarGesto(g.alvo, true) // sobrou um dedo: continua arrastando dali
    gesto.current = null
    setAlvo(null)
    if (g.alvo === null) {
      if (!g.andou) setEscolhida(null) // toque fora: solta o prêmio
      return
    }
    // Soltou em cima de outra pessoa? O prêmio se ajeita nela, e o que ela tinha vai para quem ficou sem.
    if (!g.andou || g.inicio.length > 1) return
    const depois = soltarPremio(premios, g.alvo, gente, proporcao)
    if (depois === premios) return
    const agora = performance.now()
    depois.forEach((p, i) => {
      if (p !== premios[i] && p.dono !== null) voos.current.set(p.id, { de: premios[i], inicio: agora })
    })
    setPremios(depois)
    const solto = depois.find((p) => p.id === g.alvo)!
    if (solto.dono === null) return
    SOM_DO_PREMIO[solto.tipo]()
    vibrar(25)
  }

  /** Tocou no título ou nos nomes? Abre direto o lugar de escrever. */
  function aoTocar(e: MouseEvent<HTMLDivElement>) {
    if (mexeu.current || (e.target as HTMLElement).closest('button')) return
    if (noLetreiro(moldura, formato, paraArte(e).y)) setTextos(true)
  }

  /** Alça do prêmio: puxa para aumentar e girar com um dedo só. */
  function puxarAlca(e: PointerEvent<HTMLButtonElement>, k: PremioNaFoto) {
    e.stopPropagation()
    const a = arteAtual.current!
    const c = daFotoParaTela(a, k.u, k.v)
    const p0 = paraArte(e)
    const alca = e.currentTarget
    alca.setPointerCapture(e.pointerId)
    const mover = (ev: globalThis.PointerEvent) => {
      const p = paraArte(ev)
      mudarPremio(k.id, {
        tamanho: Math.min(1.5, Math.max(0.02, (k.tamanho * Math.hypot(p.x - c.x, p.y - c.y)) / Math.max(1, Math.hypot(p0.x - c.x, p0.y - c.y)))),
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

  /** No computador, a rodinha do mouse aumenta o prêmio escolhido ou a foto. */
  function aoRodar(e: WheelEvent) {
    const a = arteAtual.current
    if (!real || !a) return
    const fator = Math.exp(-e.deltaY * 0.0012)
    const k = premios.find((x) => x.id === escolhida)
    if (k) mudarPremio(k.id, { tamanho: Math.min(1.5, Math.max(0.02, k.tamanho * fator)) })
    else mudarEnquadre(a, { ...a.enquadre, zoom: a.enquadre.zoom * fator })
  }

  // -------------------------------------------------------------------------
  // Salvar e compartilhar
  // -------------------------------------------------------------------------
  const { dia, mes, ano } = partesDaData(legenda.quando)
  const arquivo = `rei-da-arena-${ano}-${mes}-${dia}-${formato}.jpg`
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
      const desfecho = como === 'salvar' ? await salvarImagem(blob, arquivo) : await compartilharArquivo(blob, arquivo)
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

  const premioEscolhido = real ? premios.find((p) => p.id === escolhida) : undefined
  const podeMandar = podeCompartilhar('image/jpeg')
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
          {arte && alvo !== null && <Alvo arte={arte} rosto={gente[alvo]} />}
          {arte && premioEscolhido && <Alcas arte={arte} premio={premioEscolhido} aoPuxar={puxarAlca} aoTirar={tirarPremio} />}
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

        {real && (premioEscolhido || somando) ? (
          <div className="foto-ferramentas premios" role="group" aria-label={premioEscolhido ? 'Mudar o prêmio escolhido' : 'Qual prêmio pôr na foto'}>
            {PREMIOS.map((tipo) => (
              <button key={tipo} type="button" aria-pressed={premioEscolhido?.tipo === tipo} onClick={() => (premioEscolhido ? mudarTipo(premioEscolhido.id, tipo) : maisUm(tipo))}>
                <img src={IMAGEM_DO_PREMIO[tipo]} alt="" /> {NOME_DO_PREMIO[tipo]}
              </button>
            ))}
            {premioEscolhido ? (
              <button type="button" onClick={() => tirarPremio(premioEscolhido.id)}><Icone nome="lixo" tamanho={22} /> Tirar</button>
            ) : (
              <button type="button" onClick={() => setSomando(false)}><Icone nome="fechar" tamanho={22} /> Fechar</button>
            )}
          </div>
        ) : real ? (
          <div className="foto-ferramentas">
            <button type="button" aria-label="Trocar foto" onClick={() => galeria.current!.click()}><Icone nome="imagem" tamanho={22} /> Trocar</button>
            <button type="button" aria-label="Mais um prêmio" disabled={!!ocupado} onClick={() => setSomando(true)}><Icone nome="coroa" tamanho={22} /> + Prêmio</button>
            <button type="button" aria-label="Pódio completo, com medalhas e lanterna" aria-pressed={podio} disabled={!!ocupado} onClick={trocarPodio}><Icone nome="trofeu" tamanho={22} /> Pódio</button>
            <button type="button" aria-label="Inverter a ordem dos prêmios" disabled={!!ocupado || !premios.length} onClick={inverter}><Icone nome="trocar" tamanho={22} /> Inverter</button>
            <button type="button" aria-label="Título e nomes" onClick={() => setTextos(true)}><Icone nome="lapis" tamanho={22} /> Título</button>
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
          <h3 className="painel-titulo primeiro">Título</h3>
          <div className="fichas">
            {titulosPara(quantos).map((t) => (
              <button key={t} type="button" className={`sugestao ${t === titulo ? 'escolhido' : ''}`} aria-pressed={t === titulo} onClick={() => { setTituloProprio(''); escrever({ titulo: t }) }}>{t}</button>
            ))}
          </div>
          <label className="foto-campo">
            Ou escreva o seu
            <input value={tituloProprio} maxLength={32} placeholder="Ex.: Os Donos da Quinta" autoComplete="off" autoCapitalize="words" enterKeyHint="done"
              onChange={(e) => { setTituloProprio(e.target.value); escrever({ titulo: e.target.value.trim() || null }) }} />
          </label>
          <label className="foto-campo">
            Nomes (pode pôr o @ do Instagram)
            <input value={legenda.nomes} maxLength={90} placeholder="Quem ganhou?" onChange={(e) => escrever({ nomes: e.target.value })} autoComplete="off" autoCapitalize="words" enterKeyHint="done" />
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

/** Um ponto do caminho entre o lugar antigo e o novo de um prêmio (t de 0 a 1). */
function noCaminho(de: LugarDaCoroa, ate: LugarDaCoroa, t: number): LugarDaCoroa {
  const meio = (a: number, b: number) => a + (b - a) * t
  return { u: meio(de.u, ate.u), v: meio(de.v, ate.v), tamanho: meio(de.tamanho, ate.tamanho), giro: meio(de.giro, ate.giro) }
}

/** Contorno do prêmio escolhido, com o botão de tirar e a alça de aumentar e girar. */
function Alcas({ arte, premio, aoPuxar, aoTirar }: { arte: Arte; premio: PremioNaFoto; aoPuxar: (e: PointerEvent<HTMLButtonElement>, k: PremioNaFoto) => void; aoTirar: (id: number) => void }) {
  const c = caixaDoPremio(arte, premio)
  return (
    <div className="alcas" style={{ left: `${(c.x / L) * 100}%`, top: `${(c.y / ALTURA[arte.formato]) * 100}%`, width: `${(c.l / L) * 100}%`, aspectRatio: `${c.l} / ${c.a}`, transform: `translate(-50%, -50%) rotate(${c.giro}rad)` }}>
      <button type="button" className="alca-tirar" aria-label={`Tirar: ${NOME_DO_PREMIO[premio.tipo]}`} onClick={() => aoTirar(premio.id)}><Icone nome="fechar" tamanho={18} /></button>
      <button type="button" className="alca-girar" aria-label={`Arraste para aumentar e girar: ${NOME_DO_PREMIO[premio.tipo]}`} onPointerDown={(e) => aoPuxar(e, premio)}><Icone nome="trocar" tamanho={18} /></button>
    </div>
  )
}

/** Círculo no rosto em que o prêmio arrastado vai grudar se for solto agora. */
function Alvo({ arte, rosto }: { arte: Arte; rosto: Cabeca }) {
  const alto = daFotoParaTela(arte, rosto.u, rosto.v)
  const queixo = daFotoParaTela(arte, rosto.queixo.u, rosto.queixo.v)
  const lado = rosto.tamanho * alto.larguraDaFoto * 1.12
  return <div className="alvo" style={{ left: `${((alto.x + queixo.x) / 2 / L) * 100}%`, top: `${((alto.y + queixo.y) / 2 / ALTURA[arte.formato]) * 100}%`, width: `${(lado / L) * 100}%` }} />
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
