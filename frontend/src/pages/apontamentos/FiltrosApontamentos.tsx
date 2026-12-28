import { useState } from 'react'
import { Campo } from '../../components/ui/Campo'
import { classeCampo } from '../../components/ui/estilos'
import {
  periodoAtual,
  periodoHoje,
  periodoMes,
  periodoSemana,
  rotuloPeriodo,
  type Periodo,
} from '../../lib/datas'
import type { Funcionario } from '../../types/api'

export interface FiltroTela {
  /** '' = todos */
  funcionarioId: string
  inicio: string
  fim: string
}

interface FiltrosApontamentosProps {
  filtro: FiltroTela
  onChange: (filtro: FiltroTela) => void
  funcionarios: Funcionario[]
  /** false para quem só vê os próprios apontamentos. */
  mostrarFuncionario: boolean
  intervaloInvalido: boolean
}

const ATALHOS: { rotulo: string; calcular: (hoje: Date) => Periodo; comRotulo?: boolean }[] = [
  { rotulo: 'Hoje', calcular: periodoHoje },
  { rotulo: 'Esta semana', calcular: periodoSemana },
  { rotulo: 'Este mês', calcular: periodoMes },
  { rotulo: 'Período atual', calcular: periodoAtual, comRotulo: true },
]

export function FiltrosApontamentos({
  filtro,
  onChange,
  funcionarios,
  mostrarFuncionario,
  intervaloInvalido,
}: FiltrosApontamentosProps) {
  // Data de referência para destacar o atalho ativo; o clique recalcula com a data do momento.
  const [hoje] = useState(() => new Date())

  return (
    <section aria-label="Filtros" className="mb-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-end gap-4">
        {mostrarFuncionario && (
          <Campo rotulo="Funcionário" htmlFor="filtro-funcionario" className="w-full sm:w-64">
            <select
              id="filtro-funcionario"
              value={filtro.funcionarioId}
              onChange={(e) => onChange({ ...filtro, funcionarioId: e.target.value })}
              className={classeCampo}
            >
              <option value="">Todos</option>
              {funcionarios.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nome}
                  {f.ativo ? '' : ' (inativo)'}
                </option>
              ))}
            </select>
          </Campo>
        )}

        <Campo rotulo="De" htmlFor="filtro-inicio">
          <input
            id="filtro-inicio"
            type="date"
            value={filtro.inicio}
            onChange={(e) => onChange({ ...filtro, inicio: e.target.value })}
            aria-invalid={intervaloInvalido}
            className={classeCampo}
          />
        </Campo>

        <Campo rotulo="Até" htmlFor="filtro-fim">
          <input
            id="filtro-fim"
            type="date"
            value={filtro.fim}
            onChange={(e) => onChange({ ...filtro, fim: e.target.value })}
            aria-invalid={intervaloInvalido}
            className={classeCampo}
          />
        </Campo>

        <div role="group" aria-label="Atalhos de período" className="flex flex-wrap gap-2">
          {ATALHOS.map(({ rotulo, calcular, comRotulo }) => {
            const periodo = calcular(hoje)
            const selecionado = periodo.inicio === filtro.inicio && periodo.fim === filtro.fim
            const detalhe = comRotulo ? rotuloPeriodo(periodo) : undefined
            return (
              <button
                key={rotulo}
                type="button"
                aria-pressed={selecionado}
                onClick={() => onChange({ ...filtro, ...calcular(new Date()) })}
                className={
                  'rounded-lg border px-3 py-2 text-sm font-medium transition ' +
                  (selecionado
                    ? 'border-primary bg-primary text-white shadow-sm'
                    : 'border-slate-300 bg-white text-slate-700 hover:border-primary/40 hover:bg-primary-soft')
                }
              >
                {rotulo}
                {detalhe && (
                  <span className={'ml-1.5 font-normal ' + (selecionado ? 'text-white/80' : 'text-slate-500')}>
                    · {detalhe}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {intervaloInvalido && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          A data inicial é depois da data final. Ajuste o período.
        </p>
      )}
    </section>
  )
}
