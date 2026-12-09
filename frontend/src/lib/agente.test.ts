import { describe, expect, it } from 'vitest'
import { descreverConsultas, historicoParaEnvio, type MensagemChat } from './agente'

function msg(papel: MensagemChat['papel'], texto: string, estado: MensagemChat['estado'] = 'pronta'): MensagemChat {
  return { id: `${papel}-${texto}`, papel, texto, estado, criadaEm: 0 }
}

describe('historicoParaEnvio', () => {
  it('envia só pares de pergunta com resposta pronta', () => {
    const mensagens = [
      msg('user', 'Oi'),
      msg('assistant', 'Olá!'),
      msg('user', 'Quanto a Ana fez?'),
      msg('assistant', 'Sem conexão.', 'erro'),
      msg('user', 'E o Pedro?'),
      msg('assistant', '', 'pensando'),
    ]
    expect(historicoParaEnvio(mensagens)).toEqual([
      { papel: 'user', conteudo: 'Oi' },
      { papel: 'assistant', conteudo: 'Olá!' },
    ])
  })

  it('mantém só os pares mais recentes dentro do limite', () => {
    const mensagens = [1, 2, 3].flatMap((n) => [msg('user', `p${n}`), msg('assistant', `r${n}`)])
    expect(historicoParaEnvio(mensagens, 4).map((m) => m.conteudo)).toEqual(['p2', 'r2', 'p3', 'r3'])
  })
})

describe('descreverConsultas', () => {
  it('traduz e remove repetidas', () => {
    expect(descreverConsultas(['buscar_funcionarios', 'resumo_horas', 'buscar_funcionarios'])).toBe(
      'Consultou funcionários, resumo de horas',
    )
  })

  it('devolve null quando nenhuma tool foi usada', () => {
    expect(descreverConsultas([])).toBeNull()
  })
})
