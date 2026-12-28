import { z } from 'zod'

export const esquemaSenha = z
  .string()
  .min(8, 'Use pelo menos 8 caracteres.')
  .max(128, 'Use no máximo 128 caracteres.')
