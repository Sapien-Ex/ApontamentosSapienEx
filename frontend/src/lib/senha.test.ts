import { describe, expect, it } from 'vitest'
import { gerarSenha } from './senha'

describe('gerarSenha', () => {
  it('tem 12 caracteres fáceis de ler e não se repete', () => {
    const senhas = Array.from({ length: 200 }, gerarSenha)
    for (const senha of senhas) expect(senha).toMatch(/^[a-hjkmnp-z2-9@]{12}$/)
    expect(new Set(senhas).size).toBe(200)
  })
})
