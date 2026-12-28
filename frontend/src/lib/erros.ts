import { isAxiosError } from 'axios'

// O "detail" da API chega em dois formatos:
// - texto, nos erros lançados pelos services (404, 409, 422 do PATCH);
// - lista do Pydantic, na validação do corpo (422 do POST), com msg "Value error, ...".

interface ErroPydantic {
  loc?: (string | number)[]
  msg?: string
  type?: string
}

const PREFIXO_VALUE_ERROR = 'Value error, '

const ROTULO_CAMPO: Record<string, string> = {
  funcionario_id: 'Funcionário',
  data: 'Data',
  hora_entrada: 'Entrada',
  saida_almoco: 'Saída do almoço',
  volta_almoco: 'Volta do almoço',
  hora_saida: 'Saída',
  nome: 'Nome',
  nivel: 'Nível',
  email: 'E-mail',
  senha: 'Senha',
  papel: 'Papel',
  username: 'E-mail',
  password: 'Senha',
  senha_atual: 'Senha atual',
  senha_nova: 'Nova senha',
}

const MENSAGEM_POR_TIPO: Record<string, string> = {
  missing: 'campo obrigatório',
  time_parsing: 'horário inválido',
  time_type: 'horário inválido',
  date_parsing: 'data inválida',
  date_from_datetime_parsing: 'data inválida',
  date_type: 'data inválida',
  uuid_parsing: 'identificador inválido',
  uuid_type: 'identificador inválido',
  string_too_short: 'não pode ficar vazio',
  string_too_long: 'texto muito longo',
  enum: 'valor inválido',
}

const MENSAGEM_POR_STATUS: Record<number, string> = {
  400: 'Requisição inválida.',
  404: 'Registro não encontrado.',
  409: 'Conflito com um registro existente.',
  422: 'Dados inválidos.',
}

function traduzirErroPydantic(erro: ErroPydantic): string {
  const msg = erro.msg ?? ''
  if (msg.startsWith(PREFIXO_VALUE_ERROR)) {
    return msg.slice(PREFIXO_VALUE_ERROR.length)
  }
  const campo = erro.loc?.at(-1)
  // O validador de e-mail do Pydantic explica o problema em inglês.
  if (campo === 'email' && erro.type === 'value_error') return 'E-mail inválido.'
  const rotulo = typeof campo === 'string' ? ROTULO_CAMPO[campo] : undefined
  const texto = (erro.type && MENSAGEM_POR_TIPO[erro.type]) || msg || 'valor inválido'
  return rotulo ? `${rotulo}: ${texto}.` : texto
}

/** Converte qualquer erro de chamada à API numa mensagem em português para mostrar na tela. */
export function mensagemDeErro(erro: unknown): string {
  if (!isAxiosError(erro)) {
    return 'Ocorreu um erro inesperado.'
  }

  if (!erro.response) {
    if (erro.code === 'ECONNABORTED' || erro.code === 'ETIMEDOUT') {
      return 'A API demorou demais para responder. Tente novamente.'
    }
    return 'Não foi possível conectar à API. Verifique se ela está rodando.'
  }

  const { status, data } = erro.response
  const detail = (data as { detail?: unknown } | null | undefined)?.detail

  if (typeof detail === 'string' && detail.trim() !== '') {
    return detail
  }
  if (Array.isArray(detail) && detail.length > 0) {
    const mensagens = detail.map((item) => traduzirErroPydantic(item as ErroPydantic))
    return [...new Set(mensagens)].join(' ')
  }
  if (status >= 500) {
    return 'Erro interno na API. Tente novamente em instantes.'
  }
  return MENSAGEM_POR_STATUS[status] ?? `Erro inesperado (código ${status}).`
}
