import { KeyRound, Plus, ShieldCheck, ShieldOff, UserCheck, UserX } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { CabecalhoPagina } from '../../components/layout/CabecalhoPagina'
import { useUsuario } from '../../components/sessao/usuarioContexto'
import { BotaoIcone, Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { EstadoCarregando, EstadoErro, EstadoVazio } from '../../components/ui/Estados'
import { SeletorStatus, StatusBadge } from '../../components/ui/Status'
import { mensagemDeErro } from '../../lib/erros'
import { passaNoFiltro, type FiltroStatus } from '../../lib/status'
import { useFuncionarios } from '../../services/funcionarios'
import { useAtualizarUsuario, useUsuarios } from '../../services/usuarios'
import { ROTULO_PAPEL, type Usuario, type UsuarioUpdate } from '../../types/api'
import { NovoUsuarioModal } from './NovoUsuarioModal'
import { RedefinirSenhaModal } from './RedefinirSenhaModal'

type Acao = 'desativar' | 'reativar' | 'tornarAdmin' | 'tornarFuncionario'

// O que cada ação manda para a API e o que a confirmação explica.
const ACOES: Record<Acao, { titulo: string; explicacao: string; dados: UsuarioUpdate; feito: string }> = {
  desativar: {
    titulo: 'Desativar acesso',
    explicacao: 'A pessoa sai do sistema na hora e não consegue mais entrar. As horas lançadas continuam salvas.',
    dados: { ativo: false },
    feito: 'Acesso desativado',
  },
  reativar: {
    titulo: 'Reativar acesso',
    explicacao: 'A pessoa volta a entrar com a mesma senha de antes.',
    dados: { ativo: true },
    feito: 'Acesso reativado',
  },
  tornarAdmin: {
    titulo: 'Tornar administrador',
    explicacao: 'A pessoa passa a ver e alterar os dados de todos, e a gerenciar os acessos.',
    dados: { papel: 'ADMIN' },
    feito: 'Agora é administrador',
  },
  tornarFuncionario: {
    titulo: 'Tornar funcionário',
    explicacao: 'A pessoa passa a ver e lançar somente as próprias horas.',
    dados: { papel: 'FUNCIONARIO' },
    feito: 'Agora é funcionário',
  },
}

const MENSAGEM_VAZIO: Record<FiltroStatus, string> = {
  ativos: 'Nenhum acesso ativo.',
  inativos: 'Nenhum acesso inativo.',
  todos: 'Nenhum acesso cadastrado.',
}

const nomeDe = (usuario: Usuario) => usuario.funcionario_nome ?? usuario.email

export function UsuariosPage() {
  const eu = useUsuario()
  const usuarios = useUsuarios()
  const funcionarios = useFuncionarios()
  const atualizar = useAtualizarUsuario()

  const [filtro, setFiltro] = useState<FiltroStatus>('ativos')
  const [criando, setCriando] = useState(false)
  const [senhaDe, setSenhaDe] = useState<Usuario | null>(null)
  const [pendente, setPendente] = useState<{ acao: Acao; usuario: Usuario } | null>(null)

  const lista = useMemo(() => (usuarios.data ?? []).filter((u) => passaNoFiltro(u, filtro)), [usuarios.data, filtro])
  const disponiveis = useMemo(() => {
    const comAcesso = new Set(usuarios.data?.map((u) => u.funcionario_id))
    return (funcionarios.data ?? []).filter((f) => f.ativo && !comAcesso.has(f.id))
  }, [usuarios.data, funcionarios.data])

  async function confirmar() {
    if (!pendente) return
    const { acao, usuario } = pendente
    try {
      await atualizar.mutateAsync({ id: usuario.id, dados: ACOES[acao].dados })
      toast.success(`${ACOES[acao].feito}: ${nomeDe(usuario)}.`)
      setPendente(null)
    } catch (erro) {
      toast.error(mensagemDeErro(erro))
    }
  }

  function acoesDe(usuario: Usuario) {
    // Ninguém desativa nem rebaixa a si mesmo (a API também recusa). A própria senha se troca no cabeçalho.
    if (usuario.id === eu.id) return null
    const pedir = (acao: Acao) => () => setPendente({ acao, usuario })
    const nome = nomeDe(usuario)
    return (
      <>
        <BotaoIcone
          rotulo={`Redefinir senha de ${nome}`}
          icone={<KeyRound className="size-4" aria-hidden />}
          onClick={() => setSenhaDe(usuario)}
        />
        {usuario.papel === 'FUNCIONARIO' && (
          <BotaoIcone
            rotulo={`Tornar administrador: ${nome}`}
            icone={<ShieldCheck className="size-4" aria-hidden />}
            onClick={pedir('tornarAdmin')}
          />
        )}
        {/* Sem ligação com um funcionário, o acesso só pode ser de administrador. */}
        {usuario.papel === 'ADMIN' && usuario.funcionario_id && (
          <BotaoIcone
            rotulo={`Tornar funcionário: ${nome}`}
            icone={<ShieldOff className="size-4" aria-hidden />}
            onClick={pedir('tornarFuncionario')}
          />
        )}
        {usuario.ativo ? (
          <BotaoIcone
            rotulo={`Desativar acesso de ${nome}`}
            perigo
            icone={<UserX className="size-4" aria-hidden />}
            onClick={pedir('desativar')}
          />
        ) : (
          <BotaoIcone
            rotulo={`Reativar acesso de ${nome}`}
            icone={<UserCheck className="size-4" aria-hidden />}
            onClick={pedir('reativar')}
          />
        )}
      </>
    )
  }

  function conteudo() {
    // A lista de funcionários também é esperada: sem ela, "Novo acesso" diria que todos já têm acesso.
    if (usuarios.isPending || funcionarios.isPending) return <EstadoCarregando texto="Carregando acessos..." />
    const erro = usuarios.error ?? funcionarios.error
    if (erro) {
      return (
        <EstadoErro
          mensagem={mensagemDeErro(erro)}
          onTentarNovamente={() => {
            void usuarios.refetch()
            void funcionarios.refetch()
          }}
        />
      )
    }
    if (lista.length === 0) return <EstadoVazio titulo={MENSAGEM_VAZIO[filtro]} />
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase">
            <tr>
              <th scope="col" className="px-4 py-3">E-mail</th>
              <th scope="col" className="px-4 py-3">Funcionário</th>
              <th scope="col" className="px-4 py-3">Papel</th>
              <th scope="col" className="px-4 py-3">Status</th>
              <th scope="col" className="px-4 py-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {lista.map((usuario) => (
              <tr key={usuario.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-medium text-slate-800">
                  {usuario.email}
                  {usuario.id === eu.id && <span className="ml-2 text-xs font-normal text-slate-500">(você)</span>}
                </td>
                <td className="px-4 py-3 text-slate-600">{usuario.funcionario_nome ?? 'Sem vínculo'}</td>
                <td className="px-4 py-3 text-slate-600">{ROTULO_PAPEL[usuario.papel]}</td>
                <td className="px-4 py-3">
                  <StatusBadge ativo={usuario.ativo} />
                </td>
                <td className="px-4 py-2">
                  <div className="flex min-h-8 justify-end gap-1">{acoesDe(usuario)}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="border-t border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500">
          {lista.length === 1 ? '1 acesso' : `${lista.length} acessos`}
        </p>
      </div>
    )
  }

  const acao = pendente && ACOES[pendente.acao]

  return (
    <>
      <CabecalhoPagina
        titulo="Usuários"
        descricao="Quem pode entrar no sistema e o que cada um pode fazer."
        acoes={
          <Button onClick={() => setCriando(true)} disabled={!usuarios.isSuccess || !funcionarios.isSuccess}>
            <Plus className="size-4" aria-hidden />
            Novo acesso
          </Button>
        }
      />

      <SeletorStatus filtro={filtro} onMudar={setFiltro} itens={usuarios.data} />

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">{conteudo()}</section>

      <NovoUsuarioModal aberto={criando} disponiveis={disponiveis} onFechar={() => setCriando(false)} />
      <RedefinirSenhaModal usuario={senhaDe} onFechar={() => setSenhaDe(null)} />

      <ConfirmDialog
        aberto={pendente !== null}
        titulo={acao?.titulo ?? ''}
        mensagem={
          <>
            <p className="font-medium text-slate-800">{pendente && nomeDe(pendente.usuario)}</p>
            <p className="mt-2">{acao?.explicacao}</p>
          </>
        }
        textoConfirmar={acao?.titulo ?? ''}
        variante={pendente?.acao === 'desativar' ? 'perigo' : 'primario'}
        carregando={atualizar.isPending}
        onConfirmar={confirmar}
        onCancelar={() => setPendente(null)}
      />
    </>
  )
}
