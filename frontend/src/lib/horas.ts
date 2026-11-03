// Horas em centésimos inteiros (8.25 h = 825) para somar sem erro de ponto flutuante.
// Só vira texto com vírgula na exibição.

/** "8.25" (Decimal do backend, chega como texto) → 825. Texto inválido → NaN. */
export function paraCentesimos(valor: string | number): number {
  const partes = /^(\d+)(?:\.(\d+))?$/.exec(String(valor).trim())
  if (!partes) return Number.NaN
  const fracao = (partes[2] ?? '').padEnd(2, '0').slice(0, 2)
  return Number(partes[1]) * 100 + Number(fracao)
}

/** 4150 → "41,50 h" */
export function formatarHorasDecimal(centesimos: number): string {
  if (!Number.isFinite(centesimos)) return '—'
  const inteiro = Math.trunc(centesimos / 100).toLocaleString('pt-BR')
  const fracao = String(centesimos % 100).padStart(2, '0')
  return `${inteiro},${fracao} h`
}

/** 2490 → "41h30" */
export function formatarHorasMinutos(minutos: number | null): string {
  if (minutos === null || !Number.isFinite(minutos)) return '—'
  return `${Math.floor(minutos / 60)}h${String(minutos % 60).padStart(2, '0')}`
}

/** "08:00:00" → "08:00"; null → "—" */
export function formatarHora(hora: string | null): string {
  return hora ? hora.slice(0, 5) : '—'
}

/** "08:00" ou "08:00:00" → minutos desde 00:00. Vazio ou inválido → null. Segundos são ignorados, como no backend. */
export function horaEmMinutos(hora: string | null | undefined): number | null {
  if (!hora) return null
  const partes = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(hora)
  if (!partes) return null
  return Number(partes[1]) * 60 + Number(partes[2])
}

export interface Horarios {
  hora_entrada: string | null
  saida_almoco: string | null
  volta_almoco: string | null
  hora_saida: string | null
}

/**
 * Minutos trabalhados no dia (saída − entrada − almoço).
 * Devolve null se faltar horário ou se estiverem fora de ordem; quem valida de verdade é o backend.
 */
export function minutosTrabalhados(horarios: Horarios): number | null {
  const entrada = horaEmMinutos(horarios.hora_entrada)
  const saida = horaEmMinutos(horarios.hora_saida)
  const saidaAlmoco = horaEmMinutos(horarios.saida_almoco)
  const voltaAlmoco = horaEmMinutos(horarios.volta_almoco)
  if (entrada === null || saida === null) return null

  if (saidaAlmoco === null && voltaAlmoco === null) {
    return saida > entrada ? saida - entrada : null
  }
  if (saidaAlmoco === null || voltaAlmoco === null) return null
  if (!(entrada < saidaAlmoco && saidaAlmoco < voltaAlmoco && voltaAlmoco < saida)) return null
  return saida - entrada - (voltaAlmoco - saidaAlmoco)
}

/** Minutos → centésimos de hora, com o mesmo arredondamento do backend (ROUND_HALF_UP em 2 casas). */
export function minutosParaCentesimos(minutos: number): number {
  return Math.floor((minutos * 100 + 30) / 60)
}
