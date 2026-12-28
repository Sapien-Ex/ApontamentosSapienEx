import { Plus } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { CabecalhoPagina } from '../../components/layout/CabecalhoPagina'
import { useUsuario } from '../../components/sessao/usuarioContexto'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { EstadoCarregando, EstadoErro, EstadoVazio } from '../../components/ui/Estados'
import { descreverPeriodo, diaDaSemana, formatarData, periodoAtual } from '../../lib/datas'
import { mensagemDeErro } from '../../lib/erros'
import { formatarHorasDecimal, minutosTrabalhados, paraCentesimos } from '../../lib/horas'
import { useApontamentos, useExcluirApontamento } from '../../services/apontamentos'
import { useFuncionarios } from '../../services/funcionarios'
import type { Apontamento } from '../../types/api'
import { ApontamentoModal } from './ApontamentoModal'
import { FiltrosApontamentos, type FiltroTela } from './FiltrosApontamentos'
import { TabelaApontamentos, type Totais } from './TabelaApontamentos'

export function ApontamentosPage() {
  const usuario = useUsuario()
  const ehAdmin = usuario.papel === 'ADMIN'
  const [filtro, setFiltro] = useState<FiltroTela>(() => ({ funcionarioId: '', ...periodoAtual() }))
  // Datas ISO comparam certo como texto.
  const intervaloInvalido = filtro.inicio !== '' && filtro.fim !== '' && filtro.inicio > filtro.fim

  const funcionarios = useFuncionarios()
  const apontamentos = useApontamentos(
    { funcionario_id: filtro.funcionarioId, inicio: filtro.inicio, fim: filtro.fim },
    !intervaloInvalido,
  )
  const excluir = useExcluirApontamento()

  const [modalAberto, setModalAberto] = useState(false)
  const [emEdicao, setEmEdicao] = useState<Apontamento | null>(null)
  const [paraExcluir, setParaExcluir] = useState<Apontamento | null>(null)

  const listaFuncionarios = useMemo(() => funcionarios.data ?? [], [funcionarios.data])
  const nomes = useMemo(() => new Map(listaFuncionarios.map((f) => [f.id, f.nome])), [listaFuncionarios])
  const nomeDe = useCallback((id: string) => nomes.get(id) ?? 'Funcionário não encontrado', [nomes])

  // O backend já ordena por data; com "Todos", desempata pelo nome.
  const linhas = useMemo(
    () =>
      [...(apontamentos.data ?? [])].sort(
        (a, b) => a.data.localeCompare(b.data) || nomeDe(a.funcionario_id).localeCompare(nomeDe(b.funcionario_id), 'pt-BR'),
      ),
    [apontamentos.data, nomeDe],
  )

  const totais = useMemo<Totais>(
    () => ({
      centesimos: linhas.reduce((soma, a) => soma + paraCentesimos(a.total_horas), 0),
      minutos: linhas.reduce((soma, a) => soma + (minutosTrabalhados(a) ?? 0), 0),
    }),
    [linhas],
  )

  const haFuncionarioAtivo = listaFuncionarios.some((f) => f.ativo)
  const funcionarioDoFiltro = listaFuncionarios.find((f) => f.id === filtro.funcionarioId)
  // O FUNCIONARIO só lança para si mesmo; o ADMIN começa com o funcionário do filtro.
  const doFiltro = funcionarioDoFiltro?.ativo ? funcionarioDoFiltro.id : undefined
  const funcionarioPadrao = ehAdmin ? doFiltro : (usuario.funcionario_id ?? undefined)

  function abrirNovo() {
    setEmEdicao(null)
    setModalAberto(true)
  }

  function abrirEdicao(apontamento: Apontamento) {
    setEmEdicao(apontamento)
    setModalAberto(true)
  }

  function aoSalvar(apontamento: Apontamento, acao: 'criado' | 'atualizado') {
    const texto = acao === 'criado' ? 'Apontamento lançado.' : 'Apontamento atualizado.'
    const visivel =
      (!filtro.funcionarioId || filtro.funcionarioId === apontamento.funcionario_id) &&
      (!filtro.inicio || apontamento.data >= filtro.inicio) &&
      (!filtro.fim || apontamento.data <= filtro.fim)
    toast.success(texto, {
      description: visivel
        ? undefined
        : `O apontamento de ${formatarData(apontamento.data)} está fora do filtro atual e não aparece na tabela.`,
    })
  }

  async function confirmarExclusao() {
    if (!paraExcluir) return
    try {
      await excluir.mutateAsync(paraExcluir.id)
      toast.success('Apontamento excluído.')
      setParaExcluir(null)
    } catch (erro) {
      toast.error(mensagemDeErro(erro))
    }
  }

  const botaoNovo = (
    <Button
      onClick={abrirNovo}
      disabled={funcionarios.isSuccess && !haFuncionarioAtivo}
      title={funcionarios.isSuccess && !haFuncionarioAtivo ? 'Cadastre um funcionário ativo primeiro.' : undefined}
    >
      <Plus className="size-4" aria-hidden />
      Novo apontamento
    </Button>
  )

  function conteudo() {
    if (intervaloInvalido) {
      return <EstadoVazio titulo="Período inválido" descricao="A data inicial precisa ser igual ou anterior à final." />
    }
    if (funcionarios.isError || apontamentos.isError) {
      return (
        <EstadoErro
          mensagem={mensagemDeErro(funcionarios.error ?? apontamentos.error)}
          onTentarNovamente={() => {
            void funcionarios.refetch()
            void apontamentos.refetch()
          }}
        />
      )
    }
    if (funcionarios.isPending || apontamentos.isPending) {
      return <EstadoCarregando texto="Carregando apontamentos..." />
    }
    if (linhas.length === 0) {
      const quem = funcionarioDoFiltro ? ` de ${funcionarioDoFiltro.nome}` : ''
      return (
        <EstadoVazio
          titulo={`Nenhum apontamento${quem} no período.`}
          descricao={`Período: ${descreverPeriodo(filtro.inicio, filtro.fim)}.`}
          acao={haFuncionarioAtivo ? botaoNovo : undefined}
        />
      )
    }
    return (
      <TabelaApontamentos
        linhas={linhas}
        nomeDe={nomeDe}
        totais={totais}
        rotuloTotal={filtro.funcionarioId || !ehAdmin ? 'Total do período' : 'Total do período (todos)'}
        descricaoPeriodo={descreverPeriodo(filtro.inicio, filtro.fim)}
        atualizando={apontamentos.isPlaceholderData}
        onEditar={abrirEdicao}
        onExcluir={setParaExcluir}
      />
    )
  }

  return (
    <>
      <CabecalhoPagina titulo="Apontamentos" descricao="Horas registradas por dia." acoes={botaoNovo} />

      <FiltrosApontamentos
        filtro={filtro}
        onChange={setFiltro}
        funcionarios={listaFuncionarios}
        mostrarFuncionario={ehAdmin}
        intervaloInvalido={intervaloInvalido}
      />

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">{conteudo()}</section>

      <ApontamentoModal
        aberto={modalAberto}
        apontamento={emEdicao}
        funcionarios={listaFuncionarios}
        funcionarioPadrao={funcionarioPadrao}
        onFechar={() => setModalAberto(false)}
        onSalvo={aoSalvar}
      />

      <ConfirmDialog
        aberto={paraExcluir !== null}
        titulo="Excluir apontamento"
        mensagem={
          paraExcluir && (
            <>
              <p>
                Excluir o apontamento de <strong className="text-slate-800">{nomeDe(paraExcluir.funcionario_id)}</strong>{' '}
                em <strong className="text-slate-800">{formatarData(paraExcluir.data)}</strong> (
                {diaDaSemana(paraExcluir.data)}), com{' '}
                {formatarHorasDecimal(paraCentesimos(paraExcluir.total_horas))}?
              </p>
              <p className="mt-2">Essa ação não pode ser desfeita.</p>
            </>
          )
        }
        textoConfirmar="Excluir"
        carregando={excluir.isPending}
        onConfirmar={confirmarExclusao}
        onCancelar={() => setParaExcluir(null)}
      />
    </>
  )
}
