// Contrato da API (backend/app/schemas). Datas em "YYYY-MM-DD", horários em "HH:MM:SS".

export const NIVEIS = ['ESTAGIARIO', 'JUNIOR', 'PLENO', 'SENIOR'] as const
export type Nivel = (typeof NIVEIS)[number]

export const ROTULO_NIVEL: Record<Nivel, string> = {
  ESTAGIARIO: 'Estagiário',
  JUNIOR: 'Júnior',
  PLENO: 'Pleno',
  SENIOR: 'Sênior',
}

export const PAPEIS = ['FUNCIONARIO', 'ADMIN'] as const
export type Papel = (typeof PAPEIS)[number]

export const ROTULO_PAPEL: Record<Papel, string> = {
  FUNCIONARIO: 'Funcionário',
  ADMIN: 'Administrador',
}

/** Um acesso ao sistema: quem está logado (GET /auth/eu) ou um item de GET /usuarios/. */
export interface Usuario {
  id: string
  email: string
  papel: Papel
  ativo: boolean
  /** null: administrador sem cadastro de funcionário. */
  funcionario_id: string | null
  funcionario_nome: string | null
  created_at: string
}

export interface UsuarioCreate {
  email: string
  senha: string
  papel: Papel
  funcionario_id: string | null
}

export type UsuarioUpdate = Partial<Pick<Usuario, 'papel' | 'ativo'> & { senha: string }>

export interface TrocaDeSenha {
  senha_atual: string
  senha_nova: string
}

export interface Funcionario {
  id: string
  nome: string
  nivel: Nivel
  ativo: boolean
  created_at: string
}

export interface FuncionarioCreate {
  nome: string
  nivel: Nivel
}

export type FuncionarioUpdate = Partial<FuncionarioCreate>

export interface Apontamento {
  id: string
  funcionario_id: string
  data: string
  hora_entrada: string
  saida_almoco: string | null
  volta_almoco: string | null
  hora_saida: string
  /** Decimal serializado como texto, ex.: "8.25". */
  total_horas: string
}

export interface ApontamentoCreate {
  funcionario_id: string
  data: string
  hora_entrada: string
  saida_almoco: string | null
  volta_almoco: string | null
  hora_saida: string
}

export type ApontamentoUpdate = Partial<Omit<ApontamentoCreate, 'funcionario_id'>>

export interface FiltroApontamentos {
  funcionario_id?: string
  inicio?: string
  fim?: string
}
