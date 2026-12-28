import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '../../components/ui/Button'
import { AlertaErro } from '../../components/ui/Campo'
import { Modal, RodapeModal } from '../../components/ui/Modal'
import { mensagemDeErro } from '../../lib/erros'
import { gerarSenha } from '../../lib/senha'
import { useAtualizarUsuario } from '../../services/usuarios'
import type { Usuario } from '../../types/api'
import { CampoSenhaProvisoria } from './CampoSenhaProvisoria'
import { esquemaSenha } from './esquemaSenha'

const esquema = z.object({ senha: esquemaSenha })

type Valores = z.infer<typeof esquema>

interface RedefinirSenhaModalProps {
  /** null = fechado */
  usuario: Usuario | null
  onFechar: () => void
}

export function RedefinirSenhaModal({ usuario, onFechar }: RedefinirSenhaModalProps) {
  return (
    <Modal aberto={usuario !== null} titulo="Redefinir senha" onFechar={onFechar}>
      {usuario && <Formulario usuario={usuario} onFechar={onFechar} />}
    </Modal>
  )
}

function Formulario({ usuario, onFechar }: { usuario: Usuario; onFechar: () => void }) {
  const atualizar = useAtualizarUsuario()
  const [erroApi, setErroApi] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<Valores>({ resolver: zodResolver(esquema), defaultValues: { senha: '' } })

  const salvar = handleSubmit(async ({ senha }) => {
    setErroApi(null)
    try {
      await atualizar.mutateAsync({ id: usuario.id, dados: { senha } })
      toast.success(`Senha redefinida: ${usuario.email}.`)
      onFechar()
    } catch (erro) {
      setErroApi(mensagemDeErro(erro))
    }
  })

  return (
    <form onSubmit={salvar} noValidate className="space-y-4">
      <AlertaErro mensagem={erroApi} />
      <p className="text-sm text-slate-600">
        Acesso de <strong className="text-slate-800">{usuario.funcionario_nome ?? usuario.email}</strong>. A senha
        antiga deixa de funcionar.
      </p>
      <CampoSenhaProvisoria
        id="redefinir-senha"
        rotulo="Nova senha provisória"
        autoFoco
        erro={errors.senha?.message}
        registro={register('senha')}
        onGerar={() => setValue('senha', gerarSenha(), { shouldValidate: true })}
      />
      <RodapeModal>
        <Button variante="secundario" onClick={onFechar} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" carregando={isSubmitting}>
          Redefinir senha
        </Button>
      </RodapeModal>
    </form>
  )
}
