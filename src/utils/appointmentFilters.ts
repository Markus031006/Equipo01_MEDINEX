import type { Appointment, AppointmentStatus } from './dataStore'

export type StatusFilter = AppointmentStatus | 'todas'

export function filterByStatus(appointments: Appointment[], status: StatusFilter): Appointment[] {
  return appointments.filter((a) => status === 'todas' || a.status === status)
}

export function hasActiveFilter(searchQuery: string, status: StatusFilter): boolean {
  return searchQuery.trim() !== '' || status !== 'todas'
}
