import { describe, it, expect } from 'vitest'
import {
  validateDataRequestForm,
  canChangeDataRequestStatus,
  nextDataRequestStatuses,
} from './dataRequests'

describe('validateDataRequestForm', () => {
  it('CP-08 aceptación: tipo válido y detalle suficiente no tienen errores', () => {
    expect(validateDataRequestForm({ type: 'corrección', detail: 'Mi nombre está mal escrito.' })).toEqual({})
    expect(validateDataRequestForm({ type: 'eliminación', detail: 'Quiero que borren mis datos.' })).toEqual({})
  })

  it('CP-08 negativo: sin tipo marca error en tipo', () => {
    const errors = validateDataRequestForm({ type: '', detail: 'Mi nombre está mal escrito.' })
    expect(errors.type).toBe('Elige el tipo de solicitud')
    expect(errors.detail).toBeUndefined()
  })

  it('CP-08 negativo: tipo distinto de corrección o eliminación marca error', () => {
    const errors = validateDataRequestForm({ type: 'otro', detail: 'Mi nombre está mal escrito.' })
    expect(errors.type).toBe('Elige el tipo de solicitud')
  })

  it('CP-08 negativo: detalle vacío o muy corto marca error en detalle', () => {
    expect(validateDataRequestForm({ type: 'corrección', detail: '' }).detail).toBe(
      'Describe qué dato quieres corregir o eliminar'
    )
    expect(validateDataRequestForm({ type: 'corrección', detail: 'corto' }).detail).toBe(
      'Describe qué dato quieres corregir o eliminar'
    )
  })

  it('CP-08 negativo: detalle de más de 500 caracteres marca error', () => {
    const errors = validateDataRequestForm({ type: 'corrección', detail: 'a'.repeat(501) })
    expect(errors.detail).toBe('El detalle no debe pasar de 500 caracteres')
  })
})

describe('canChangeDataRequestStatus', () => {
  it('CP-09 aceptación: pendiente pasa a en revisión', () => {
    expect(canChangeDataRequestStatus('pendiente', 'en revisión')).toBe(true)
  })

  it('CP-09 aceptación: en revisión pasa a resuelta o rechazada', () => {
    expect(canChangeDataRequestStatus('en revisión', 'resuelta')).toBe(true)
    expect(canChangeDataRequestStatus('en revisión', 'rechazada')).toBe(true)
  })

  it('CP-09 negativo: no se puede saltar de pendiente a resuelta o rechazada', () => {
    expect(canChangeDataRequestStatus('pendiente', 'resuelta')).toBe(false)
    expect(canChangeDataRequestStatus('pendiente', 'rechazada')).toBe(false)
  })

  it('CP-09 negativo: resuelta y rechazada son estados finales', () => {
    expect(canChangeDataRequestStatus('resuelta', 'pendiente')).toBe(false)
    expect(canChangeDataRequestStatus('resuelta', 'en revisión')).toBe(false)
    expect(canChangeDataRequestStatus('rechazada', 'pendiente')).toBe(false)
    expect(canChangeDataRequestStatus('rechazada', 'en revisión')).toBe(false)
  })

  it('CP-09 negativo: no se puede quedar en el mismo estado', () => {
    expect(canChangeDataRequestStatus('pendiente', 'pendiente')).toBe(false)
    expect(canChangeDataRequestStatus('en revisión', 'en revisión')).toBe(false)
  })
})

describe('nextDataRequestStatuses', () => {
  it('CP-10 aceptación: devuelve los estados siguientes permitidos', () => {
    expect(nextDataRequestStatuses('pendiente')).toEqual(['en revisión'])
    expect(nextDataRequestStatuses('en revisión')).toEqual(['resuelta', 'rechazada'])
  })

  it('CP-10 negativo: los estados finales no tienen siguientes', () => {
    expect(nextDataRequestStatuses('resuelta')).toEqual([])
    expect(nextDataRequestStatuses('rechazada')).toEqual([])
  })
})
