import axios, { isAxiosError, type AxiosInstance } from 'axios'
import { encerrarSessao, lerToken } from './sessao'

/**
 * Faz o cliente mandar o token em toda chamada e encerrar a sessão quando o servidor
 * responder 401. Vale para a API e para o agente, que recebem o mesmo token.
 */
export function usarSessao(cliente: AxiosInstance): AxiosInstance {
  cliente.interceptors.request.use((config) => {
    const token = lerToken()
    if (token) config.headers.set('Authorization', `Bearer ${token}`)
    return config
  })

  cliente.interceptors.response.use(undefined, (erro: unknown) => {
    if (isAxiosError(erro) && erro.response?.status === 401) {
      // Só se o token recusado ainda for o atual. Assim, a senha errada no login (sem token)
      // e a resposta atrasada de uma sessão anterior não derrubam ninguém.
      const token = lerToken()
      if (token && erro.config?.headers.get('Authorization') === `Bearer ${token}`) {
        encerrarSessao({ expirada: true })
      }
    }
    return Promise.reject(erro)
  })

  return cliente
}

// As rotas de lista do backend terminam com barra (/funcionarios/, /apontamentos/).
// Sem a barra o FastAPI responde 307, e o redirect quebra no navegador por causa do CORS.
export const api = usarSessao(
  axios.create({
    baseURL: import.meta.env.VITE_API_URL,
    timeout: 15_000,
  }),
)
