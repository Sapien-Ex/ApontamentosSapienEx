import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '../../components/ui/Button'
import { AlertaErro, Campo } from '../../components/ui/Campo'
import { classeCampo } from '../../components/ui/estilos'
import { Modal, RodapeModal } from '../../components/ui/Modal'
import { paraISO } from '../../lib/datas'
import { mensagemDeErro } from '../../lib/erros'
import {
  formatarHorasDecimal,
  formatarHorasMinutos,
  minutosParaCentesimos,
  minutosTrabalhados,
} from '../../lib/horas'
import { useAtualizarApontamento, useCriarApontamento } from '../../services/apontamentos'
import type { Apontamento, ApontamentoUpdate, Funcionario } from '../../types/api'

// O front só exige os campos obrigatórios. Ordem dos horários e almoço incompleto
// quem valida é o backend, e a mensagem dele aparece no modal.
const esquema = z.object({
  funcionario_id: z.string().min(1, 'Selecione o funcionário.'),
  data: z.string().min(1, 'Informe a data.'),
  hora_entrada: z.string().min(1, 'Informe a entrada.'),
  saida_almoco: z.string().optional(),
  volta_almoco: z.string().optional(),
  hora_saida: z.string().min(1, 'Informe a saída.'),
  sem_almoco: z.boolean(),
})

type Valores = z.infer<typeof esquema>

/** "12:00:00" → "12:00"; null continua null. É o formato do input type="time". */
function horaCurta(hora: string | null): string | null {
  return hora ? hora.slice(0, 5) : null
}

function valoresIniciais(apontamento: Apontamento | null, funcionarioPadrao: string | undefined): Valores {
  if (apontamento) {
    return {
      funcionario_id: apontamento.funcionario_id,
      data: apontamento.data,
      hora_entrada: horaCurta(apontamento.hora_entrada) ?? '',
      saida_almoco: horaCurta(apontamento.saida_almoco) ?? '',
      volta_almoco: horaCurta(apontamento.volta_almoco) ?? '',
      hora_saida: horaCurta(apontamento.hora_saida) ?? '',
      sem_almoco: apontamento.saida_almoco === null && apontamento.volta_almoco === null,
    }
  }
  // Jornada padrão já preenchida para agilizar o lançamento.
  return {
    funcionario_id: funcionarioPadrao ?? '',
    data: paraISO(new Date()),
    hora_entrada: '08:00',
    saida_almoco: '12:00',
    volta_almoco: '13:00',
    hora_saida: '17:00',
    sem_almoco: false,
  }
}

interface ApontamentoModalProps {
  aberto: boolean
  /** null = novo apontamento */
  apontamento: Apontamento | null
  funcionarios: Funcionario[]
  /** Funcionário já selecionado ao abrir um novo apontamento (o do filtro, se estiver ativo). */
  funcionarioPadrao?: string
  onFechar: () => void
  onSalvo: (apontamento: Apontamento, acao: 'criado' | 'atualizado') => void
}

export function ApontamentoModal({ aberto, apontamento, onFechar, ...resto }: ApontamentoModalProps) {
  return (
    <Modal aberto={aberto} titulo={apontamento ? 'Editar apontamento' : 'Novo apontamento'} onFechar={onFechar} largo>
      <Formulario apontamento={apontamento} onFechar={onFechar} {...resto} />
    </Modal>
  )
}

function Formulario({
  apontamento,
  funcionarios,
  funcionarioPadrao,
  onFechar,
  onSalvo,
}: Omit<ApontamentoModalProps, 'aberto'>) {
  const criar = useCriarApontamento()
  const atualizar = useAtualizarApontamento()
  const [erroApi, setErroApi] = useState<string | null>(null)
  // Calculado uma vez por abertura do modal (usa a data de hoje).
  const [iniciais] = useState(() => valoresIniciais(apontamento, funcionarioPadrao))

  const {
    register,
    handleSubmit,
    control,
    setValue,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<Valores>({
    resolver: zodResolver(esquema),
    defaultValues: iniciais,
  })

  const valores = useWatch({ control })
  const semAlmoco = valores.sem_almoco ?? false
  const minutos = minutosTrabalhados({
    hora_entrada: valores.hora_entrada || null,
    saida_almoco: semAlmoco ? null : valores.saida_almoco || null,
    volta_almoco: semAlmoco ? null : valores.volta_almoco || null,
    hora_saida: valores.hora_saida || null,
  })
  const horariosPreenchidos = Boolean(valores.hora_entrada && valores.hora_saida)

  // Só ativos podem receber apontamento. O selecionado continua na lista mesmo se for
  // desativado com o modal aberto (outra aba): assim o 422 do backend aparece na tela.
  const opcoesFuncionario = funcionarios.filter((f) => f.ativo || f.id === valores.funcionario_id)
  const nomeEmEdicao = apontamento
    ? (funcionarios.find((f) => f.id === apontamento.funcionario_id)?.nome ?? 'Funcionário não encontrado')
    : ''

  const salvar = handleSubmit(async (dados) => {
    setErroApi(null)
    // Campo de almoço vazio vai como null, nunca como "".
    const saidaAlmoco = dados.sem_almoco ? null : dados.saida_almoco || null
    const voltaAlmoco = dados.sem_almoco ? null : dados.volta_almoco || null

    try {
      if (!apontamento) {
        const criado = await criar.mutateAsync({
          funcionario_id: dados.funcionario_id,
          data: dados.data,
          hora_entrada: dados.hora_entrada,
          saida_almoco: saidaAlmoco,
          volta_almoco: voltaAlmoco,
          hora_saida: dados.hora_saida,
        })
        onSalvo(criado, 'criado')
        onFechar()
        return
      }

      // PATCH só com o que mudou. Tirar o almoço = enviar os dois como null.
      const alterados: ApontamentoUpdate = {}
      if (dados.data !== apontamento.data) alterados.data = dados.data
      if (dados.hora_entrada !== horaCurta(apontamento.hora_entrada)) alterados.hora_entrada = dados.hora_entrada
      if (saidaAlmoco !== horaCurta(apontamento.saida_almoco)) alterados.saida_almoco = saidaAlmoco
      if (voltaAlmoco !== horaCurta(apontamento.volta_almoco)) alterados.volta_almoco = voltaAlmoco
      if (dados.hora_saida !== horaCurta(apontamento.hora_saida)) alterados.hora_saida = dados.hora_saida

      if (Object.keys(alterados).length === 0) {
        toast.info('Nenhuma alteração para salvar.')
        onFechar()
        return
      }
      const atualizado = await atualizar.mutateAsync({ id: apontamento.id, dados: alterados })
      onSalvo(atualizado, 'atualizado')
      onFechar()
    } catch (erro) {
      setErroApi(mensagemDeErro(erro))
    }
  })

  return (
    <form onSubmit={salvar} noValidate className="space-y-4">
      <AlertaErro mensagem={erroApi} />

      <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
        {apontamento ? (
          <Campo rotulo="Funcionário" htmlFor="apontamento-funcionario">
            <input id="apontamento-funcionario" value={nomeEmEdicao} disabled className={classeCampo} />
          </Campo>
        ) : (
          <Campo rotulo="Funcionário" htmlFor="apontamento-funcionario" erro={errors.funcionario_id?.message}>
            <select
              id="apontamento-funcionario"
              data-autofocus
              aria-invalid={!!errors.funcionario_id}
              className={classeCampo}
              {...register('funcionario_id')}
            >
              <option value="">{opcoesFuncionario.length ? 'Selecione...' : 'Nenhum funcionário ativo'}</option>
              {opcoesFuncionario.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nome}
                  {f.ativo ? '' : ' (inativo)'}
                </option>
              ))}
            </select>
          </Campo>
        )}

        <Campo rotulo="Data" htmlFor="apontamento-data" erro={errors.data?.message}>
          <input
            id="apontamento-data"
            type="date"
            data-autofocus={apontamento ? true : undefined}
            aria-invalid={!!errors.data}
            className={classeCampo}
            {...register('data')}
          />
        </Campo>
      </div>

      <fieldset>
        <legend className="sr-only">Horários</legend>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Campo rotulo="Entrada" htmlFor="apontamento-entrada" erro={errors.hora_entrada?.message}>
            <input
              id="apontamento-entrada"
              type="time"
              aria-invalid={!!errors.hora_entrada}
              className={classeCampo}
              {...register('hora_entrada')}
            />
          </Campo>
          <Campo rotulo="Saída almoço" htmlFor="apontamento-saida-almoco">
            <input
              id="apontamento-saida-almoco"
              type="time"
              disabled={semAlmoco}
              className={classeCampo}
              {...register('saida_almoco')}
            />
          </Campo>
          <Campo rotulo="Volta almoço" htmlFor="apontamento-volta-almoco">
            <input
              id="apontamento-volta-almoco"
              type="time"
              disabled={semAlmoco}
              className={classeCampo}
              {...register('volta_almoco')}
            />
          </Campo>
          <Campo rotulo="Saída" htmlFor="apontamento-saida" erro={errors.hora_saida?.message}>
            <input
              id="apontamento-saida"
              type="time"
              aria-invalid={!!errors.hora_saida}
              className={classeCampo}
              {...register('hora_saida')}
            />
          </Campo>
        </div>

        <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            className="size-4 rounded border-slate-300"
            {...register('sem_almoco', {
              onChange: (evento: { target: { checked: boolean } }) => {
                if (evento.target.checked) {
                  setValue('saida_almoco', '')
                  setValue('volta_almoco', '')
                  clearErrors(['saida_almoco', 'volta_almoco'])
                }
              },
            })}
          />
          Sem almoço
        </label>
      </fieldset>

      <div
        aria-live="polite"
        className="flex items-center justify-between rounded-lg border border-primary/10 bg-primary-soft px-4 py-3"
      >
        <span className="text-sm text-slate-600">Total do dia</span>
        <span className="text-lg font-semibold text-primary tabular-nums">
          {minutos === null
            ? '—'
            : `${formatarHorasDecimal(minutosParaCentesimos(minutos))} · ${formatarHorasMinutos(minutos)}`}
        </span>
      </div>
      {minutos === null && horariosPreenchidos && (
        <p className="-mt-2 text-xs text-slate-500">
          A prévia aparece quando os horários estão em ordem: entrada, saída do almoço, volta do almoço e saída.
        </p>
      )}

      <RodapeModal>
        <Button variante="secundario" onClick={onFechar} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" carregando={isSubmitting}>
          {apontamento ? 'Salvar alterações' : 'Lançar apontamento'}
        </Button>
      </RodapeModal>
    </form>
  )
}
