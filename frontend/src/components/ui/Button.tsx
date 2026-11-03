import { LoaderCircle } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variante = 'primario' | 'secundario' | 'perigo' | 'fantasma'

const VARIANTES: Record<Variante, string> = {
  primario: 'bg-primary text-white shadow-sm hover:bg-primary-hover',
  secundario: 'border border-slate-300 bg-white text-slate-700 shadow-xs hover:bg-slate-50',
  perigo: 'bg-red-600 text-white shadow-sm hover:bg-red-700',
  fantasma: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante
  carregando?: boolean
}

export function Button({
  variante = 'primario',
  carregando = false,
  disabled,
  type = 'button',
  className = '',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || carregando}
      className={
        'inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ' +
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ' +
        'disabled:cursor-not-allowed disabled:opacity-60 ' +
        `${VARIANTES[variante]} ${className}`
      }
      {...props}
    >
      {carregando && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  )
}

interface BotaoIconeProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  rotulo: string
  icone: ReactNode
  perigo?: boolean
}

/** Botão só com ícone (ações da tabela). O rótulo vira aria-label e tooltip. */
export function BotaoIcone({ rotulo, icone, perigo = false, className = '', ...props }: BotaoIconeProps) {
  return (
    <button
      type="button"
      aria-label={rotulo}
      title={rotulo}
      className={
        'inline-flex size-8 items-center justify-center rounded-md text-slate-500 transition ' +
        'focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-40 ' +
        (perigo ? 'hover:bg-red-50 hover:text-red-600 ' : 'hover:bg-primary-soft hover:text-primary ') +
        className
      }
      {...props}
    >
      {icone}
    </button>
  )
}
