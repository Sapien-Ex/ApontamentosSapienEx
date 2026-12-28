import { passaNoFiltro, type FiltroStatus } from '../../lib/status'

const OPCOES_FILTRO: { valor: FiltroStatus; rotulo: string }[] = [
  { valor: 'ativos', rotulo: 'Ativos' },
  { valor: 'inativos', rotulo: 'Inativos' },
  { valor: 'todos', rotulo: 'Todos' },
]

interface SeletorStatusProps {
  filtro: FiltroStatus
  onMudar: (filtro: FiltroStatus) => void
  /** Lista completa, para contar cada opção. undefined enquanto carrega. */
  itens: { ativo: boolean }[] | undefined
}

export function SeletorStatus({ filtro, onMudar, itens }: SeletorStatusProps) {
  return (
    <div role="group" aria-label="Filtrar por status" className="mb-4 inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-xs">
      {OPCOES_FILTRO.map((opcao) => {
        const selecionado = filtro === opcao.valor
        return (
          <button
            key={opcao.valor}
            type="button"
            aria-pressed={selecionado}
            onClick={() => onMudar(opcao.valor)}
            className={
              'rounded-md px-3 py-1.5 text-sm font-medium transition ' +
              (selecionado ? 'bg-primary text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100')
            }
          >
            {opcao.rotulo}
            {itens && (
              <span className={'ml-1.5 text-xs ' + (selecionado ? 'text-white/80' : 'text-slate-400')}>
                {itens.filter((item) => passaNoFiltro(item, opcao.valor)).length}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

export function StatusBadge({ ativo }: { ativo: boolean }) {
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
