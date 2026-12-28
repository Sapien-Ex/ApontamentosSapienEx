import { createContext, useContext } from 'react'
import type { Usuario } from '../../types/api'

export const UsuarioContexto = createContext<Usuario | null>(null)

/** Quem está logado. Só funciona dentro do <ExigeLogin>. */
export function useUsuario(): Usuario {
  const usuario = useContext(UsuarioContexto)
  if (!usuario) throw new Error('useUsuario precisa estar dentro de <ExigeLogin>.')
  return usuario
}
