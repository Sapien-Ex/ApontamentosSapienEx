import axios from 'axios'

// As rotas de lista do backend terminam com barra (/funcionarios/, /apontamentos/).
// Sem a barra o FastAPI responde 307, e o redirect quebra no navegador por causa do CORS.
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 15_000,
})
