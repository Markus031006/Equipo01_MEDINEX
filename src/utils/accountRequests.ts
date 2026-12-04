// Solicitudes de cuentas del personal (P-12): lógica pura. Sin efectos
// secundarios, para poder probarla con Vitest.
// Roles que necesitan aprobación: Recepción, Profesional, Coordinación y TI.
// Paciente se crea directo y Administrador nunca se elige en el registro.

import { isValidEmail } from '../../payload-local/src/notifications'

export type AccountRequestRole = 'Recepción' | 'Profesional' | 'Coordinación' | 'TI'

export type AccountRequestStatus = 'pendiente' | 'aprobada' | 'rechazada'

export const STAFF_ROLES: AccountRequestRole[] = ['Recepción', 'Profesional', 'Coordinación', 'TI']

// Roles que se pueden elegir al crear cuenta (sin Administrador)
export const REGISTER_ROLES: Array<AccountRequestRole | 'Paciente'> = [
  'Paciente',
  'Recepción',
  'Profesional',
  'Coordinación',
  'TI',
]

export interface AccountRequestFormInput {
  nombre: string
  correo: string
  telefono: string
  usuario: string
  rol: string
}

export interface AccountRequestFormErrors {
  nombre?: string
  correo?: string
  telefono?: string
  usuario?: string
  rol?: string
}

export function validateAccountRequestForm(input: AccountRequestFormInput): AccountRequestFormErrors {
  const errors: AccountRequestFormErrors = {}

  if (!input.nombre.trim()) {
    errors.nombre = 'Escribe tu nombre completo'
  }

  if (!isValidEmail(input.correo)) {
    errors.correo = 'Escribe un correo válido, por ejemplo nombre@correo.com.'
  }

  if (!input.telefono.trim()) {
    errors.telefono = 'Escribe tu número de teléfono'
  }

  const usuario = input.usuario.trim().toLowerCase()
  if (!usuario) {
    errors.usuario = 'Este campo es obligatorio'
  } else if (!/^[a-z0-9._]{3,40}$/.test(usuario)) {
    errors.usuario = 'Usa de 3 a 40 caracteres: minúsculas, números, punto o guion bajo.'
  }

  if (!(STAFF_ROLES as string[]).includes(input.rol)) {
    errors.rol = 'Elige un rol de personal: Recepción, Profesional, Coordinación o TI'
  }

  return errors
}

// Transiciones permitidas: pendiente -> aprobada / rechazada.
// Aprobada y rechazada son estados finales.
const allowedTransitions: Record<AccountRequestStatus, AccountRequestStatus[]> = {
  pendiente: ['aprobada', 'rechazada'],
  aprobada: [],
  rechazada: [],
}

export function canChangeAccountRequestStatus(
  from: AccountRequestStatus,
  to: AccountRequestStatus
): boolean {
  return allowedTransitions[from]?.includes(to) ?? false
}

export function nextAccountRequestStatuses(status: AccountRequestStatus): AccountRequestStatus[] {
  return [...(allowedTransitions[status] ?? [])]
}
