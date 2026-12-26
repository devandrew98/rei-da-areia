// Transforma o detector/contas.ts em WebAssembly e guarda como texto em src/foto/contas.gerado.ts.
// O compilador é baixado na hora pelo npx: só precisa dele quem mexer nas contas.
import { execSync } from 'node:child_process'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'

const COMPILADOR = process.env.ASC ?? 'npx --yes -p assemblyscript@0.28.21 asc'
const compilar = (extras) => {
  const saida = 'detector/contas.wasm'
  execSync(`${COMPILADOR} detector/contas.ts -o ${saida} -O3 --converge --noAssert --runtime stub --initialMemory 1 ${extras}`, { stdio: 'inherit' })
  const bytes = readFileSync(saida)
  rmSync(saida)
  console.log(`${extras || 'comum'}: ${bytes.length} bytes`)
  return bytes.toString('base64')
}

writeFileSync(
  'src/foto/contas.gerado.ts',
  `// Gerado por "npm run detector" a partir de detector/contas.ts. Não edite à mão.

/** Faz 4 contas de uma vez. */
export const RAPIDA =
  '${compilar('--enable simd')}'

/** Para celulares antigos. */
export const COMUM =
  '${compilar('')}'
`,
)
