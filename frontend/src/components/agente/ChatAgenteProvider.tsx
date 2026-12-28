import { isAxiosError } from 'axios'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { historicoParaEnvio, type MensagemChat } from '../../lib/agente'
import { mensagemDeErro } from '../../lib/erros'
import { agenteConfigurado, perguntarAoAgente } from '../../services/agente'
import { ChatAgenteContexto } from './chatAgenteContexto'

/**
 * Guarda a conversa com o agente num lugar só, acima do widget e da página.
 * Por isso dá para começar no widget e continuar na página "Assistente".
 * A conversa fica só na memória: recarregar a página começa do zero.
 */
export function ChatAgenteProvider({ children }: { children: ReactNode }) {
  const [mensagens, setMensagens] = useState<MensagemChat[]>([])
  // Permite cancelar a pergunta em andamento (botão de parar).
  const controle = useRef<AbortController | null>(null)
  // Saiu do sistema com uma pergunta em andamento: cancela.
  useEffect(() => () => controle.current?.abort(), [])
  const ocupado = mensagens.some((m) => m.estado === 'pensando')

  // Atualiza uma mensagem pelo id, sem mexer nas outras.
  const atualizar = (id: string, dados: Partial<MensagemChat>) =>
    setMensagens((atuais) => atuais.map((m) => (m.id === id ? { ...m, ...dados } : m)))

  async function enviar(texto: string) {
    const pergunta = texto.trim()
    if (!pergunta || ocupado) return

    // O histórico vai antes de incluir a pergunta nova (ela segue em campo próprio).
    const historico = historicoParaEnvio(mensagens)
    const inicio = Date.now()
    const idResposta = `a${inicio}`

    // Mostra na hora a pergunta e a resposta em estado "pensando".
    setMensagens((atuais) => [
      ...atuais,
      { id: `u${inicio}`, papel: 'user', texto: pergunta, estado: 'pronta', criadaEm: inicio },
      { id: idResposta, papel: 'assistant', texto: '', estado: 'pensando', criadaEm: inicio },
    ])

    if (!agenteConfigurado) {
      atualizar(idResposta, {
        estado: 'erro',
        texto: 'Assistente não configurado: defina VITE_AGENTE_URL no frontend/.env e reinicie o npm run dev.',
        criadaEm: Date.now(),
      })
      return
    }

    const controller = new AbortController()
    controle.current = controller
    try {
      const resposta = await perguntarAoAgente(pergunta, historico, controller.signal)
      atualizar(idResposta, {
        estado: 'pronta',
        texto: resposta.resposta,
        toolsUsadas: resposta.tools_usadas,
        segundos: Math.max(1, Math.round((Date.now() - inicio) / 1000)),
        criadaEm: Date.now(), // agora: faz a animação das palavras rodar quando o texto aparece
      })
    } catch (erro) {
      if (controller.signal.aborted) {
        atualizar(idResposta, { estado: 'interrompida', texto: 'Pergunta interrompida.', criadaEm: Date.now() })
      } else {
        atualizar(idResposta, { estado: 'erro', texto: explicarErro(erro), criadaEm: Date.now() })
      }
    } finally {
      controle.current = null
    }
  }

  function parar() {
    controle.current?.abort()
  }

  function limpar() {
    parar()
    setMensagens([])
  }

  return (
    <ChatAgenteContexto.Provider value={{ mensagens, ocupado, enviar: (t) => void enviar(t), parar, limpar }}>
      {children}
    </ChatAgenteContexto.Provider>
  )
}

function explicarErro(erro: unknown): string {
  // Sem resposta nenhuma (e sem ser timeout): o servidor do agente não está rodando.
  if (isAxiosError(erro) && !erro.response && erro.code !== 'ECONNABORTED' && erro.code !== 'ETIMEDOUT') {
    return 'Não foi possível falar com o assistente. Verifique se o servidor do agente está rodando (porta 8001).'
  }
  // 502, 503 e 422 do servidor do agente já vêm com a mensagem em português no "detail".
  return mensagemDeErro(erro)
}
