import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '../../components/ui/Button'
import { AlertaErro, Campo } from '../../components/ui/Campo'
import { classeCampo } from '../../components/ui/estilos'
import { Modal, RodapeModal } from '../../components/ui/Modal'
import { mensagemDeErro } from '../../lib/erros'
import { gerarSenha } from '../../lib/senha'
import { useCriarUsuario } from '../../services/usuarios'
import { PAPEIS, ROTULO_PAPEL, type Funcionario } from '../../types/api'
import { CampoSenhaProvisoria } from './CampoSenhaProvisoria'
import { esquemaSenha } from './esquemaSenha'

const esquema = z
  .object({
    papel: z.enum(PAPEIS),
    funcionario_id: z.string(),
    email: z.string().trim().pipe(z.email('Informe um e-mail válido.')),
    senha: esquemaSenha,
  })
  .refine((v) => v.papel === 'ADMIN' || v.funcionario_id !== '', {
    path: ['funcionario_id'],
    error: 'Selecione o funcionário.',
  })

type Entrada = z.input<typeof esquema>
type Saida = z.output<typeof esquema>

interface NovoUsuarioModalProps {
  aberto: boolean
  /** Funcionários ativos que ainda não têm acesso. */
  disponiveis: Funcionario[]
  onFechar: () => void
}

export function NovoUsuarioModal({ aberto, disponiveis, onFechar }: NovoUsuarioModalProps) {
  return (
    <Modal aberto={aberto} titulo="Novo acesso" onFechar={onFechar}>
      <Formulario disponiveis={disponiveis} onFechar={onFechar} />
    </Modal>
  )
}

function Formulario({ disponiveis, onFechar }: Omit<NovoUsuarioModalProps, 'aberto'>) {
  const criar = useCriarUsuario()
  const [erroApi, setErroApi] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<Entrada, unknown, Saida>({
    resolver: zodResolver(esquema),
    defaultValues: { papel: 'FUNCIONARIO', funcionario_id: '', email: '', senha: '' },
  })
  const ehAdmin = useWatch({ control, name: 'papel' }) === 'ADMIN'

  const salvar = handleSubmit(async (valores) => {
    setErroApi(null)
    try {
      const usuario = await criar.mutateAsync({ ...valores, funcionario_id: valores.funcionario_id || null })
      toast.success(`Acesso criado: ${usuario.email}.`)
      onFechar()
    } catch (erro) {
      setErroApi(mensagemDeErro(erro))
    }
  })

  return (
    <form onSubmit={salvar} noValidate className="space-y-4">
      <AlertaErro mensagem={erroApi} />

      <Campo rotulo="Papel" htmlFor="usuario-papel" erro={errors.papel?.message}>
        <select id="usuario-papel" className={classeCampo} {...register('papel')}>
          {PAPEIS.map((papel) => (
            <option key={papel} value={papel}>
              {ROTULO_PAPEL[papel]}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs text-slate-500">
          {ehAdmin
            ? 'Vê e altera os dados de todos, e gerencia os acessos.'
            : 'Vê e lança somente as próprias horas.'}
        </p>
      </Campo>

      <Campo
        rotulo={ehAdmin ? 'Funcionário (opcional)' : 'Funcionário'}
        htmlFor="usuario-funcionario"
        erro={errors.funcionario_id?.message}
      >
        <select
          id="usuario-funcionario"
          data-autofocus
          aria-invalid={!!errors.funcionario_id}
          className={classeCampo}
          {...register('funcionario_id')}
        >
          <option value="">{ehAdmin ? 'Nenhum' : 'Selecione...'}</option>
          {disponiveis.map((funcionario) => (
            <option key={funcionario.id} value={funcionario.id}>
              {funcionario.nome}
            </option>
          ))}
        </select>
        {disponiveis.length === 0 && (
          <p className="mt-1 text-xs text-slate-500">
            Todos os funcionários ativos já têm acesso. Para outra pessoa, cadastre-a antes em Funcionários.
          </p>
        )}
      </Campo>

      <Campo rotulo="E-mail" htmlFor="usuario-email" erro={errors.email?.message}>
        <input
          id="usuario-email"
          type="email"
          autoComplete="off"
          aria-invalid={!!errors.email}
          className={classeCampo}
          {...register('email')}
        />
      </Campo>

      <CampoSenhaProvisoria
        id="usuario-senha"
        rotulo="Senha provisória"
        erro={errors.senha?.message}
        registro={register('senha')}
        onGerar={() => setValue('senha', gerarSenha(), { shouldValidate: true })}
      />

      <RodapeModal>
        <Button variante="secundario" onClick={onFechar} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" carregando={isSubmitting}>
          Criar acesso
        </Button>
      </RodapeModal>
    </form>
  )
}
