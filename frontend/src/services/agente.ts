import { useQuery } from '@tanstack/react-query'
import axios from 'axios'
import type { MensagemHistorico, RespostaAgente } from '../lib/agente'
import { usarSessao } from '../lib/api'

// Servidor do agente (pasta agente/, porta 8001). É separado da API principal porque guarda a chave da OpenAI.
const urlAgente = import.meta.env.VITE_AGENTE_URL

export const agenteConfigurado = Boolean(urlAgente)

// Timeout maior que o da API: o agente pode chamar a OpenAI e várias tools antes de responder.
const agenteApi = usarSessao(axios.create({ baseURL: urlAgente, timeout: 120_000 }))

/** Manda a pergunta e o histórico; o signal permite cancelar pelo botão de parar. */
export async function perguntarAoAgente(
  pergunta: string,
  historico: MensagemHistorico[],
  signal?: AbortSignal,
): Promise<RespostaAgente> {
  return (await agenteApi.post<RespostaAgente>('/perguntar', { pergunta, historico }, { signal })).data
}

/** Consulta o /health do agente a cada 30 s para mostrar "Online" ou "Offline". */
export function useSaudeAgente() {
  return useQuery({
    queryKey: ['agente', 'saude'],
    queryFn: async () => (await agenteApi.get<{ status: string }>('/health', { timeout: 5_000 })).data,
    enabled: agenteConfigurado,
    refetchInterval: 30_000,
    retry: false,
  })
}
