import { describe, expect, it } from 'vitest'
import {
  formatarHora,
  formatarHorasDecimal,
  formatarHorasMinutos,
  minutosParaCentesimos,
  minutosTrabalhados,
  paraCentesimos,
} from './horas'

describe('paraCentesimos', () => {
  it('converte o Decimal em texto para inteiro', () => {
    expect(paraCentesimos('8.25')).toBe(825)
    expect(paraCentesimos('8.00')).toBe(800)
    expect(paraCentesimos('8')).toBe(800)
    expect(paraCentesimos('8.5')).toBe(850)
    expect(paraCentesimos('0.10')).toBe(10)
  })

  it('texto inválido vira NaN', () => {
    expect(paraCentesimos('abc')).toBeNaN()
    expect(paraCentesimos('')).toBeNaN()
  })

  it('soma sem erro de ponto flutuante', () => {
    const soma = ['0.10', '0.20', '8.33'].map(paraCentesimos).reduce((a, b) => a + b, 0)
    expect(soma).toBe(863)
    expect(formatarHorasDecimal(soma)).toBe('8,63 h')
  })
})

describe('formatação', () => {
  it('decimal com vírgula', () => {
    expect(formatarHorasDecimal(4150)).toBe('41,50 h')
    expect(formatarHorasDecimal(5)).toBe('0,05 h')
    expect(formatarHorasDecimal(123450)).toBe('1.234,50 h')
    expect(formatarHorasDecimal(Number.NaN)).toBe('—')
  })

  it('horas e minutos', () => {
    expect(formatarHorasMinutos(2490)).toBe('41h30')
    expect(formatarHorasMinutos(5)).toBe('0h05')
    expect(formatarHorasMinutos(null)).toBe('—')
  })

  it('horário', () => {
    expect(formatarHora('08:00:00')).toBe('08:00')
    expect(formatarHora(null)).toBe('—')
  })
})

describe('minutosTrabalhados', () => {
  it('com almoço', () => {
    expect(
      minutosTrabalhados({
        hora_entrada: '08:00',
        saida_almoco: '12:00',
        volta_almoco: '13:00',
        hora_saida: '17:15:00',
      }),
    ).toBe(495)
  })

  it('sem almoço', () => {
    expect(
      minutosTrabalhados({ hora_entrada: '08:00', saida_almoco: null, volta_almoco: null, hora_saida: '12:30' }),
    ).toBe(270)
  })

  it('fora de ordem ou incompleto devolve null', () => {
    expect(
      minutosTrabalhados({ hora_entrada: '09:00', saida_almoco: null, volta_almoco: null, hora_saida: '08:00' }),
    ).toBeNull()
    expect(
      minutosTrabalhados({ hora_entrada: '08:00', saida_almoco: '12:00', volta_almoco: null, hora_saida: '17:00' }),
    ).toBeNull()
    expect(
      minutosTrabalhados({ hora_entrada: '08:00', saida_almoco: '13:00', volta_almoco: '12:00', hora_saida: '17:00' }),
    ).toBeNull()
    expect(
      minutosTrabalhados({ hora_entrada: '', saida_almoco: null, volta_almoco: null, hora_saida: '17:00' }),
    ).toBeNull()
  })
})

describe('minutosParaCentesimos (mesmo arredondamento do backend)', () => {
  it.each([
    [480, 800],
    [495, 825],
    [500, 833],
    [20, 33],
    [40, 67],
  ])('%i min → %i', (minutos, centesimos) => {
    expect(minutosParaCentesimos(minutos)).toBe(centesimos)
  })
})
