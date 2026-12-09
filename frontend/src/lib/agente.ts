// Tipos e funções puras do chat com o agente (sem React, para dar para testar fácil).

export type EstadoMensagem = 'pensando' | 'pronta' | 'erro' | 'interrompida'

export interface MensagemChat {
  id: string
  papel: 'user' | 'assistant'
  texto: string
  estado: EstadoMensagem
  /** Nomes das tools que o agente chamou para responder. */
  toolsUsadas?: string[]
  /** Quanto tempo a resposta levou. */
  segundos?: number
  /** Momento em que o texto apareceu; usado para animar só mensagens novas. */
  criadaEm: number
}

/** Formato que o servidor do agente espera no histórico. */
export interface MensagemHistorico {
  papel: 'user' | 'assistant'
  conteudo: string
}

/** Resposta do POST /perguntar do servidor do agente. */
export interface RespostaAgente {
  resposta: string
  tools_usadas: string[]
}

/** O servidor aceita no máximo 20 mensagens de histórico (10 perguntas e respostas). */
export const MAX_HISTORICO = 20
const MAX_CARACTERES_HISTORICO = 8000

/**
 * Monta o histórico enviado ao agente: só pares pergunta + resposta pronta.
 * Perguntas que deram erro ou foram interrompidas ficam de fora.
 */
export function historicoParaEnvio(mensagens: MensagemChat[], limite = MAX_HISTORICO): MensagemHistorico[] {
  const pares: MensagemHistorico[][] = []
  mensagens.forEach((mensagem, i) => {
    const resposta = mensagens[i + 1]
    if (mensagem.papel === 'user' && resposta?.papel === 'assistant' && resposta.estado === 'pronta') {
      pares.push([
        { papel: 'user', conteudo: mensagem.texto.slice(0, MAX_CARACTERES_HISTORICO) },
        { papel: 'assistant', conteudo: resposta.texto.slice(0, MAX_CARACTERES_HISTORICO) },
      ])
    }
  })
  // Mantém só os pares mais recentes, sem estourar o limite do servidor.
  return pares.slice(-Math.floor(limite / 2)).flat()
}

const ROTULO_TOOL: Record<string, string> = {
  buscar_funcionarios: 'funcionários',
  listar_apontamentos: 'apontamentos',
  resumo_horas: 'resumo de horas',
  dias_sem_apontamento: 'dias sem apontamento',
}

/** ["buscar_funcionarios", "resumo_horas", "buscar_funcionarios"] → "Consultou funcionários, resumo de horas" */
export function descreverConsultas(tools: string[]): string | null {
  const rotulos = [...new Set(tools.map((tool) => ROTULO_TOOL[tool] ?? tool))]
  return rotulos.length > 0 ? `Consultou ${rotulos.join(', ')}` : null
}
