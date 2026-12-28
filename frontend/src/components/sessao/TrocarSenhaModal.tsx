import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { mensagemDeErro } from '../../lib/erros'
import { useTrocarSenha } from '../../services/auth'
import { Button } from '../ui/Button'
import { AlertaErro, Campo } from '../ui/Campo'
import { classeCampo } from '../ui/estilos'
import { Modal, RodapeModal } from '../ui/Modal'

// "Nova igual à atual" e "atual errada" quem valida é o backend. A confirmação é só da tela.
const esquema = z
  .object({
    senha_atual: z.string().min(1, 'Informe a senha atual.'),
    senha_nova: z.string().min(8, 'Use pelo menos 8 caracteres.').max(128, 'Use no máximo 128 caracteres.'),
    confirmacao: z.string(),
  })
  .refine((v) => v.senha_nova === v.confirmacao, { path: ['confirmacao'], error: 'As senhas não conferem.' })

type Valores = z.infer<typeof esquema>

const CAMPOS = [
  { nome: 'senha_atual', rotulo: 'Senha atual', autoComplete: 'current-password' },
  { nome: 'senha_nova', rotulo: 'Nova senha', autoComplete: 'new-password' },
  { nome: 'confirmacao', rotulo: 'Repita a nova senha', autoComplete: 'new-password' },
] as const

export function TrocarSenhaModal({ aberto, onFechar }: { aberto: boolean; onFechar: () => void }) {
  return (
    <Modal aberto={aberto} titulo="Trocar senha" onFechar={onFechar}>
      <Formulario onFechar={onFechar} />
    </Modal>
  )
}

function Formulario({ onFechar }: { onFechar: () => void }) {
  const trocar = useTrocarSenha()
  const [erroApi, setErroApi] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Valores>({
    resolver: zodResolver(esquema),
    defaultValues: { senha_atual: '', senha_nova: '', confirmacao: '' },
  })

  const salvar = handleSubmit(async ({ senha_atual, senha_nova }) => {
    setErroApi(null)
    try {
      await trocar.mutateAsync({ senha_atual, senha_nova })
      toast.success('Senha trocada.')
      onFechar()
    } catch (erro) {
      setErroApi(mensagemDeErro(erro))
    }
  })

  return (
    <form onSubmit={salvar} noValidate className="space-y-4">
      <AlertaErro mensagem={erroApi} />
      {CAMPOS.map(({ nome, rotulo, autoComplete }, i) => (
        <Campo key={nome} rotulo={rotulo} htmlFor={`trocar-${nome}`} erro={errors[nome]?.message}>
          <input
            id={`trocar-${nome}`}
            type="password"
            data-autofocus={i === 0 ? true : undefined}
            autoComplete={autoComplete}
            aria-invalid={!!errors[nome]}
            className={classeCampo}
            {...register(nome)}
          />
        </Campo>
      ))}
      <RodapeModal>
        <Button variante="secundario" onClick={onFechar} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" carregando={isSubmitting}>
          Trocar senha
        </Button>
      </RodapeModal>
    </form>
  )
}
