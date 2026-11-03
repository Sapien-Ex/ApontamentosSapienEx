import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '../../components/ui/Button'
import { AlertaErro, Campo } from '../../components/ui/Campo'
import { classeCampo } from '../../components/ui/estilos'
import { Modal, RodapeModal } from '../../components/ui/Modal'
import { mensagemDeErro } from '../../lib/erros'
import { useAtualizarFuncionario, useCriarFuncionario } from '../../services/funcionarios'
import { NIVEIS, ROTULO_NIVEL, type Funcionario, type FuncionarioUpdate } from '../../types/api'

const esquema = z.object({
  nome: z.string().trim().min(1, 'Informe o nome.').max(150, 'Use no máximo 150 caracteres.'),
  nivel: z.enum(NIVEIS, { error: 'Selecione o nível.' }),
})

type Entrada = z.input<typeof esquema>
type Saida = z.output<typeof esquema>

interface FuncionarioModalProps {
  aberto: boolean
  /** null = novo funcionário */
  funcionario: Funcionario | null
  onFechar: () => void
}

export function FuncionarioModal({ aberto, funcionario, onFechar }: FuncionarioModalProps) {
  return (
    <Modal aberto={aberto} titulo={funcionario ? 'Editar funcionário' : 'Novo funcionário'} onFechar={onFechar}>
      <Formulario funcionario={funcionario} onFechar={onFechar} />
    </Modal>
  )
}

function Formulario({ funcionario, onFechar }: Omit<FuncionarioModalProps, 'aberto'>) {
  const criar = useCriarFuncionario()
  const atualizar = useAtualizarFuncionario()
  const [erroApi, setErroApi] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Entrada, unknown, Saida>({
    resolver: zodResolver(esquema),
    defaultValues: funcionario ? { nome: funcionario.nome, nivel: funcionario.nivel } : { nome: '' },
  })

  const salvar = handleSubmit(async (valores) => {
    setErroApi(null)
    try {
      if (funcionario) {
        // PATCH só com o que mudou.
        const alterados: FuncionarioUpdate = {}
        if (valores.nome !== funcionario.nome) alterados.nome = valores.nome
        if (valores.nivel !== funcionario.nivel) alterados.nivel = valores.nivel
        if (Object.keys(alterados).length === 0) {
          toast.info('Nenhuma alteração para salvar.')
          onFechar()
          return
        }
        await atualizar.mutateAsync({ id: funcionario.id, dados: alterados })
        toast.success('Funcionário atualizado.')
      } else {
        await criar.mutateAsync(valores)
        toast.success('Funcionário cadastrado.')
      }
      onFechar()
    } catch (erro) {
      setErroApi(mensagemDeErro(erro))
    }
  })

  return (
    <form onSubmit={salvar} noValidate className="space-y-4">
      <AlertaErro mensagem={erroApi} />

      <Campo rotulo="Nome" htmlFor="funcionario-nome" erro={errors.nome?.message}>
        <input
          id="funcionario-nome"
          data-autofocus
          autoComplete="off"
          maxLength={150}
          aria-invalid={!!errors.nome}
          className={classeCampo}
          {...register('nome')}
        />
      </Campo>

      <Campo rotulo="Nível" htmlFor="funcionario-nivel" erro={errors.nivel?.message}>
        <select
          id="funcionario-nivel"
          aria-invalid={!!errors.nivel}
          className={classeCampo}
          {...register('nivel')}
        >
          <option value="">Selecione...</option>
          {NIVEIS.map((nivel) => (
            <option key={nivel} value={nivel}>
              {ROTULO_NIVEL[nivel]}
            </option>
          ))}
        </select>
      </Campo>

      <RodapeModal>
        <Button variante="secundario" onClick={onFechar} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" carregando={isSubmitting}>
          {funcionario ? 'Salvar alterações' : 'Cadastrar'}
        </Button>
      </RodapeModal>
    </form>
  )
}
