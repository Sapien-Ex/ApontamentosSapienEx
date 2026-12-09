import { CircleAlert, Inbox, LoaderCircle, RefreshCw } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from './Button'

export function EstadoCarregando({ texto = 'Carregando...' }: { texto?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
      <LoaderCircle className="size-5 animate-spin text-primary" aria-hidden />
      {texto}
    </div>
  )
}

interface EstadoVazioProps {
  titulo: string
  descricao?: string
  acao?: ReactNode
}

export function EstadoVazio({ titulo, descricao, acao }: EstadoVazioProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-4 py-16 text-center">
      <Inbox className="size-10 text-slate-300" aria-hidden />
      <p className="font-medium text-slate-700">{titulo}</p>
      {descricao && <p className="max-w-sm text-sm text-slate-500">{descricao}</p>}
      {acao && <div className="mt-2">{acao}</div>}
    </div>
  )
}

interface EstadoErroProps {
  mensagem: string
  onTentarNovamente?: () => void
}

export function EstadoErro({ mensagem, onTentarNovamente }: EstadoErroProps) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center gap-2 px-4 py-16 text-center">
      <CircleAlert className="size-10 text-red-400" aria-hidden />
      <p className="font-medium text-slate-700">Não foi possível carregar os dados</p>
      <p className="max-w-md text-sm text-slate-500">{mensagem}</p>
      {onTentarNovamente && (
        <Button variante="secundario" className="mt-2" onClick={onTentarNovamente}>
          <RefreshCw className="size-4" aria-hidden />
          Tentar novamente
        </Button>
      )}
    </div>
  )
}
