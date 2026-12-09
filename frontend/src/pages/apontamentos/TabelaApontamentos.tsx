import { Pencil, Trash2 } from 'lucide-react'
import { BotaoIcone } from '../../components/ui/Button'
import { diaDaSemana, formatarData } from '../../lib/datas'
import {
  formatarHora,
  formatarHorasDecimal,
  formatarHorasMinutos,
  minutosTrabalhados,
  paraCentesimos,
} from '../../lib/horas'
import type { Apontamento } from '../../types/api'

export interface Totais {
  /** Soma dos total_horas do backend, em centésimos inteiros. */
  centesimos: number
  /** Soma exata dos minutos trabalhados, calculada a partir dos horários. */
  minutos: number
}

interface TabelaApontamentosProps {
  linhas: Apontamento[]
  nomeDe: (funcionarioId: string) => string
  totais: Totais
  rotuloTotal: string
  descricaoPeriodo: string
  atualizando: boolean
  onEditar: (apontamento: Apontamento) => void
  onExcluir: (apontamento: Apontamento) => void
}

const th = 'px-4 py-3 whitespace-nowrap'

export function TabelaApontamentos({
  linhas,
  nomeDe,
  totais,
  rotuloTotal,
  descricaoPeriodo,
  atualizando,
  onEditar,
  onExcluir,
}: TabelaApontamentosProps) {
  return (
    <div aria-busy={atualizando} className={'overflow-x-auto transition-opacity ' + (atualizando ? 'opacity-60' : '')}>
      <table className="w-full min-w-[60rem] text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase">
          <tr>
            <th scope="col" className={th}>Funcionário</th>
            <th scope="col" className={th}>Data</th>
            <th scope="col" className={th}>Entrada</th>
            <th scope="col" className={th}>Saída almoço</th>
            <th scope="col" className={th}>Volta almoço</th>
            <th scope="col" className={th}>Saída</th>
            <th scope="col" className={`${th} text-right`}>Total</th>
            <th scope="col" className={`${th} text-right`}>Ações</th>
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100">
          {linhas.map((apontamento) => {
            const nome = nomeDe(apontamento.funcionario_id)
            const data = formatarData(apontamento.data)
            const semAlmoco = apontamento.saida_almoco === null && apontamento.volta_almoco === null
            return (
              <tr key={apontamento.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-medium text-slate-800">{nome}</td>
                <td className="px-4 py-3">
                  <div className="tabular-nums text-slate-800">{data}</div>
                  <div className="text-xs text-slate-500 capitalize">{diaDaSemana(apontamento.data)}</div>
                </td>
                <td className="px-4 py-3 tabular-nums">{formatarHora(apontamento.hora_entrada)}</td>
                {semAlmoco ? (
                  <td colSpan={2} className="px-4 py-3 text-center">
                    <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent-hover">
                      sem almoço
                    </span>
                  </td>
                ) : (
                  <>
                    <td className="px-4 py-3 tabular-nums">{formatarHora(apontamento.saida_almoco)}</td>
                    <td className="px-4 py-3 tabular-nums">{formatarHora(apontamento.volta_almoco)}</td>
                  </>
                )}
                <td className="px-4 py-3 tabular-nums">{formatarHora(apontamento.hora_saida)}</td>
                <td className="px-4 py-3 text-right tabular-nums">
                  <div className="font-semibold text-slate-800">
                    {formatarHorasDecimal(paraCentesimos(apontamento.total_horas))}
                  </div>
                  <div className="text-xs text-slate-500">{formatarHorasMinutos(minutosTrabalhados(apontamento))}</div>
                </td>
                <td className="px-4 py-2">
                  <div className="flex justify-end gap-1">
                    <BotaoIcone
                      rotulo={`Editar apontamento de ${nome} em ${data}`}
                      icone={<Pencil className="size-4" aria-hidden />}
                      onClick={() => onEditar(apontamento)}
                    />
                    <BotaoIcone
                      rotulo={`Excluir apontamento de ${nome} em ${data}`}
                      perigo
                      icone={<Trash2 className="size-4" aria-hidden />}
                      onClick={() => onExcluir(apontamento)}
                    />
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>

        <tfoot className="border-t-2 border-primary/15 bg-primary-soft">
          <tr>
            <td colSpan={6} className="px-4 py-4 text-sm text-slate-600">
              <span className="font-semibold text-slate-800">
                {linhas.length === 1 ? '1 apontamento' : `${linhas.length} apontamentos`}
              </span>
              <span className="mx-2 text-slate-400">·</span>
              {descricaoPeriodo}
            </td>
            <td className="px-4 py-4 text-right whitespace-nowrap">
              <div className="text-xs font-medium tracking-wide text-slate-500 uppercase">{rotuloTotal}</div>
              <div className="text-xl font-bold text-primary tabular-nums">{formatarHorasDecimal(totais.centesimos)}</div>
              <div className="text-sm font-medium text-slate-600 tabular-nums">{formatarHorasMinutos(totais.minutos)}</div>
            </td>
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  )
}
