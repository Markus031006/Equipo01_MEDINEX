import { describe, it, expect } from 'vitest'
import {
  validateAccountRequestForm,
  canChangeAccountRequestStatus,
  nextAccountRequestStatuses,
} from './accountRequests'

const validInput = {
  nombre: 'Juan Pérez López',
  correo: 'juan.perez@correo.com',
  telefono: '2221234567',
  usuario: 'juan.perez',
  rol: 'Profesional',
}

describe('validateAccountRequestForm', () => {
  it('CP-23 aceptación: formulario válido no tiene errores', () => {
    expect(validateAccountRequestForm(validInput)).toEqual({})
    expect(
      validateAccountRequestForm({ ...validInput, rol: 'Recepción', usuario: 'recep.nueva' })
    ).toEqual({})
    expect(
      validateAccountRequestForm({ ...validInput, rol: 'Coordinación', usuario: 'coord.nueva' })
    ).toEqual({})
    expect(validateAccountRequestForm({ ...validInput, rol: 'TI', usuario: 'ti.nuevo' })).toEqual({})
  })

  it('CP-24 negativo: correo inválido marca error en correo', () => {
    const errors = validateAccountRequestForm({ ...validInput, correo: 'no-es-correo' })
    expect(errors.correo).toBe('Escribe un correo válido, por ejemplo nombre@correo.com.')
    expect(errors.nombre).toBeUndefined()
    expect(validateAccountRequestForm({ ...validInput, correo: '' }).correo).toBe(
      'Escribe un correo válido, por ejemplo nombre@correo.com.'
    )
  })

  it('CP-24 negativo: nombre o teléfono vacíos marcan error', () => {
    expect(validateAccountRequestForm({ ...validInput, nombre: '  ' }).nombre).toBe(
      'Escribe tu nombre completo'
    )
    expect(validateAccountRequestForm({ ...validInput, telefono: '' }).telefono).toBe(
      'Escribe tu número de teléfono'
    )
  })

  it('CP-24 negativo: usuario vacío o con caracteres no permitidos marca error', () => {
    expect(validateAccountRequestForm({ ...validInput, usuario: '' }).usuario).toBe(
      'Este campo es obligatorio'
    )
    expect(validateAccountRequestForm({ ...validInput, usuario: 'ab' }).usuario).toBe(
      'Usa de 3 a 40 caracteres: minúsculas, números, punto o guion bajo.'
    )
    expect(validateAccountRequestForm({ ...validInput, usuario: 'Juan!' }).usuario).toBe(
      'Usa de 3 a 40 caracteres: minúsculas, números, punto o guion bajo.'
    )
  })

  it('CP-25 negativo: rol Paciente no necesita aprobación y no es válido en la solicitud', () => {
    const errors = validateAccountRequestForm({ ...validInput, rol: 'Paciente' })
    expect(errors.rol).toBe('Elige un rol de personal: Recepción, Profesional, Coordinación o TI')
  })

  it('CP-25 negativo: rol Administrador no se puede pedir en una solicitud', () => {
    const errors = validateAccountRequestForm({ ...validInput, rol: 'Administrador' })
    expect(errors.rol).toBe('Elige un rol de personal: Recepción, Profesional, Coordinación o TI')
  })

  it('CP-25 negativo: rol vacío o inventado marca error', () => {
    expect(validateAccountRequestForm({ ...validInput, rol: '' }).rol).toBe(
      'Elige un rol de personal: Recepción, Profesional, Coordinación o TI'
    )
    expect(validateAccountRequestForm({ ...validInput, rol: 'Doctor' }).rol).toBe(
      'Elige un rol de personal: Recepción, Profesional, Coordinación o TI'
    )
  })
})

describe('canChangeAccountRequestStatus', () => {
  it('CP-25 aceptación: pendiente pasa a aprobada o rechazada', () => {
    expect(canChangeAccountRequestStatus('pendiente', 'aprobada')).toBe(true)
    expect(canChangeAccountRequestStatus('pendiente', 'rechazada')).toBe(true)
  })

  it('CP-25 negativo: aprobada y rechazada son estados finales', () => {
    expect(canChangeAccountRequestStatus('aprobada', 'pendiente')).toBe(false)
    expect(canChangeAccountRequestStatus('aprobada', 'rechazada')).toBe(false)
    expect(canChangeAccountRequestStatus('rechazada', 'pendiente')).toBe(false)
    expect(canChangeAccountRequestStatus('rechazada', 'aprobada')).toBe(false)
  })

  it('CP-25 negativo: no se puede quedar en el mismo estado', () => {
    expect(canChangeAccountRequestStatus('pendiente', 'pendiente')).toBe(false)
  })
})

describe('nextAccountRequestStatuses', () => {
  it('CP-25 aceptación: devuelve los estados siguientes permitidos', () => {
    expect(nextAccountRequestStatuses('pendiente')).toEqual(['aprobada', 'rechazada'])
    expect(nextAccountRequestStatuses('aprobada')).toEqual([])
    expect(nextAccountRequestStatuses('rechazada')).toEqual([])
  })
})
