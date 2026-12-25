// O cenário da praia em SVG. O horizonte fica em y = 0: céu para cima, mar e areia para baixo.
// Tudo é desenhado bem largo para caber tanto no celular quanto na tela do computador.
import { COR } from '../marca.ts'

const L = 2400 // metade da largura desenhada

/** Morros no fim da praia (lembram o Dois Irmãos e a Pedra da Gávea). */
const morros = `
<path d="M${-L} 2V-46C-900-60-700-30-560-52-470-68-420-40-330-46-260-52-250-92-216-94c26-2 34 22 60 34 22 10 40 4 62 26 24 24 40 30 70 36H${-L}Z" fill="#f0743f"/>
<path d="M60 2c26-14 40-40 58-74 14-28 26-56 44-58 18-2 28 26 40 44 10 14 20 4 32 12 30 20 40 52 78 60 60 12 120-20 220-12 120 10 300-20 500-14 400 10 ${L - 1032} 4 ${L - 1032} 4V2Z" fill="#d9532f"/>
<path d="M118-72c14-28 26-56 44-58 2 40-20 78-10 132H60c26-14 40-40 58-74Z" fill="#f0743f" opacity=".75"/>`

/** Reflexo do sol na água: risquinhos que vão se abrindo. */
const reflexo = Array.from({ length: 9 }, (_, i) => {
  const y = 7 + i * 7
  const largura = 46 + i * 9 + (i % 2) * 16
  return `<rect x="${-largura / 2 - 30 + (i % 3) * 8}" y="${y}" width="${largura}" height="${2 + i * 0.25}" rx="1.500" fill="${COR.solClaro}" opacity="${0.95 - i * 0.07}"/>`
}).join('')

/** Marcas de pé na areia. */
const pegadas = [[-170, 196], [-150, 212], [-118, 205], [-96, 222], [150, 214], [172, 200], [196, 218], [-20, 232], [6, 246], [84, 236], [112, 250], [-210, 240]]
  .map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="2.600" transform="rotate(${(i % 3) * 14 - 14} ${x} ${y})" fill="${COR.areiaEscura}" opacity=".65"/>`)
  .join('')

export const ceu = `
<defs>
  <linearGradient id="ceu" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${COR.sol}"/><stop offset=".62" stop-color="#ffb52b"/><stop offset="1" stop-color="#ff8b45"/></linearGradient>
  <linearGradient id="mar" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${COR.marEscuro}"/><stop offset="1" stop-color="#1c78ee"/></linearGradient>
  <linearGradient id="areia" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffe6b0"/><stop offset=".5" stop-color="${COR.areia}"/><stop offset="1" stop-color="${COR.areia}"/></linearGradient>
</defs>
<rect x="${-L}" y="-1500" width="${L * 2}" height="1100" fill="${COR.sol}"/>
<rect x="${-L}" y="-401" width="${L * 2}" height="402" fill="url(#ceu)"/>
<circle cx="-30" cy="-34" r="132" fill="#ffd76a" opacity=".5"/>
<circle cx="-30" cy="-34" r="92" fill="#fff3c4"/>
${morros}
<rect x="${-L}" y="0" width="${L * 2}" height="90" fill="url(#mar)"/>
${reflexo}`

export const areia = `
<path d="M${-L} 74C-900 60-560 84-300 72-120 64-20 82 120 74 300 64 560 86 900 72 1500 60 ${L} 74 ${L} 74V1600H${-L}Z" fill="#fff"/>
<path d="M${-L} 80C-900 66-560 90-300 78-120 70-20 88 120 80 300 70 560 92 900 78 1500 66 ${L} 80 ${L} 80V1600H${-L}Z" fill="#dfb572"/>
<path d="M${-L} 89C-900 76-560 100-300 88-120 80-20 97 120 90 300 80 560 102 900 88 1500 76 ${L} 90 ${L} 90V1600H${-L}Z" fill="url(#areia)"/>
<path d="M${-L} 262C-700 236-420 252-200 272-20 288 120 262 300 252 600 236 1200 262 ${L} 250V1600H${-L}Z" fill="${COR.areiaClara}" opacity=".5"/>
${pegadas}`

// A quadra em perspectiva: poste da frente e poste do fundo, com a rede no meio
const F = { x: -26, y: 212, alto: 152 }
const T = { x: 22, y: 122, alto: 112 }

function malha(): string {
  const fios: string[] = []
  const em = (t: number, h: number) => {
    const x = F.x + (T.x - F.x) * t
    const chao = F.y + (T.y - F.y) * t
    return `${x.toFixed(1)} ${(chao - (F.alto + (T.alto - F.alto) * t) * h).toFixed(1)}`
  }
  for (let i = 1; i < 9; i++) fios.push(`M${em(i / 9, 0.99)}L${em(i / 9, 0.52)}`)
  for (let i = 0; i < 7; i++) fios.push(`M${em(0, 0.95 - i * 0.072)}L${em(1, 0.95 - i * 0.072)}`)
  return `
<path d="${fios.join('')}" stroke="${COR.tinta}" stroke-width="1" opacity=".55"/>
<path d="M${em(0, 1)}L${em(1, 1)}L${em(1, 0.93)}L${em(0, 0.93)}Z" fill="#fff"/>
<path d="M${em(0, 0.53)}L${em(1, 0.53)}L${em(1, 0.5)}L${em(0, 0.5)}Z" fill="#fff"/>`
}

/** Linhas da quadra e poste do fundo (ficam atrás dos jogadores). */
export const quadra = `
<path d="M-186 212 L-140 122 H152 L186 212Z" fill="none" stroke="${COR.mar}" stroke-width="3" stroke-linejoin="round"/>
<path d="M${T.x} ${T.y + 2}V${T.y - T.alto - 4}" stroke="${COR.tinta}" stroke-width="5" stroke-linecap="round"/>`

/** Rede e poste da frente (ficam na frente de quem está no fundo). */
export const rede = `${malha()}
<path d="M${F.x} ${F.y + 3}V${F.y - F.alto - 6}" stroke="${COR.tinta}" stroke-width="7" stroke-linecap="round"/>
<path d="M${F.x - 1.6} ${F.y}V${F.y - F.alto - 5}" stroke="#2f6ea8" stroke-width="1.800" stroke-linecap="round"/>`
