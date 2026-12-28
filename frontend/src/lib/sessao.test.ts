import axios, { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// Os testes rodam no Node, que não tem o sessionStorage do navegador.
const guardado = new Map<string, string>()
vi.stubGlobal('sessionStorage', {
  getItem: (chave: string) => guardado.get(chave) ?? null,
  setItem: (chave: string, valor: string) => guardado.set(chave, valor),
  removeItem: (chave: string) => guardado.delete(chave),
})

// Import dinâmico: o módulo lê o sessionStorage ao carregar.
const { assinarSessao, encerrarSessao, iniciarSessao, lerToken, sessaoExpirou } = await import('./sessao')
const { usarSessao } = await import('./api')
const { queryClient } = await import('./queryClient')

/** Cliente com um servidor falso, que anota os pedidos e responde com o status escolhido. */
function criarCliente(status: number, antesDeResponder?: () => void) {
  const pedidos: InternalAxiosRequestConfig[] = []
  const adapter: AxiosAdapter = async (config) => {
    pedidos.push(config)
    antesDeResponder?.()
    const resposta = { status, statusText: '', data: {}, headers: {}, config }
    if (status >= 400) throw new AxiosError('falha', 'ERR_BAD_REQUEST', config, undefined, resposta)
    return resposta
  }
  return { cliente: usarSessao(axios.create({ adapter })), pedidos }
}

describe('sessão', () => {
  beforeEach(() => encerrarSessao())

  it('entrar guarda o token para o F5 e sair apaga', () => {
    iniciarSessao('abc')
    expect(lerToken()).toBe('abc')
    expect([...guardado.values()]).toEqual(['abc'])

    encerrarSessao()
    expect(lerToken()).toBeNull()
    expect(guardado.size).toBe(0)
    expect(sessaoExpirou()).toBe(false)
  })

  it('avisa quem assinou, até cancelar', () => {
    const ouvinte = vi.fn()
    const cancelar = assinarSessao(ouvinte)
    iniciarSessao('abc')
    cancelar()
    encerrarSessao()
    expect(ouvinte).toHaveBeenCalledTimes(1)
  })

  it('trocar de pessoa apaga os dados em memória', () => {
    iniciarSessao('ana')
    queryClient.setQueryData(['apontamentos'], ['dados da Ana'])
    encerrarSessao()
    expect(queryClient.getQueryData(['apontamentos'])).toBeUndefined()
  })
})

describe('usarSessao', () => {
  beforeEach(() => encerrarSessao())

  it('manda o token quando há login, e nada quando não há', async () => {
    const { cliente, pedidos } = criarCliente(200)
    await cliente.get('/x')
    iniciarSessao('abc')
    await cliente.get('/x')
    expect(pedidos.map((p) => p.headers.get('Authorization'))).toEqual([undefined, 'Bearer abc'])
  })

  it('401 encerra a sessão como expirada', async () => {
    iniciarSessao('abc')
    await expect(criarCliente(401).cliente.get('/x')).rejects.toThrow()
    expect(lerToken()).toBeNull()
    expect(sessaoExpirou()).toBe(true)
  })

  it('403 não encerra a sessão', async () => {
    iniciarSessao('abc')
    await expect(criarCliente(403).cliente.get('/x')).rejects.toThrow()
    expect(lerToken()).toBe('abc')
  })

  it('senha errada no login não conta como sessão expirada', async () => {
    await expect(criarCliente(401).cliente.post('/auth/login')).rejects.toThrow()
    expect(sessaoExpirou()).toBe(false)
  })

  it('401 atrasado da sessão anterior não derruba quem acabou de entrar', async () => {
    iniciarSessao('antigo')
    const { cliente } = criarCliente(401, () => iniciarSessao('novo'))
    await expect(cliente.get('/x')).rejects.toThrow()
    expect(lerToken()).toBe('novo')
  })
})
