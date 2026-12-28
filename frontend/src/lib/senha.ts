// Sem caracteres que se confundem ao ler ou ditar (0/O, 1/l/I). São 32 de propósito:
// 256 é múltiplo de 32, então o resto da divisão não favorece nenhum deles.
const CARACTERES = 'abcdefghjkmnpqrstuvwxyz23456789@'
const TAMANHO = 12

/** Senha provisória que o administrador entrega para a pessoa trocar no primeiro acesso. */
export function gerarSenha(): string {
  // crypto, e não Math.random: o resultado não pode ser previsível.
  const sorteio = crypto.getRandomValues(new Uint8Array(TAMANHO))
  return Array.from(sorteio, (byte) => CARACTERES[byte % CARACTERES.length]).join('')
}
