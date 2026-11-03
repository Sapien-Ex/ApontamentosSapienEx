import { Pencil, Plus, UserX } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { CabecalhoPagina } from '../../components/layout/CabecalhoPagina'
import { BotaoIcone, Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { EstadoCarregando, EstadoErro, EstadoVazio } from '../../components/ui/Estados'
import { mensagemDeErro } from '../../lib/erros'
import { useDesativarFuncionario, useFuncionarios } from '../../services/funcionarios'
import { ROTULO_NIVEL, type Funcionario } from '../../types/api'
import { FuncionarioModal } from './FuncionarioModal'

type FiltroStatus = 'ativos' | 'inativos' | 'todos'

const OPCOES_FILTRO: { valor: FiltroStatus; rotulo: string }[] = [
  { valor: 'ativos', rotulo: 'Ativos' },
  { valor: 'inativos', rotulo: 'Inativos' },
  { valor: 'todos', rotulo: 'Todos' },
]

const MENSAGEM_VAZIO: Record<FiltroStatus, string> = {
  ativos: 'Nenhum funcionário ativo.',
  inativos: 'Nenhum funcionário inativo.',
  todos: 'Nenhum funcionário cadastrado.',
}

function passaNoFiltro(funcionario: Funcionario, filtro: FiltroStatus) {
  if (filtro === 'ativos') return funcionario.ativo
  if (filtro === 'inativos') return !funcionario.ativo
  return true
}

export function FuncionariosPage() {
  const funcionarios = useFuncionarios()
  const desativar = useDesativarFuncionario()

  const [filtro, setFiltro] = useState<FiltroStatus>('ativos')
  const [modalAberto, setModalAberto] = useState(false)
  const [emEdicao, setEmEdicao] = useState<Funcionario | null>(null)
  const [paraDesativar, setParaDesativar] = useState<Funcionario | null>(null)

  const todos = useMemo(() => funcionarios.data ?? [], [funcionarios.data])
  const lista = useMemo(() => todos.filter((f) => passaNoFiltro(f, filtro)), [todos, filtro])

  function abrirNovo() {
    setEmEdicao(null)
    setModalAberto(true)
  }

  function abrirEdicao(funcionario: Funcionario) {
    setEmEdicao(funcionario)
    setModalAberto(true)
  }

  async function confirmarDesativacao() {
    if (!paraDesativar) return
    try {
      await desativar.mutateAsync(paraDesativar.id)
      toast.success(`Funcionário desativado: ${paraDesativar.nome}.`)
      setParaDesativar(null)
    } catch (erro) {
      toast.error(mensagemDeErro(erro))
    }
  }

  function conteudo() {
    if (funcionarios.isPending) return <EstadoCarregando texto="Carregando funcionários..." />
    if (funcionarios.isError) {
      return (
        <EstadoErro mensagem={mensagemDeErro(funcionarios.error)} onTentarNovamente={() => funcionarios.refetch()} />
      )
    }
    if (lista.length === 0) {
      return (
        <EstadoVazio
          titulo={MENSAGEM_VAZIO[filtro]}
          descricao={filtro === 'inativos' ? undefined : 'Cadastre o primeiro para começar a lançar horas.'}
          acao={
            filtro !== 'inativos' && (
              <Button onClick={abrirNovo}>
                <Plus className="size-4" aria-hidden />
                Novo funcionário
              </Button>
            )
          }
        />
      )
    }
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase">
            <tr>
              <th scope="col" className="px-4 py-3">Nome</th>
              <th scope="col" className="px-4 py-3">Nível</th>
              <th scope="col" className="px-4 py-3">Status</th>
              <th scope="col" className="px-4 py-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {lista.map((funcionario) => (
              <tr key={funcionario.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-medium text-slate-800">{funcionario.nome}</td>
                <td className="px-4 py-3 text-slate-600">{ROTULO_NIVEL[funcionario.nivel]}</td>
                <td className="px-4 py-3">
                  <StatusBadge ativo={funcionario.ativo} />
                </td>
                <td className="px-4 py-2">
                  <div className="flex justify-end gap-1">
                    <BotaoIcone
                      rotulo={`Editar ${funcionario.nome}`}
                      icone={<Pencil className="size-4" aria-hidden />}
                      onClick={() => abrirEdicao(funcionario)}
                    />
                    {funcionario.ativo && (
                      <BotaoIcone
                        rotulo={`Desativar ${funcionario.nome}`}
                        perigo
                        icone={<UserX className="size-4" aria-hidden />}
                        onClick={() => setParaDesativar(funcionario)}
                      />
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="border-t border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500">
          {lista.length === 1 ? '1 funcionário' : `${lista.length} funcionários`}
        </p>
      </div>
    )
  }

  return (
    <>
      <CabecalhoPagina
        titulo="Funcionários"
        descricao="Cadastro de quem registra horas."
        acoes={
          <Button onClick={abrirNovo}>
            <Plus className="size-4" aria-hidden />
            Novo funcionário
          </Button>
        }
      />

      <div role="radiogroup" aria-label="Filtrar por status" className="mb-4 inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-xs">
        {OPCOES_FILTRO.map((opcao) => {
          const selecionado = filtro === opcao.valor
          const quantidade = todos.filter((f) => passaNoFiltro(f, opcao.valor)).length
          return (
            <button
              key={opcao.valor}
              type="button"
              role="radio"
              aria-checked={selecionado}
              onClick={() => setFiltro(opcao.valor)}
              className={
                'rounded-md px-3 py-1.5 text-sm font-medium transition ' +
                (selecionado ? 'bg-primary text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100')
              }
            >
              {opcao.rotulo}
              {funcionarios.isSuccess && (
                <span className={'ml-1.5 text-xs ' + (selecionado ? 'text-white/80' : 'text-slate-400')}>{quantidade}</span>
              )}
            </button>
          )
        })}
      </div>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">{conteudo()}</section>

      <FuncionarioModal aberto={modalAberto} funcionario={emEdicao} onFechar={() => setModalAberto(false)} />

      <ConfirmDialog
        aberto={paraDesativar !== null}
        titulo="Desativar funcionário"
        mensagem={
          <>
            <p>
              Desativar <strong className="text-slate-800">{paraDesativar?.nome}</strong>?
            </p>
            <p className="mt-2">
              Não será possível lançar novos apontamentos para essa pessoa. Os apontamentos já registrados continuam
              salvos. Por enquanto, não há como reativar pela tela.
            </p>
          </>
        }
        textoConfirmar="Desativar"
        carregando={desativar.isPending}
        onConfirmar={confirmarDesativacao}
        onCancelar={() => setParaDesativar(null)}
      />
    </>
  )
}

function StatusBadge({ ativo }: { ativo: boolean }) {
  return ativo ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-600/20">
      <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />
      Ativo
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-500/20">
      <span className="size-1.5 rounded-full bg-slate-400" aria-hidden />
      Inativo
    </span>
  )
}
