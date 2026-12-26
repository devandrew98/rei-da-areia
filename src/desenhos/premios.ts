// Os outros prêmios da foto, em SVG: medalha de prata, medalha de bronze e a lanterna dos últimos.
// A luz vem da esquerda, como na coroa e no troféu.
import { COR } from '../marca.ts'
import { coroaSvg } from './ouro.ts'

/** Medidas de cada desenho e o ponto que encosta na pessoa ("ancora": altura, de 0 em cima a 1 embaixo). */
export const MEDIDAS = {
  /** A base da coroa assenta na cabeça */
  coroa: { largura: 200, altura: 150, ancora: 0.827 },
  /** A fita sai do pescoço */
  prata: { largura: 200, altura: 270, ancora: 0 },
  bronze: { largura: 200, altura: 270, ancora: 0 },
  /** A lanterna fica em pé em cima da cabeça */
  lanterna: { largura: 160, altura: 236, ancora: 0.965 },
} as const

interface Metal {
  brilho: string
  claro: string
  meio: string
  escuro: string
  fundo: string
}
const PRATA: Metal = { brilho: '#ffffff', claro: '#e9eff6', meio: '#b9c5d3', escuro: '#7f8da0', fundo: '#4e5b6c' }
const BRONZE: Metal = { brilho: '#ffe6cc', claro: '#f0b27c', meio: '#cd7f3f', escuro: '#94501d', fundo: '#5f2f0c' }

const DOIS = 'M78 228V213L99 197C104 193 106 191 106 187 106 183 103 181 99 181 94 181 91 184 91 190H76C76 176 85 168 99 168 113 168 122 175 122 186 122 194 118 199 110 205L99 213H122V228Z'
const TRES = 'M77 184C78 173 86 168 99 168 113 168 121 174 121 184 121 190 118 194 112 196 119 198 123 203 123 210 123 222 114 229 99 229 84 229 76 223 76 211H91C91 215 94 217 99 217 104 217 107 215 107 210 107 206 104 203 98 203H92V192H98C103 192 106 190 106 186 106 182 104 180 99 180 95 180 92 181 92 184Z'

/** Medalha pendurada: a fita desce dos dois lados do pescoço e se junta no disco. */
function medalhaSvg(m: Metal, numero: string, fita: [string, string]) {
  const [cor, lado] = fita
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="810" viewBox="0 0 200 270">
<defs>
  <linearGradient id="a" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="${m.brilho}"/><stop offset=".35" stop-color="${m.claro}"/><stop offset=".7" stop-color="${m.meio}"/><stop offset="1" stop-color="${m.escuro}"/></linearGradient>
  <linearGradient id="b" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="${m.escuro}"/><stop offset=".5" stop-color="${m.meio}"/><stop offset="1" stop-color="${m.brilho}"/></linearGradient>
  <clipPath id="c"><circle cx="100" cy="198" r="50"/></clipPath>
</defs>
<!-- fita: a da direita passa por trás -->
<path d="M196 0 161 0 92 130 116 146Z" fill="${lado}"/><path d="M184 0H172L100 135 108 141Z" fill="#fff" opacity=".85"/>
<path d="M4 0 39 0 108 130 84 146Z" fill="${cor}"/><path d="M16 0H28L100 135 92 141Z" fill="#fff" opacity=".95"/>
<path d="M39 0 108 130 101 134 30 0Z" fill="#000" opacity=".12"/>
<!-- argola -->
<path d="M78 126h44l-6 20H84Z" fill="${m.escuro}"/><path d="M80 128h40l-2 7H82Z" fill="${m.claro}"/>
<!-- disco -->
<circle cx="100" cy="198" r="66" fill="${m.fundo}"/>
<circle cx="100" cy="198" r="63" fill="url(#a)"/>
<circle cx="100" cy="198" r="51.500" fill="url(#b)"/>
<circle cx="100" cy="198" r="48" fill="${m.meio}"/>
<g clip-path="url(#c)"><path d="M40 180 118 130 150 150 40 232Z" fill="${m.brilho}" opacity=".5"/><path d="M52 236 150 168 156 180 62 252Z" fill="${m.brilho}" opacity=".28"/></g>
<path d="${numero}" fill="${m.fundo}"/>
<path d="M44 176A61 61 0 0 1 82 138" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".9"/>
</svg>`
}

export const prataSvg = medalhaSvg(PRATA, DOIS, [COR.mar, COR.marEscuro])
export const bronzeSvg = medalhaSvg(BRONZE, TRES, [COR.coral, COR.coralEscuro])

/** Lanterna acesa, para quem ficou por último. */
export const lanternaSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="708" viewBox="0 0 160 236">
<defs>
  <radialGradient id="l" cx=".5" cy=".58" r=".62"><stop offset="0" stop-color="#fffbe0"/><stop offset=".35" stop-color="#ffe680"/><stop offset=".75" stop-color="#ffb62e"/><stop offset="1" stop-color="#e98300"/></radialGradient>
  <linearGradient id="v" x1="0" x2="1"><stop offset="0" stop-color="#ff8a72"/><stop offset=".3" stop-color="${COR.coral}"/><stop offset="1" stop-color="#9c1d0e"/></linearGradient>
  <radialGradient id="h" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffdf6b" stop-opacity=".85"/><stop offset=".55" stop-color="#ffc93a" stop-opacity=".3"/><stop offset="1" stop-color="#ffc93a" stop-opacity="0"/></radialGradient>
</defs>
<circle cx="80" cy="134" r="80" fill="url(#h)"/>
<!-- alça de arame -->
<path d="M36 82C28 22 132 22 124 82" fill="none" stroke="#3a4654" stroke-width="7" stroke-linecap="round"/><path d="M38 78C32 28 126 26 122 74" fill="none" stroke="#a9b6c4" stroke-width="2.500" stroke-linecap="round"/>
<!-- chaminé -->
<path d="M66 40h28l4 14H62Z" fill="url(#v)"/><path d="M52 54h56l14 26H38Z" fill="url(#v)"/><path d="M56 58h16L58 76H46Z" fill="#fff" opacity=".35"/>
<rect x="34" y="78" width="92" height="12" rx="5" fill="url(#v)"/>
<!-- vidro e chama -->
<path d="M46 90h68c13 24 13 62 0 88H46c-13-26-13-64 0-88Z" fill="url(#l)"/>
<path d="M80 100c5 18 21 25 21 45a21 23 0 0 1-42 0c0-12 7-17 10-26 4 4 5 7 5 11 7-8 9-18 6-30Z" fill="#ff7a1a"/><path d="M81 128c3 9 11 13 11 24a12 14 0 0 1-24 0c0-9 10-13 13-24Z" fill="#fff3b0"/>
<path d="M51 98c-6 22-6 50 0 72" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".75"/>
<!-- grade -->
<g fill="none" stroke="#3a4654" stroke-width="4"><path d="M43 90c-15 26-15 62 0 88M117 90c15 26 15 62 0 88"/></g>
<!-- base -->
<rect x="38" y="176" width="84" height="13" rx="5" fill="url(#v)"/><path d="M44 189h72l12 34a5 5 0 0 1-5 7H37a5 5 0 0 1-5-7Z" fill="url(#v)"/><path d="M52 194h16l-8 30H42Z" fill="#fff" opacity=".28"/>
<circle cx="112" cy="207" r="7" fill="#3a4654"/><circle cx="110" cy="205" r="2.400" fill="#fff" opacity=".8"/>
</svg>`

export const DESENHO_DO_PREMIO = { coroa: coroaSvg, prata: prataSvg, bronze: bronzeSvg, lanterna: lanternaSvg }
