import { describe, it, expect } from 'vitest'
import { formatDateLabel, getWeekdaysInRange } from './dataStore'

describe('formatDateLabel', () => {
  it('CP-05 aceptación: formatea una fecha YYYY-MM-DD en español (día, mes corto, año)', () => {
    expect(formatDateLabel('2026-12-01')).toBe('1 dic 2026')
    expect(formatDateLabel('2026-11-30')).toBe('30 nov 2026')
  })

  it('CP-05 negativo: devuelve el valor tal cual cuando no es una fecha válida', () => {
    expect(formatDateLabel('sin-fecha')).toBe('sin-fecha')
    expect(formatDateLabel('')).toBe('')
  })
})

describe('getWeekdaysInRange', () => {
  it('CP-06 aceptación: devuelve solo lunes a viernes dentro del rango', () => {
    expect(getWeekdaysInRange('2026-11-30', '2026-12-04')).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
    ])
  })

  it('CP-06 negativo: excluye sábado y domingo del rango', () => {
    expect(getWeekdaysInRange('2026-12-04', '2026-12-07')).toEqual([
      '2026-12-04',
      '2026-12-07',
    ])
  })

  it('CP-06 negativo: devuelve lista vacía con fechas inválidas', () => {
    expect(getWeekdaysInRange('no-fecha', '2026-12-04')).toEqual([])
  })
})
