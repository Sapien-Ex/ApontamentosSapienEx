import { RotateCcw } from 'lucide-react'
import type { ReactNode } from 'react'
import { agenteConfigurado, useSaudeAgente } from '../../services/agente'
import { useUsuario } from '../sessao/usuarioContexto'
import AIComposer from '../ui/ai-composer'
import { useChatAgente } from './chatAgenteContexto'

// O FUNCIONARIO só consulta os próprios dados: perguntas sobre a equipe não serviriam.
const SUGESTOES_FUNCIONARIO = [
  'Quantas horas eu fiz neste período?',
  'Que dias eu não apontei neste período?',
  'Mostre meus apontamentos da semana passada',
]

/** Liga o componente visual (AIComposer) à conversa compartilhada. Usado no widget e na página. */
export function ChatAgente({ acoes, autoFocus = false }: { acoes?: ReactNode; autoFocus?: boolean }) {
  const { mensagens, ocupado, enviar, parar, limpar } = useChatAgente()
  const saude = useSaudeAgente()
  const { papel } = useUsuario()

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
      sugestoes={papel === 'ADMIN' ? undefined : SUGESTOES_FUNCIONARIO}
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
