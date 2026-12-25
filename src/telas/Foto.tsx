// Editor da foto dos campeões: põe a foto, as coroas caem na cabeça de cada um,
// e dá para arrastar, aumentar, girar, trocar a moldura e o texto. Depois é salvar ou postar.
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type PointerEvent, type WheelEvent } from 'react'
import { Icone } from '../componentes/Icone.tsx'
import { Painel } from '../componentes/Painel.tsx'
import { nomeDe } from '../componentes/TextoDaDupla.ts'
import { cenaDosCampeoes } from '../desenhos/podio.ts'
import { useCorDaBarra, useTelaAcesa, useVoltar, vibrar } from '../efeitos/celular.ts'
import { compartilharImagem, ehApple, podeCompartilharImagem, salvarImagem } from '../efeitos/compartilhar.ts'
import * as som from '../efeitos/som.ts'
import { ALTURA, CHAO, ENQUADRE_PADRAO, L, TEMPO_DA_QUEDA, daFotoParaTela, daTelaParaFoto, desenharArte, encaixe, enquadrarRostos, gerarImagem, prenderEnquadre, prepararArte, quadroDaFoto, type Arte, type Enquadre, type Formato, type Moldura } from '../foto/arte.ts'
import { abrirDesenho, abrirFoto } from '../foto/carregar.ts'
import { acharCoroas, aquecerDetector, coroasNoMeio, type CoroaNaFoto, type LugarDaCoroa } from '../foto/rostos.ts'
import { campeoes, empatadosNoTopo } from '../regras/ranking.ts'
import type { Sessao } from '../regras/tipos.ts'
import '../estilo/foto.css'

const MOLDURAS: { id: Moldura; nome: string }[] = [
  { id: 'praia', nome: 'Praia' },
  { id: 'figurinha', nome: 'Figurinha' },
  { id: 'arena', nome: 'Arena' },
]

/** Títulos prontos, conforme quantas pessoas ganharam. */
const titulosPara = (n: number) =>
  n === 1
    ? ['Rei da Areia', 'Rainha da Areia', 'Campeão da Areia', 'Campeã da Areia']
    : ['Reis da Areia', 'Rainhas da Areia', ...(n === 2 ? ['Rei e Rainha da Areia'] : []), 'Campeões da Areia', 'Campeãs da Areia']

/** "Ana, Bia e Edu", sem deixar um nome composto quebrar no meio da linha. */
function nomesColados(nomes: string[]) {
  const colados = nomes.map((n) => n.replaceAll(' ', '\u00a0'))
  return colados.length < 2 ? (colados[0] ?? '') : `${colados.slice(0, -1).join(', ')} e\u00a0${colados.at(-1)}`
}

/** Foto de verdade, já com o que o detector achou. */
interface FotoReal {
  tela: HTMLCanvasElement
  rostos: LugarDaCoroa[]
}

let proximoId = 1

export function Foto({ sessao, aoVoltar }: { sessao: Sessao; aoVoltar: () => void }) {
  const donos = useMemo(() => campeoes(sessao), [sessao])
  const vitorias = empatadosNoTopo(sessao)[0]?.vitorias ?? 0

  const [formato, setFormato] = useState<Formato>('story')
  const [moldura, setMoldura] = useState<Moldura>('praia')
  const [real, setReal] = useState<FotoReal | null>(null)
  const [desenhos, setDesenhos] = useState<Record<string, FotoReal>>({})
  const [coroas, setCoroas] = useState<CoroaNaFoto[]>([])
  /** Enquadres que a pessoa mudou com o dedo; os outros são automáticos */
  const [enquadres, setEnquadres] = useState<Record<string, Enquadre>>({})
  const [escolhida, setEscolhida] = useState<number | null>(null)
  const [titulo, setTitulo] = useState(() => titulosPara(donos.length)[0])
  const [nomes, setNomes] = useState(() => nomesColados(donos.map((id) => nomeDe(sessao, id))))
  const [evento, setEvento] = useState(() => `${sessao.config.turma || 'Futevôlei'}, ${new Date(sessao.criadaEm).toLocaleDateString('pt-BR')}`)
  const [procurando, setProcurando] = useState(false)
  const [textos, setTextos] = useState(false)
  const [aviso, setAviso] = useState<{ texto: string; n: number } | null>(null)
  const [paraSegurar, setParaSegurar] = useState<string | null>(null)
  const [pronto, setPronto] = useState(false)

  const palco = useRef<HTMLDivElement>(null)
  const tela = useRef<HTMLCanvasElement>(null)
  const camera = useRef<HTMLInputElement>(null)
  const galeria = useRef<HTMLInputElement>(null)
  const quedas = useRef(new Map<number, number>())

  useTelaAcesa()
  useVoltar(aoVoltar)
  useCorDaBarra('#03111f')
  const avisar = (texto: string) => setAviso({ texto, n: Date.now() })

  // Deixa tudo pronto: letras, desenho dos campeões e, com calma, o detector de rostos.
  useEffect(() => {
    let vivo = true
    void prepararArte().then(() => vivo && setPronto(true))
    const t = setTimeout(() => void aquecerDetector(), 900)
    return () => {
      vivo = false
      clearTimeout(t)
    }
  }, [])
  useEffect(() => {
    if (real) return
    let vivo = true
    for (const { id } of MOLDURAS) {
      const q = quadroDaFoto(id, formato)
      const cena = cenaDosCampeoes(donos.length, q.l, q.a, CHAO[id])
      void abrirDesenho(cena.svg, q.l, q.a).then((t) => vivo && setDesenhos((d) => ({ ...d, [`${id}-${formato}`]: { tela: t, rostos: cena.cabecas } })))
    }
    return () => {
      vivo = false
    }
  }, [real, formato, donos.length])

  /** Junta tudo o que a arte precisa para uma moldura. */
  const montar = useCallback(
    (m: Moldura): Arte | null => {
      const chave = `${m}-${formato}`
      const base = real ?? desenhos[chave]
      if (!base) return null
      const q = quadroDaFoto(m, formato)
      const seguidas = Math.max(0, ...sessao.resultados.filter((r) => r.vencedores.some((id) => donos.includes(id))).map((r) => r.seguidas))
      return {
        formato,
        moldura: m,
        foto: base.tela,
        enquadre: !real ? ENQUADRE_PADRAO : (enquadres[chave] ?? enquadrarRostos(base.tela, q, base.rostos)),
        coroas: real ? coroas : base.rostos.map((r, i) => ({ ...r, id: -1 - i })),
        titulo,
        nomes,
        comTrofeu: !!real,
        numeros: [
          { rotulo: vitorias === 1 ? 'vitória' : 'vitórias', valor: String(vitorias) },
          { rotulo: seguidas === 1 ? 'seguida' : 'seguidas', valor: String(seguidas) },
          { rotulo: sessao.resultados.length === 1 ? 'jogo na noite' : 'jogos na noite', valor: String(sessao.resultados.length) },
        ],
        feito: `${vitorias} ${vitorias === 1 ? 'vitória' : 'vitórias'}`,
        evento,
        ano: String(new Date(sessao.criadaEm).getFullYear()),
      }
    },
    [formato, real, desenhos, enquadres, coroas, titulo, nomes, evento, sessao, donos, vitorias],
  )
  const arte = useMemo(() => montar(moldura), [montar, moldura])

  // -------------------------------------------------------------------------
  // Desenhar na tela, miniaturas e deixar o arquivo final pronto
  // -------------------------------------------------------------------------
  const arteAtual = useRef<Arte | null>(null)
  arteAtual.current = arte
  const quadro = useRef(0)
  const desenhar = useCallback(() => {
    cancelAnimationFrame(quadro.current)
    quadro.current = requestAnimationFrame(function passo() {
      const c = tela.current?.getContext('2d')
      if (!c || !arteAtual.current) return
      const agora = performance.now()
      for (const [id, inicio] of quedas.current) if (agora - inicio > TEMPO_DA_QUEDA) quedas.current.delete(id)
      desenharArte(c, arteAtual.current, 1, quedas.current, agora)
      if (quedas.current.size) quadro.current = requestAnimationFrame(passo)
    })
  }, [])
  useEffect(() => {
    if (pronto) desenhar()
  }, [arte, pronto, desenhar])
  useEffect(() => () => cancelAnimationFrame(quadro.current), [])

  const imagem = useRef<{ arte: Arte; blob: Blob } | null>(null)
  useEffect(() => {
    if (!arte || !pronto) return
    let vivo = true
    // O arquivo já fica gerado: o menu de compartilhar do iPhone só abre se for na hora do toque.
    const t = setTimeout(() => void gerarImagem(arte).then((blob) => vivo && (imagem.current = { arte, blob })).catch(() => {}), 450)
    return () => {
      vivo = false
      clearTimeout(t)
    }
  }, [arte, pronto])

  // -------------------------------------------------------------------------
  // Pôr a foto
  // -------------------------------------------------------------------------
  async function receberFoto(e: ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0]
    e.target.value = '' // para poder escolher a mesma foto de novo
    if (!arquivo) return
    let aberta: HTMLCanvasElement
    try {
      aberta = await abrirFoto(arquivo)
    } catch {
      return avisar('Não consegui abrir esta foto. Tente outra.')
    }
    setEnquadres({})
    setCoroas([])
    setEscolhida(null)
    setReal({ tela: aberta, rostos: [] })
    setProcurando(true)
    const inicio = performance.now()
    let achados: LugarDaCoroa[] = []
    try {
      // Celular lento ou sem internet: não deixa a pessoa esperando para sempre.
      achados = await Promise.race([acharCoroas(aberta, donos.length), new Promise<never>((_, ruim) => setTimeout(() => ruim(new Error('demorou')), 15000))])
    } catch {
      /* cai no plano B logo abaixo */
    }
    await new Promise((r) => setTimeout(r, Math.max(0, 900 - (performance.now() - inicio)))) // a varredura aparece pelo menos um instante
    setProcurando(false)
    setReal({ tela: aberta, rostos: achados })
    const lugares = achados.length ? achados : coroasNoMeio(donos.length)
    largarCoroas(lugares)
    if (!achados.length) avisar('Não achei os rostos. Arraste cada coroa até a cabeça.')
    else if (achados.length < donos.length) avisar('Faltou alguém? Toque em "Mais coroa".')
    else avisar('Coroados! Dá para arrastar e ajustar.')
  }

  /** Solta coroas do céu, uma depois da outra. */
  function largarCoroas(lugares: LugarDaCoroa[], juntar = false) {
    const novas = lugares.map((l) => ({ ...l, id: proximoId++ }))
    novas.forEach((k, i) => {
      const espera = 120 + i * 230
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

  const paraArte = (e: { clientX: number; clientY: number }) => {
    const caixa = tela.current!.getBoundingClientRect()
    const k = L / caixa.width
    return { x: (e.clientX - caixa.x) * k, y: (e.clientY - caixa.y) * k }
  }
  const mudarEnquadre = (a: Arte, e: Enquadre) => setEnquadres((t) => ({ ...t, [`${a.moldura}-${a.formato}`]: prenderEnquadre(a.foto, quadroDaFoto(a.moldura, a.formato), e) }))
  const mudarCoroa = (id: number, novo: Partial<CoroaNaFoto>) => setCoroas((c) => c.map((k) => (k.id === id ? { ...k, ...novo } : k)))

  /** Qual coroa está debaixo do dedo? A mais perto ganha, com folga para dedo grande. */
  function coroaEm(a: Arte, p: { x: number; y: number }) {
    let melhor: { id: number; longe: number } | null = null
    for (const k of a.coroas) {
      const c = daFotoParaTela(a, k.u, k.v)
      const largura = k.tamanho * c.larguraDaFoto
      const giro = k.giro + c.giro
      const longe = Math.hypot(p.x - (c.x + Math.sin(giro) * largura * 0.25), p.y - (c.y - Math.cos(giro) * largura * 0.25))
      if (longe < Math.max(70, largura * 0.6) && (!melhor || longe < melhor.longe)) melhor = { id: k.id, longe }
    }
    return melhor?.id ?? null
  }

  function recomecarGesto(alvo: number | null, andou: boolean) {
    gesto.current = { alvo, arte: arteAtual.current!, inicio: [...dedos.current.values()].map((d) => ({ ...d })), andou }
  }

  function aoEncostar(e: PointerEvent<HTMLDivElement>) {
    if (!real || procurando || !arteAtual.current || (e.target as HTMLElement).closest('button')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    if (dedos.current.size >= 2) return
    dedos.current.set(e.pointerId, paraArte(e))
    if (dedos.current.size === 1) {
      const alvo = coroaEm(arteAtual.current, paraArte(e))
      if (alvo !== null) setEscolhida(alvo)
      recomecarGesto(alvo, false)
    } else {
      // Segundo dedo: continua na coroa que já estava escolhida, ou mexe na foto.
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
  const arquivo = `rei-da-areia-${new Date(sessao.criadaEm).toLocaleDateString('sv-SE')}-${formato}.jpg`
  const pegarImagem = async () => (imagem.current && imagem.current.arte === arte ? imagem.current.blob : await gerarImagem(arte!))

  async function entregar(como: 'salvar' | 'compartilhar') {
    if (!arte) return
    setEscolhida(null)
    const blob = await pegarImagem()
    const desfecho = como === 'salvar' ? await salvarImagem(blob, arquivo) : await compartilharImagem(blob, arquivo)
    if (desfecho === 'salvo') avisar('Foto salva!')
    if (desfecho === 'compartilhado' && como === 'compartilhar') avisar('Foto enviada!')
    // Último recurso, funciona em qualquer celular: segurar o dedo na imagem.
    if (desfecho === 'falhou') setParaSegurar(URL.createObjectURL(blob))
  }

  const coroaEscolhida = real ? coroas.find((k) => k.id === escolhida) : undefined
  const podeMandar = podeCompartilharImagem()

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
        <div ref={palco} className={`palco ${formato} ${real ? 'mexe' : ''}`} onPointerDown={aoEncostar} onPointerMove={aoArrastar} onPointerUp={aoSoltar} onPointerCancel={aoSoltar} onWheel={aoRodar}>
          <canvas ref={tela} width={L} height={ALTURA[formato]} role="img" aria-label={`Foto dos campeões: ${titulo}, ${nomes}`} />
          {procurando && (
            <div className="varredura" role="status">
              <i />
              <p>Procurando os campeões…</p>
            </div>
          )}
          {arte && coroaEscolhida && !procurando && <Alcas arte={arte} coroa={coroaEscolhida} aoPuxar={puxarAlca} aoTirar={tirarCoroa} />}
        </div>
      </div>

      <footer className="foto-pe">
        <div className="molduras" role="radiogroup" aria-label="Moldura">
          {MOLDURAS.map((m) => (
            <button key={m.id} type="button" role="radio" aria-checked={moldura === m.id} onClick={() => { setMoldura(m.id); som.toque() }}>
              <Miniatura arte={pronto ? montar(m.id) : null} formato={formato} />
              {m.nome}
            </button>
          ))}
        </div>

        {real ? (
          <div className="foto-ferramentas">
            <button type="button" onClick={() => galeria.current!.click()}><Icone nome="imagem" tamanho={21} /> Trocar foto</button>
            <button type="button" onClick={maisUmaCoroa}><Icone nome="coroa" tamanho={21} /> Mais coroa</button>
          </div>
        ) : (
          <div className="foto-escolher">
            <button type="button" className="botao sol" onClick={() => camera.current!.click()}><Icone nome="camera" /> Tirar foto</button>
            <button type="button" className="botao sol" onClick={() => galeria.current!.click()}><Icone nome="imagem" /> Galeria</button>
          </div>
        )}

        <div className="foto-acoes">
          <button type="button" className={`botao ${podeMandar ? 'claro' : 'coral'}`} disabled={!arte || procurando} onClick={() => entregar('salvar')}>
            <Icone nome="baixar" /> Salvar
          </button>
          {podeMandar && (
            <button type="button" className="botao coral" disabled={!arte || procurando} onClick={() => entregar('compartilhar')}>
              <Icone nome="enviar" /> Postar
            </button>
          )}
        </div>
        <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={receberFoto} />
        <input ref={galeria} type="file" accept="image/*" hidden onChange={receberFoto} />
      </footer>

      {textos && (
        <Painel titulo="Textos da foto" aoFechar={() => setTextos(false)} rodape={<button type="button" className="botao largo" onClick={() => setTextos(false)}>Pronto</button>}>
          <h3 className="painel-titulo">Título</h3>
          <div className="fichas">
            {titulosPara(donos.length).map((t) => (
              <button key={t} type="button" className={`sugestao ${t === titulo ? 'escolhido' : ''}`} aria-pressed={t === titulo} onClick={() => setTitulo(t)}>{t}</button>
            ))}
          </div>
          <label className="foto-campo">
            Ou escreva o seu
            <input value={titulo} maxLength={28} onChange={(e) => setTitulo(e.target.value)} autoComplete="off" />
          </label>
          <label className="foto-campo">
            Nomes (pode pôr o @ do Instagram)
            <input value={nomes} maxLength={90} onChange={(e) => setNomes(e.target.value)} autoComplete="off" />
          </label>
          <label className="foto-campo">
            Turma, lugar e data
            <input value={evento} maxLength={60} onChange={(e) => setEvento(e.target.value)} autoComplete="off" />
          </label>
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
function Miniatura({ arte, formato }: { arte: Arte | null; formato: Formato }) {
  const tela = useRef<HTMLCanvasElement>(null)
  const largura = 132
  useEffect(() => {
    if (!arte) return
    // Espera a pessoa parar de arrastar: a prévia não precisa acompanhar o dedo.
    const t = setTimeout(() => desenharArte(tela.current!.getContext('2d')!, arte, largura / L), 160)
    return () => clearTimeout(t)
  }, [arte])
  return <canvas ref={tela} width={largura} height={Math.round((largura * ALTURA[formato]) / L)} aria-hidden="true" />
}
