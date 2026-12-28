import type { ReactNode } from 'react'
import { Button } from './Button'
import { Modal, RodapeModal } from './Modal'

interface ConfirmDialogProps {
  aberto: boolean
  titulo: string
  mensagem: ReactNode
  textoConfirmar: string
  variante?: 'perigo' | 'primario'
  carregando?: boolean
  onConfirmar: () => void
  onCancelar: () => void
}

export function ConfirmDialog({
  aberto,
  titulo,
  mensagem,
  textoConfirmar,
  variante = 'perigo',
  carregando = false,
  onConfirmar,
  onCancelar,
}: ConfirmDialogProps) {
  return (
    <Modal aberto={aberto} titulo={titulo} onFechar={onCancelar}>
      <div className="text-sm text-slate-600">{mensagem}</div>
      <RodapeModal>
        <Button variante="secundario" onClick={onCancelar} disabled={carregando}>
          Cancelar
        </Button>
        <Button variante={variante} onClick={onConfirmar} carregando={carregando}>
          {textoConfirmar}
        </Button>
      </RodapeModal>
    </Modal>
  )
}
