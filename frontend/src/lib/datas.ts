// Datas trafegam como texto "YYYY-MM-DD". Nunca use new Date("YYYY-MM-DD"): o JS lê como
// meia-noite UTC e, no Brasil (UTC-3), mostra o dia anterior. Aqui todo Date é criado com
// ano, mês e dia locais.

export interface Periodo {
  inicio: string
  fim: string
}

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const DIAS_DA_SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

/** Date local → "YYYY-MM-DD". */
export function paraISO(data: Date): string {
  const mes = String(data.getMonth() + 1).padStart(2, '0')
  const dia = String(data.getDate()).padStart(2, '0')
  return `${data.getFullYear()}-${mes}-${dia}`
}

/** "YYYY-MM-DD" → Date à meia-noite local. */
export function deISO(iso: string): Date {
  const [ano, mes, dia] = iso.split('-').map(Number)
  return new Date(ano, mes - 1, dia)
}

/** "2026-11-10" → "10/11/2026" */
export function formatarData(iso: string): string {
  const [ano, mes, dia] = iso.split('-')
  return `${dia}/${mes}/${ano}`
}

/** "2026-11-10" → "terça" */
export function diaDaSemana(iso: string): string {
  return DIAS_DA_SEMANA[deISO(iso).getDay()]
}

function periodo(inicio: Date, fim: Date): Periodo {
  return { inicio: paraISO(inicio), fim: paraISO(fim) }
}

export function periodoHoje(hoje = new Date()): Periodo {
  return periodo(hoje, hoje)
}

/** Segunda a domingo da semana de hoje. */
export function periodoSemana(hoje = new Date()): Periodo {
  const diasDesdeSegunda = (hoje.getDay() + 6) % 7
  const ano = hoje.getFullYear()
  const mes = hoje.getMonth()
  const segunda = hoje.getDate() - diasDesdeSegunda
  return periodo(new Date(ano, mes, segunda), new Date(ano, mes, segunda + 6))
}

export function periodoMes(hoje = new Date()): Periodo {
  const ano = hoje.getFullYear()
  const mes = hoje.getMonth()
  // Dia 0 do mês seguinte = último dia deste mês.
  return periodo(new Date(ano, mes, 1), new Date(ano, mes + 1, 0))
}

/**
 * Período de apontamento: do dia 20 ao dia 19.
 * A partir do dia 20, vai do dia 20 deste mês ao dia 19 do próximo;
 * antes disso, do dia 20 do mês anterior ao dia 19 deste mês.
 */
export function periodoAtual(hoje = new Date()): Periodo {
  const ano = hoje.getFullYear()
  const mesInicio = hoje.getDate() >= 20 ? hoje.getMonth() : hoje.getMonth() - 1
  // O Date ajusta mês -1 e mês 12 para o ano anterior/seguinte.
  return periodo(new Date(ano, mesInicio, 20), new Date(ano, mesInicio + 1, 19))
}

/** Texto do filtro de datas; início ou fim vazios significam "sem limite". */
export function descreverPeriodo(inicio: string, fim: string): string {
  if (inicio && fim) {
    return inicio === fim ? formatarData(inicio) : `${formatarData(inicio)} a ${formatarData(fim)}`
  }
  if (inicio) return `a partir de ${formatarData(inicio)}`
  if (fim) return `até ${formatarData(fim)}`
  return 'todo o histórico'
}

/** { 2026-10-20, 2026-11-19 } → "out-nov 2026"; virando o ano → "dez 2026-jan 2027". */
export function rotuloPeriodo({ inicio, fim }: Periodo): string {
  const de = deISO(inicio)
  const ate = deISO(fim)
  const mesDe = MESES_CURTOS[de.getMonth()]
  const mesAte = MESES_CURTOS[ate.getMonth()]
  if (de.getFullYear() === ate.getFullYear()) {
    return `${mesDe}-${mesAte} ${ate.getFullYear()}`
  }
  return `${mesDe} ${de.getFullYear()}-${mesAte} ${ate.getFullYear()}`
}
