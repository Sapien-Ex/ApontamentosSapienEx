// Filtro "Ativos / Inativos / Todos", usado nas telas de funcionários e de usuários.

export type FiltroStatus = 'ativos' | 'inativos' | 'todos'

export function passaNoFiltro({ ativo }: { ativo: boolean }, filtro: FiltroStatus): boolean {
  if (filtro === 'ativos') return ativo
  if (filtro === 'inativos') return !ativo
  return true
}
