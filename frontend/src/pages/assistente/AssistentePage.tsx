import { ChatAgente } from '../../components/agente/ChatAgente'
import { CabecalhoPagina } from '../../components/layout/CabecalhoPagina'

/** Página própria do assistente: o mesmo chat do widget, ocupando a área principal. */
export function AssistentePage() {
  return (
    <>
      <CabecalhoPagina
        titulo="Assistente"
        descricao="Pergunte em português sobre funcionários, horas e apontamentos. O assistente só consulta, não altera dados."
      />
      {/* Altura = tela menos cabeçalho do app, título da página e espaçamentos */}
      <div className="mx-auto h-[calc(100dvh-15rem)] min-h-[28rem] max-w-3xl md:h-[calc(100dvh-13rem)]">
        <ChatAgente />
      </div>
    </>
  )
}
