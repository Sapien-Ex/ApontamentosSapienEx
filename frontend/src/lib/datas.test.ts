import { describe, expect, it } from 'vitest'
import {
  deISO,
  descreverPeriodo,
  diaDaSemana,
  formatarData,
  paraISO,
  periodoAtual,
  periodoHoje,
  periodoMes,
  periodoSemana,
  rotuloPeriodo,
} from './datas'

// Meses do Date começam em 0: new Date(2026, 10, 3) = 03/11/2026 (terça).
const dia = (ano: number, mes: number, d: number) => new Date(ano, mes - 1, d)

describe('conversão de datas', () => {
  it('converte Date local para ISO sem passar por UTC', () => {
    expect(paraISO(dia(2026, 11, 10))).toBe('2026-11-10')
    expect(paraISO(new Date(2026, 0, 1, 23, 59))).toBe('2026-01-01')
  })

  it('lê ISO como data local (não UTC)', () => {
    const data = deISO('2026-11-10')
    expect([data.getFullYear(), data.getMonth(), data.getDate()]).toEqual([2026, 10, 10])
  })

  it('formata e mostra o dia da semana', () => {
    expect(formatarData('2026-11-10')).toBe('10/11/2026')
    expect(diaDaSemana('2026-11-10')).toBe('terça')
    expect(diaDaSemana('2026-11-08')).toBe('domingo')
  })
})

describe('atalhos de período', () => {
  it('hoje', () => {
    expect(periodoHoje(dia(2026, 11, 3))).toEqual({ inicio: '2026-11-03', fim: '2026-11-03' })
  })

  it('semana vai de segunda a domingo', () => {
    const esperado = { inicio: '2026-11-02', fim: '2026-11-08' }
    expect(periodoSemana(dia(2026, 11, 2))).toEqual(esperado)
    expect(periodoSemana(dia(2026, 11, 3))).toEqual(esperado)
    expect(periodoSemana(dia(2026, 11, 8))).toEqual(esperado)
  })

  it('semana atravessando o mês', () => {
    expect(periodoSemana(dia(2026, 11, 1))).toEqual({ inicio: '2026-10-26', fim: '2026-11-01' })
  })

  it('mês, incluindo fevereiro bissexto', () => {
    expect(periodoMes(dia(2026, 11, 3))).toEqual({ inicio: '2026-11-01', fim: '2026-11-30' })
    expect(periodoMes(dia(2028, 2, 10))).toEqual({ inicio: '2028-02-01', fim: '2028-02-29' })
  })

  it('período atual antes do dia 20: 20 do mês anterior a 19 deste', () => {
    expect(periodoAtual(dia(2026, 11, 3))).toEqual({ inicio: '2026-10-20', fim: '2026-11-19' })
    expect(periodoAtual(dia(2026, 11, 19))).toEqual({ inicio: '2026-10-20', fim: '2026-11-19' })
  })

  it('período atual a partir do dia 20: 20 deste mês a 19 do próximo', () => {
    expect(periodoAtual(dia(2026, 11, 20))).toEqual({ inicio: '2026-11-20', fim: '2026-12-19' })
  })

  it('período atual virando o ano', () => {
    const esperado = { inicio: '2026-12-20', fim: '2027-01-19' }
    expect(periodoAtual(dia(2026, 12, 25))).toEqual(esperado)
    expect(periodoAtual(dia(2027, 1, 5))).toEqual(esperado)
  })

  it('descrição do filtro de datas', () => {
    expect(descreverPeriodo('2026-10-20', '2026-11-19')).toBe('20/10/2026 a 19/11/2026')
    expect(descreverPeriodo('2026-11-03', '2026-11-03')).toBe('03/11/2026')
    expect(descreverPeriodo('2026-11-03', '')).toBe('a partir de 03/11/2026')
    expect(descreverPeriodo('', '2026-11-03')).toBe('até 03/11/2026')
    expect(descreverPeriodo('', '')).toBe('todo o histórico')
  })

  it('rótulo do período', () => {
    expect(rotuloPeriodo({ inicio: '2026-10-20', fim: '2026-11-19' })).toBe('out-nov 2026')
    expect(rotuloPeriodo({ inicio: '2026-12-20', fim: '2027-01-19' })).toBe('dez 2026-jan 2027')
  })
})
