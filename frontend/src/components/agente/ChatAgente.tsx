import { RotateCcw } from 'lucide-react'
import type { ReactNode } from 'react'
import { agenteConfigurado, useSaudeAgente } from '../../services/agente'
import AIComposer from '../ui/ai-composer'
import { useChatAgente } from './chatAgenteContexto'

/** Liga o componente visual (AIComposer) à conversa compartilhada. Usado no widget e na página. */
export function ChatAgente({ acoes, autoFocus = false }: { acoes?: ReactNode; autoFocus?: boolean }) {
  const { mensagens, ocupado, enviar, parar, limpar } = useChatAgente()
  const saude = useSaudeAgente()

  // null enquanto a primeira checagem do /health não terminou.
  const online = !agenteConfigurado ? false : saude.isPending ? null : saude.isSuccess

  return (
    <AIComposer
      mensagens={mensagens}
      ocupado={ocupado}
      onEnviar={enviar}
      onParar={parar}
      online={online}
      autoFocus={autoFocus}
      acoesCabecalho={
        <>
          {/* "Nova conversa" só aparece quando já existe conversa */}
          {mensagens.length > 0 && (
            <BotaoCabecalho rotulo="Nova conversa" onClick={limpar}>
              <RotateCcw className="size-4" aria-hidden />
            </BotaoCabecalho>
          )}
          {acoes}
        </>
      }
    />
  )
}

/** Botão pequeno só com ícone, no estilo do cabeçalho do chat. */
export function BotaoCabecalho({ rotulo, onClick, children }: { rotulo: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={rotulo}
      title={rotulo}
      onClick={onClick}
      className="grid size-8 place-items-center rounded-full text-slate-500 outline-none transition hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-primary/40"
    >
      {children}
    </button>
  )
}
