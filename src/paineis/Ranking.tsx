// Painel do ranking durante a noite.
import { useState } from 'react'
import { Icone } from '../componentes/Icone.tsx'
import { Painel } from '../componentes/Painel.tsx'
import { ListaDeJogos, Tabela } from '../componentes/Tabela.tsx'
import { compartilharTexto, textoDoRanking } from '../efeitos/compartilhar.ts'
import type { Sessao } from '../regras/tipos.ts'

export function PainelRanking({ sessao, aoFechar }: { sessao: Sessao; aoFechar: () => void }) {
  const [copiado, setCopiado] = useState(false)
  const mandar = async () => {
    if ((await compartilharTexto(textoDoRanking(sessao))) === 'copiado') setCopiado(true)
  }
  return (
    <Painel
      titulo="Ranking"
      aoFechar={aoFechar}
      rodape={sessao.resultados.length > 0 && (
        <button type="button" className="botao largo" onClick={mandar}>
          <Icone nome={copiado ? 'certo' : 'enviar'} /> {copiado ? 'Copiado! Cole no grupo' : 'Mandar no grupo'}
        </button>
      )}
    >
      <Tabela sessao={sessao} />
      {sessao.resultados.length > 0 && <h3 className="painel-titulo">Jogos</h3>}
      <ListaDeJogos sessao={sessao} />
    </Painel>
  )
}
