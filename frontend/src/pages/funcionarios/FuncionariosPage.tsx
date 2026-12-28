import { Pencil, Plus, UserCheck, UserX } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { CabecalhoPagina } from '../../components/layout/CabecalhoPagina'
import { BotaoIcone, Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { EstadoCarregando, EstadoErro, EstadoVazio } from '../../components/ui/Estados'
import { SeletorStatus, StatusBadge } from '../../components/ui/Status'
import { mensagemDeErro } from '../../lib/erros'
import { passaNoFiltro, type FiltroStatus } from '../../lib/status'
import { useDesativarFuncionario, useFuncionarios, useReativarFuncionario } from '../../services/funcionarios'
import { ROTULO_NIVEL, type Funcionario } from '../../types/api'
import { FuncionarioModal } from './FuncionarioModal'

const MENSAGEM_VAZIO: Record<FiltroStatus, string> = {
  ativos: 'Nenhum funcionário ativo.',
  inativos: 'Nenhum funcionário inativo.',
  todos: 'Nenhum funcionário cadastrado.',
}

export function FuncionariosPage() {
  const funcionarios = useFuncionarios()
  const desativar = useDesativarFuncionario()
  const reativar = useReativarFuncionario()

  const [filtro, setFiltro] = useState<FiltroStatus>('ativos')
  const [modalAberto, setModalAberto] = useState(false)
  const [emEdicao, setEmEdicao] = useState<Funcionario | null>(null)
  const [paraDesativar, setParaDesativar] = useState<Funcionario | null>(null)
  const [paraReativar, setParaReativar] = useState<Funcionario | null>(null)

  const lista = useMemo(
    () => (funcionarios.data ?? []).filter((f) => passaNoFiltro(f, filtro)),
    [funcionarios.data, filtro],
  )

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

  async function confirmarReativacao() {
    if (!paraReativar) return
    try {
      await reativar.mutateAsync(paraReativar.id)
      toast.success(`Funcionário reativado: ${paraReativar.nome}.`)
      setParaReativar(null)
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
                    {funcionario.ativo ? (
                      <BotaoIcone
                        rotulo={`Desativar ${funcionario.nome}`}
                        perigo
                        icone={<UserX className="size-4" aria-hidden />}
                        onClick={() => setParaDesativar(funcionario)}
                      />
                    ) : (
                      <BotaoIcone
                        rotulo={`Reativar ${funcionario.nome}`}
                        icone={<UserCheck className="size-4" aria-hidden />}
                        onClick={() => setParaReativar(funcionario)}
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

      <SeletorStatus filtro={filtro} onMudar={setFiltro} itens={funcionarios.data} />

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
              Não será possível lançar novos apontamentos para essa pessoa, e o acesso dela ao sistema também é
              desativado. Os apontamentos já registrados continuam salvos. Dá para reativar depois, no filtro Inativos.
            </p>
          </>
        }
        textoConfirmar="Desativar"
        carregando={desativar.isPending}
        onConfirmar={confirmarDesativacao}
        onCancelar={() => setParaDesativar(null)}
      />

      <ConfirmDialog
        aberto={paraReativar !== null}
        titulo="Reativar funcionário"
        mensagem={
          <>
            <p>
              Reativar <strong className="text-slate-800">{paraReativar?.nome}</strong>?
            </p>
            <p className="mt-2">
              A pessoa volta a poder ter horas lançadas. Se ela tinha acesso ao sistema, reative-o também na tela
              Usuários.
            </p>
          </>
        }
        textoConfirmar="Reativar"
        variante="primario"
        carregando={reativar.isPending}
        onConfirmar={confirmarReativacao}
        onCancelar={() => setParaReativar(null)}
      />
    </>
  )
}
