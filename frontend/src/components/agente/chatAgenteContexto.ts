import { createContext, useContext } from 'react'
import type { MensagemChat } from '../../lib/agente'

/** O que o widget e a página do assistente recebem: a mesma conversa e as mesmas ações. */
export interface ChatAgenteValor {
  mensagens: MensagemChat[]
  ocupado: boolean
  enviar: (texto: string) => void
  parar: () => void
  limpar: () => void
}

export const ChatAgenteContexto = createContext<ChatAgenteValor | null>(null)

/** Acesso à conversa compartilhada. Só funciona dentro do <ChatAgenteProvider>. */
export function useChatAgente(): ChatAgenteValor {
  const valor = useContext(ChatAgenteContexto)
  if (!valor) throw new Error('useChatAgente precisa estar dentro de <ChatAgenteProvider>.')
  return valor
}
