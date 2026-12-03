// RF-15: lógica pura de las solicitudes de corrección o eliminación de datos
// personales. Sin efectos secundarios, para poder probarla con Vitest.

export type DataRequestType = 'corrección' | 'eliminación'

export type DataRequestStatus = 'pendiente' | 'en revisión' | 'resuelta' | 'rechazada'

export interface DataRequestFormInput {
  type: string
  detail: string
}

export interface DataRequestFormErrors {
  type?: string
  detail?: string
}

const MAX_DETAIL_LENGTH = 500
const MIN_DETAIL_LENGTH = 10

export function validateDataRequestForm(input: DataRequestFormInput): DataRequestFormErrors {
  const errors: DataRequestFormErrors = {}

  if (input.type !== 'corrección' && input.type !== 'eliminación') {
    errors.type = 'Elige el tipo de solicitud'
  }

  const detail = input.detail.trim()
  if (detail.length < MIN_DETAIL_LENGTH) {
    errors.detail = 'Describe qué dato quieres corregir o eliminar'
  } else if (detail.length > MAX_DETAIL_LENGTH) {
    errors.detail = 'El detalle no debe pasar de 500 caracteres'
  }

  return errors
}

// Transiciones permitidas: pendiente -> en revisión -> resuelta / rechazada.
// Resuelta y rechazada son estados finales.
const allowedTransitions: Record<DataRequestStatus, DataRequestStatus[]> = {
  pendiente: ['en revisión'],
  'en revisión': ['resuelta', 'rechazada'],
  resuelta: [],
  rechazada: [],
}

export function canChangeDataRequestStatus(
  from: DataRequestStatus,
  to: DataRequestStatus
): boolean {
  return allowedTransitions[from]?.includes(to) ?? false
}

export function nextDataRequestStatuses(status: DataRequestStatus): DataRequestStatus[] {
  return [...(allowedTransitions[status] ?? [])]
}
