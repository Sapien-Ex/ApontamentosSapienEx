import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'

interface ModalProps {
  aberto: boolean
  titulo: string
  onFechar: () => void
  largo?: boolean
  children: ReactNode
}

/**
 * Modal sobre o <dialog> nativo (fundo escuro, foco preso e Esc já vêm do navegador).
 * O conteúdo só é montado com o modal aberto, então cada abertura começa com o formulário limpo.
 */
export function Modal({ aberto, titulo, onFechar, largo = false, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const idTitulo = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (aberto && !dialog.open) {
      dialog.showModal()
      // Sem isso o navegador foca o primeiro botão (o X do cabeçalho).
      dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    }
    if (!aberto && dialog.open) dialog.close()
  }, [aberto])

  return (
    <dialog
      ref={ref}
      aria-labelledby={idTitulo}
      onCancel={(evento) => {
        // Esc: quem fecha é o estado do React, não o navegador.
        evento.preventDefault()
        onFechar()
      }}
      className={
        'm-auto w-[calc(100%-2rem)] rounded-xl bg-white p-0 text-slate-800 shadow-xl backdrop:bg-slate-900/50 ' +
        (largo ? 'max-w-2xl' : 'max-w-lg')
      }
    >
      {aberto && (
        <>
          <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h2 id={idTitulo} className="text-base font-semibold text-primary">
              {titulo}
            </h2>
            <button
              type="button"
              onClick={onFechar}
              aria-label="Fechar"
              className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="size-5" aria-hidden />
            </button>
          </header>
          <div className="px-5 py-4">{children}</div>
        </>
      )}
    </dialog>
  )
}

/** Rodapé padrão dos modais (botões alinhados à direita). */
export function RodapeModal({ children }: { children: ReactNode }) {
  return <div className="mt-6 flex justify-end gap-2">{children}</div>
}
