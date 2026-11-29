import type { Appointment, AppointmentStatus } from './dataStore'

export type StatusFilter = AppointmentStatus | 'todas'

export function filterByStatus(appointments: Appointment[], status: StatusFilter): Appointment[] {
  if (status === 'todas') return [...appointments]
  return appointments.filter((a) => a.status === status)
}

export function hasActiveFilter(searchQuery: string, status: StatusFilter): boolean {
  return searchQuery.trim() !== '' || status !== 'todas'
}
