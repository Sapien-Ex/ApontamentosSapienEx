import type { UseFormRegisterReturn } from 'react-hook-form'
import { Button } from '../../components/ui/Button'
import { Campo } from '../../components/ui/Campo'
import { classeCampo } from '../../components/ui/estilos'

interface CampoSenhaProvisoriaProps {
  id: string
  rotulo: string
  erro?: string
  autoFoco?: boolean
  registro: UseFormRegisterReturn
  onGerar: () => void
}

/** Senha à vista, e não com bolinhas: o administrador precisa copiar para entregar à pessoa. */
export function CampoSenhaProvisoria({ id, rotulo, erro, autoFoco, registro, onGerar }: CampoSenhaProvisoriaProps) {
  return (
    <Campo rotulo={rotulo} htmlFor={id} erro={erro}>
      <div className="flex gap-2">
        <input
          id={id}
          type="text"
          data-autofocus={autoFoco ? true : undefined}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={!!erro}
          aria-describedby={`${id}-ajuda`}
          className={`${classeCampo} font-mono`}
          {...registro}
        />
        <Button variante="secundario" onClick={onGerar}>
          Gerar
        </Button>
      </div>
      <p id={`${id}-ajuda`} className="mt-1 text-xs text-slate-500">
        Copie antes de salvar: ela não aparece de novo. Peça para a pessoa trocar depois de entrar.
      </p>
    </Campo>
  )
}
