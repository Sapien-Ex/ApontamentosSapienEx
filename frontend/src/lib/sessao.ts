// Guarda o token de quem está logado e avisa quando ele muda (sem React, para dar para testar fácil).
//
// sessionStorage: sobrevive ao F5, mas some ao fechar a aba. Num computador compartilhado,
// a próxima pessoa não entra com o acesso da anterior.

const CHAVE = 'sapientrack.token'

let token: string | null = sessionStorage.getItem(CHAVE)
let expirou = false
const ouvintes = new Set<() => void>()

export function lerToken(): string | null {
  return token
}

/** true quando a sessão caiu sozinha (401), e não porque a pessoa clicou em Sair. */
export function sessaoExpirou(): boolean {
  return expirou
}

export function iniciarSessao(novoToken: string) {
  token = novoToken
  expirou = false
  sessionStorage.setItem(CHAVE, novoToken)
  avisar()
}

export function encerrarSessao({ expirada = false } = {}) {
  token = null
  expirou = expirada
  sessionStorage.removeItem(CHAVE)
  avisar()
}

/** Chama a função a cada login ou saída. Devolve como cancelar. */
export function assinarSessao(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte)
  return () => ouvintes.delete(ouvinte)
}

function avisar() {
  ouvintes.forEach((ouvinte) => ouvinte())
}
