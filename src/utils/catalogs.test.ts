import { describe, it, expect } from 'vitest'
import {
  countProfessionalsForService,
  filterCatalogItems,
  toggleCatalogStatus,
  validateCatalogForm,
  type CatalogItem,
} from './catalogs'

const items: CatalogItem[] = [
  { id: '1', type: 'servicio', name: 'Consulta general', detail1: '30 min', detail2: 'Presencial', status: 'activo' },
  { id: '2', type: 'servicio', name: 'Nutrición', detail1: '30 min', detail2: 'Presencial / remota', status: 'activo' },
  { id: '3', type: 'profesional', name: 'Dra. Laura Mendoza', detail1: 'Consulta general', detail2: 'Consultorio 2', status: 'activo' },
  { id: '4', type: 'profesional', name: 'Dr. Carlos Ibarra', detail1: 'Nutrición', detail2: 'Consultorio 3', status: 'inactivo' },
  { id: '5', type: 'consultorio', name: 'Consultorio 2', detail1: 'Consulta general', detail2: 'Dra. Laura Mendoza', status: 'activo' },
  { id: '6', type: 'política', name: 'Duración de franja', detail1: '30 minutos por cita.', detail2: '', status: 'activo' },
]

describe('validateCatalogForm', () => {
  it('CP-11 aceptación: un formulario completo no tiene errores', () => {
    expect(validateCatalogForm({ type: 'servicio', name: 'Consulta general', detail1: '30 min', detail2: 'Presencial' })).toEqual({})
    expect(validateCatalogForm({ type: 'política', name: 'Duración de franja', detail1: '30 minutos por cita.', detail2: '' })).toEqual({})
  })

  it('CP-11 negativo: el nombre es obligatorio y debe tener al menos 2 caracteres', () => {
    expect(validateCatalogForm({ type: 'servicio', name: '', detail1: '30 min', detail2: 'Presencial' }).name).toBeTruthy()
    expect(validateCatalogForm({ type: 'servicio', name: 'A', detail1: '30 min', detail2: 'Presencial' }).name).toBeTruthy()
  })

  it('CP-11 negativo: servicio y profesional exigen sus dos detalles', () => {
    const sinDuracion = validateCatalogForm({ type: 'servicio', name: 'Consulta general', detail1: '', detail2: 'Presencial' })
    expect(sinDuracion.detail1).toBeTruthy()
    const sinConsultorio = validateCatalogForm({ type: 'profesional', name: 'Dra. Laura Mendoza', detail1: 'Consulta general', detail2: '' })
    expect(sinConsultorio.detail2).toBeTruthy()
  })

  it('CP-11 negativo: una política exige descripción', () => {
    const sinDescripcion = validateCatalogForm({ type: 'política', name: 'Duración de franja', detail1: '', detail2: '' })
    expect(sinDescripcion.detail1).toBeTruthy()
  })
})

describe('filterCatalogItems', () => {
  it('CP-12 aceptación: filtra por tipo y por texto de búsqueda', () => {
    expect(filterCatalogItems(items, 'servicio', '').map((i) => i.id)).toEqual(['1', '2'])
    expect(filterCatalogItems(items, 'profesional', 'laura').map((i) => i.id)).toEqual(['3'])
    expect(filterCatalogItems(items, 'servicio', 'nutri').map((i) => i.id)).toEqual(['2'])
  })

  it('CP-12 negativo: la búsqueda también revisa los detalles y no distingue mayúsculas', () => {
    expect(filterCatalogItems(items, 'profesional', 'CONSULTORIO 3').map((i) => i.id)).toEqual(['4'])
    expect(filterCatalogItems(items, 'política', 'franja').map((i) => i.id)).toEqual(['6'])
    expect(filterCatalogItems(items, 'servicio', 'inexistente')).toEqual([])
  })
})

describe('toggleCatalogStatus y conteo', () => {
  it('CP-13 aceptación: activar/desactivar alterna el estado sin borrar el elemento', () => {
    expect(toggleCatalogStatus('activo')).toBe('inactivo')
    expect(toggleCatalogStatus('inactivo')).toBe('activo')
  })

  it('CP-13 aceptación: el conteo de profesionales por servicio solo cuenta activos', () => {
    expect(countProfessionalsForService(items, 'Consulta general')).toBe(1)
    expect(countProfessionalsForService(items, 'Nutrición')).toBe(0)
    expect(countProfessionalsForService(items, 'Orientación')).toBe(0)
  })
})
