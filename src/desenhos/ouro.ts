// Coroa, troféu e bola em SVG (texto puro). Servem para a tela (como imagem) e para a foto final (no canvas).
import { COR } from '../marca.ts'

/** Transforma um SVG em endereço de imagem, para usar em <img> ou desenhar no canvas. */
export const svgParaUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

// ---------------------------------------------------------------------------
// Coroa. A luz vem da esquerda; a borda de baixo faz curva para abraçar a testa.
// ---------------------------------------------------------------------------
export const COROA = { largura: 200, altura: 150 }

export const coroaSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 200 150">
<defs>
  <linearGradient id="f" x1="0" x2="1"><stop offset="0" stop-color="#ffe88f"/><stop offset=".45" stop-color="#ffc914"/><stop offset="1" stop-color="#e08c00"/></linearGradient>
  <linearGradient id="b" x1="0" x2="1"><stop offset="0" stop-color="#fff0b0"/><stop offset=".5" stop-color="#ffd23a"/><stop offset="1" stop-color="#cf7d00"/></linearGradient>
  <clipPath id="c"><path d="M27 92 12 40l27 26 13-44 25 38 23-51 23 51 25-38 13 44 27-26-15 52Q100 126 27 92Z"/></clipPath>
</defs>
<!-- parte de trás, mais escura -->
<path d="M40 92 54 60 76 30l24 32 24-32 22 30 14 32Z" fill="#a85f00" stroke="#a85f00" stroke-width="5" stroke-linejoin="round"/>
<!-- frente -->
<path d="M27 92 12 40l27 26 13-44 25 38 23-51 23 51 25-38 13 44 27-26-15 52Q100 126 27 92Z" fill="url(#f)" stroke="url(#f)" stroke-width="5" stroke-linejoin="round"/>
<g clip-path="url(#c)">
  <path d="M100 9l23 51 25-38 13 44 27-26-15 60-73 16Z" fill="#c97a00" opacity=".22"/>
  <path d="M100 9 77 60l23 60Z" fill="#fff6cf" opacity=".5"/>
  <path d="M52 22 39 66l22 46 3-60Z" fill="#fff6cf" opacity=".42"/>
  <path d="M148 22l13 44-10 40Z" fill="#a85f00" opacity=".28"/>
</g>
<!-- faixa da testa -->
<path d="M26 90Q100 124 174 90l-3 25Q100 150 29 115Z" fill="url(#b)" stroke="#b56a00" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M29 94Q100 127 171 94" fill="none" stroke="#fff9de" stroke-width="2.5" stroke-linecap="round" opacity=".8"/>
<!-- pedras -->
<ellipse cx="100" cy="121" rx="12" ry="9.5" fill="${COR.coral}" stroke="#a8200f" stroke-width="2"/><ellipse cx="96" cy="117.500" rx="4" ry="2.400" fill="#fff" opacity=".85"/>
<ellipse cx="62" cy="116" rx="8" ry="7.500" fill="${COR.mar}" stroke="#04286b" stroke-width="2" transform="rotate(12 62 116)"/><ellipse cx="59.500" cy="113" rx="2.600" ry="1.700" fill="#fff" opacity=".85"/>
<ellipse cx="138" cy="116" rx="8" ry="7.500" fill="${COR.mar}" stroke="#04286b" stroke-width="2" transform="rotate(-12 138 116)"/><ellipse cx="135.500" cy="113" rx="2.600" ry="1.700" fill="#fff" opacity=".85"/>
<circle cx="38" cy="107" r="3.600" fill="#fff"/><circle cx="162" cy="107" r="3.600" fill="#fff"/><circle cx="81" cy="121.500" r="3.200" fill="#fff"/><circle cx="119" cy="121.500" r="3.200" fill="#fff"/>
<!-- bolinhas nas pontas -->
<g stroke="#b56a00" stroke-width="2"><circle cx="12" cy="38" r="7.500" fill="#ffd23a"/><circle cx="52" cy="20" r="8" fill="#ffd94f"/><circle cx="100" cy="9.500" r="8.500" fill="#ffe27a"/><circle cx="148" cy="20" r="8" fill="#ffc914"/><circle cx="188" cy="38" r="7.500" fill="#f2a900"/></g>
<g fill="#fff" opacity=".9"><circle cx="9.500" cy="35.500" r="2.200"/><circle cx="49.500" cy="17.500" r="2.400"/><circle cx="97.500" cy="6.800" r="2.600"/><circle cx="145.500" cy="17.500" r="2.400"/><circle cx="185.500" cy="35.500" r="2"/></g>
</svg>`

// ---------------------------------------------------------------------------
// Troféu de 1º lugar
// ---------------------------------------------------------------------------
export const TROFEU = { largura: 240, altura: 300 }

export const trofeuSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="1200" viewBox="0 0 240 300">
<defs>
  <linearGradient id="t" x1="0" x2="1"><stop offset="0" stop-color="#e79b00"/><stop offset=".16" stop-color="#ffe88f"/><stop offset=".42" stop-color="#ffc914"/><stop offset=".78" stop-color="#d98600"/><stop offset=".93" stop-color="#ffb81f"/><stop offset="1" stop-color="#c77a00"/></linearGradient>
  <linearGradient id="h" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffe27a"/><stop offset="1" stop-color="#d98600"/></linearGradient>
  <linearGradient id="d" x1="0" x2="1"><stop offset="0" stop-color="#0d4b7d"/><stop offset=".5" stop-color="${COR.tinta}"/><stop offset="1" stop-color="#031523"/></linearGradient>
  <clipPath id="k"><path d="M46 34h148c0 74-22 128-58 144h-32C68 162 46 108 46 34Z"/></clipPath>
</defs>
<!-- alças -->
<g fill="none" stroke-linecap="round"><path d="M54 58C14 48 4 78 18 106c10 20 32 32 58 34" stroke="#b56a00" stroke-width="17"/><path d="M54 58C14 48 4 78 18 106c10 20 32 32 58 34" stroke="url(#h)" stroke-width="11"/><path d="M186 58c40-10 50 20 36 48-10 20-32 32-58 34" stroke="#8f5200" stroke-width="17"/><path d="M186 58c40-10 50 20 36 48-10 20-32 32-58 34" stroke="#e79b00" stroke-width="11"/></g>
<!-- haste -->
<path d="M106 172h28l-5 26h-18Z" fill="#c77a00"/><ellipse cx="120" cy="196" rx="24" ry="9" fill="url(#t)"/><path d="M110 200h20l10 24h-40Z" fill="url(#t)"/>
<!-- taça -->
<path d="M46 34h148c0 74-22 128-58 144h-32C68 162 46 108 46 34Z" fill="url(#t)"/>
<g clip-path="url(#k)"><path d="M60 30c2 66 18 118 46 148h-20C58 150 44 100 44 30Z" fill="#fff6cf" opacity=".55"/><path d="M176 30c-2 62-14 112-40 148h30c26-38 34-92 32-148Z" fill="#8f5200" opacity=".28"/></g>
<ellipse cx="120" cy="34" rx="76" ry="15" fill="#ffe88f"/><ellipse cx="120" cy="35.500" rx="66" ry="10.500" fill="#a85f00"/><path d="M54 36a66 10.500 0 0 0 132 0 66 8 0 0 1-132 0Z" fill="#d98600"/>
<!-- 1º -->
<path d="M96 84l24-17h18v70h-22V94l-13 8Z" fill="${COR.tinta}"/><circle cx="153" cy="78" r="8" fill="none" stroke="${COR.tinta}" stroke-width="5.500"/><path d="M144 95h18" stroke="${COR.tinta}" stroke-width="5.500" stroke-linecap="round"/>
<!-- base -->
<path d="M74 222h92l10 44H64Z" fill="url(#d)"/><path d="M54 264h132a5 5 0 0 1 5 5v17a5 5 0 0 1-5 5H54a5 5 0 0 1-5-5v-17a5 5 0 0 1 5-5Z" fill="url(#d)"/><path d="M52 266h136" stroke="#3d86c4" stroke-width="2.500" stroke-linecap="round" opacity=".6"/>
<path d="M88 232h64l4 24H84Z" fill="url(#t)"/><path d="M98 241h44M101 249h38" stroke="#8f5200" stroke-width="3" stroke-linecap="round" opacity=".75"/>
</svg>`

// ---------------------------------------------------------------------------
// Bola: gomos em redemoinho, amarelo, azul e branco
// ---------------------------------------------------------------------------
function gomos(): string {
  const cx = 82
  const cy = 76
  const cores = [COR.sol, COR.mar, COR.branco, COR.sol, COR.mar, COR.branco]
  // Cada gomo sai do "polo" da bola e termina na borda, com as costuras curvadas.
  const ponta = (i: number) => {
    const a = (i / 6) * Math.PI * 2 - 0.5
    return [100 + Math.cos(a) * 130, 100 + Math.sin(a) * 130]
  }
  const meio = (i: number) => {
    const a = (i / 6) * Math.PI * 2 - 1.15
    return [cx + Math.cos(a) * 62, cy + Math.sin(a) * 62]
  }
  return cores
    .map((cor, i) => {
      const [x1, y1] = ponta(i)
      const [mx1, my1] = meio(i)
      const [x2, y2] = ponta(i + 1)
      const [mx2, my2] = meio(i + 1)
      return `<path d="M${cx} ${cy}Q${mx1.toFixed(1)} ${my1.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}Q${mx2.toFixed(1)} ${my2.toFixed(1)} ${cx} ${cy}Z" fill="${cor}" stroke="${COR.tinta}" stroke-width="2.600" stroke-linejoin="round"/>`
    })
    .join('')
}

export const bolaSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 200 200">
<defs>
  <clipPath id="p"><circle cx="100" cy="100" r="94"/></clipPath>
  <radialGradient id="s" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset=".7" stop-color="${COR.tinta}" stop-opacity=".12"/><stop offset="1" stop-color="${COR.tinta}" stop-opacity=".55"/></radialGradient>
</defs>
<g clip-path="url(#p)">${gomos()}<circle cx="100" cy="100" r="94" fill="url(#s)"/></g>
<circle cx="100" cy="100" r="94" fill="none" stroke="${COR.tinta}" stroke-width="3"/>
</svg>`
