import { describe, it, expect } from 'vitest'
import type { Appointment } from './dataStore'
import { filterByStatus, hasActiveFilter } from './appointmentFilters'

const citas: Appointment[] = [
  {
    id: 'CIT-0001',
    patientName: 'Ana Torres',
    patientId: '202400001',
    channel: 'Autoservicio',
    service: 'Consulta general',
    professional: 'Dra. Laura Mendoza',
    date: '2026-10-26',
    start: '09:00',
    end: '09:30',
    room: 'Consultorio 1',
    status: 'programada',
  },
  {
    id: 'CIT-0002',
    patientName: 'Luis Pérez',
    patientId: '202400002',
    channel: 'Ventanilla',
    service: 'Psicología',
    professional: 'Dr. Carlos Ibarra',
    date: '2026-10-26',
    start: '10:00',
    end: '10:30',
    room: 'Consultorio 2',
    status: 'confirmada',
  },
  {
    id: 'CIT-0003',
    patientName: 'Marta Gil',
    patientId: '202400003',
    channel: 'Teléfono',
    service: 'Nutrición',
    professional: 'Dra. Sofía Herrera',
    date: '2026-10-23',
    start: '11:00',
    end: '11:30',
    room: 'Consultorio 3',
    status: 'atendida',
  },
  {
    id: 'CIT-0004',
    patientName: 'José León',
    patientId: '202400004',
    channel: 'Autoservicio',
    service: 'Consulta general',
    professional: 'Dra. Laura Mendoza',
    date: '2026-10-22',
    start: '09:30',
    end: '10:00',
    room: 'Consultorio 1',
    status: 'cancelada',
  },
]

describe('filterByStatus', () => {
  it('CP-01 aceptación: al elegir Confirmada solo muestra las confirmadas', () => {
    const resultado = filterByStatus(citas, 'confirmada')
    expect(resultado.map((c) => c.id)).toEqual(['CIT-0002'])
  })

  it('CP-02 negativo: al elegir un estado sin coincidencias devuelve lista vacía', () => {
    const resultado = filterByStatus(citas, 'no presentada')
    expect(resultado).toEqual([])
    expect(hasActiveFilter('', 'no presentada')).toBe(true)
  })

  it('CP-03 regresión: con Todas devuelve la lista completa en el mismo orden', () => {
    const resultado = filterByStatus(citas, 'todas')
    expect(resultado.map((c) => c.id)).toEqual(['CIT-0001', 'CIT-0002', 'CIT-0003', 'CIT-0004'])
    expect(hasActiveFilter('', 'todas')).toBe(false)
  })
})
