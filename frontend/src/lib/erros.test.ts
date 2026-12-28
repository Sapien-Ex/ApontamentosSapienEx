import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios'
import { describe, expect, it } from 'vitest'
import { mensagemDeErro } from './erros'

function erroHttp(status: number, data: unknown): AxiosError {
  const config = { headers: new AxiosHeaders() }
  const resposta: AxiosResponse = { status, statusText: '', data, headers: {}, config }
  return new AxiosError('falha', 'ERR_BAD_REQUEST', config, undefined, resposta)
}

describe('mensagemDeErro', () => {
  it('detail em texto (erros do service)', () => {
    const erro = erroHttp(409, { detail: 'Já existe um apontamento para este funcionário nesta data.' })
    expect(mensagemDeErro(erro)).toBe('Já existe um apontamento para este funcionário nesta data.')
  })

  it('detail em lista do Pydantic remove "Value error, "', () => {
    const erro = erroHttp(422, {
      detail: [
        {
          type: 'value_error',
          loc: ['body'],
          msg: 'Value error, A saída deve ser depois da entrada.',
          input: {},
        },
      ],
    })
    expect(mensagemDeErro(erro)).toBe('A saída deve ser depois da entrada.')
  })

  it('e-mail recusado pelo Pydantic fica em português', () => {
    const erro = erroHttp(422, {
      detail: [{ type: 'value_error', loc: ['body', 'email'], msg: 'value is not a valid email address: ...' }],
    })
    expect(mensagemDeErro(erro)).toBe('E-mail inválido.')
  })

  it('erros de campo do Pydantic ficam em português', () => {
    const erro = erroHttp(422, {
      detail: [
        { type: 'missing', loc: ['body', 'hora_saida'], msg: 'Field required' },
        { type: 'time_parsing', loc: ['body', 'hora_entrada'], msg: 'Input should be in a valid time format' },
      ],
    })
    expect(mensagemDeErro(erro)).toBe('Saída: campo obrigatório. Entrada: horário inválido.')
  })

  it('sem detail usa mensagem pelo status', () => {
    expect(mensagemDeErro(erroHttp(404, {}))).toBe('Registro não encontrado.')
    expect(mensagemDeErro(erroHttp(500, 'Internal Server Error'))).toBe(
      'Erro interno na API. Tente novamente em instantes.',
    )
  })

  it('sem resposta (API fora do ar ou CORS)', () => {
    expect(mensagemDeErro(new AxiosError('Network Error', 'ERR_NETWORK'))).toBe(
      'Não foi possível conectar à API. Verifique se ela está rodando.',
    )
  })

  it('erro que não é do Axios', () => {
    expect(mensagemDeErro(new Error('x'))).toBe('Ocorreu um erro inesperado.')
  })
})
