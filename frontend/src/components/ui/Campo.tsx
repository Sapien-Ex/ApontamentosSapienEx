import type { ReactNode } from 'react'

interface CampoProps {
  rotulo: string
  htmlFor: string
  erro?: string
  className?: string
  children: ReactNode
}

export function Campo({ rotulo, htmlFor, erro, className = '', children }: CampoProps) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1 block text-sm font-medium text-slate-700">
        {rotulo}
      </label>
      {children}
      {erro && (
        <p className="mt-1 text-xs text-red-600" role="alert">
          {erro}
        </p>
      )}
    </div>
  )
}

/** Mensagem de erro da API dentro de um modal. */
export function AlertaErro({ mensagem }: { mensagem: string | null }) {
  if (!mensagem) return null
  return (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
      {mensagem}
    </div>
  )
}
