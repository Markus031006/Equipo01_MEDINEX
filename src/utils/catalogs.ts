export type CatalogType = 'servicio' | 'profesional' | 'consultorio' | 'política'
export type CatalogStatus = 'activo' | 'inactivo'

export interface CatalogItem {
  id: string // ID legible en la UI (nombre normalizado) o id de Payload
  docId?: string // ID interno de documento en Payload
  type: CatalogType
  name: string
  detail1: string
  detail2: string
  status: CatalogStatus
}

export interface CatalogFormInput {
  type: CatalogType
  name: string
  detail1: string
  detail2: string
}

// Etiquetas del formulario según el tipo de elemento del catálogo
export const CATALOG_FIELD_LABELS: Record<CatalogType, { name: string; detail1: string; detail2: string }> = {
  servicio: { name: 'Nombre del servicio', detail1: 'Duración', detail2: 'Modalidad' },
  profesional: { name: 'Nombre', detail1: 'Servicio', detail2: 'Consultorio' },
  consultorio: { name: 'Nombre del consultorio', detail1: 'Servicio', detail2: 'Profesional asignado' },
  política: { name: 'Política', detail1: 'Descripción', detail2: '' },
}

export const CATALOG_TYPE_SINGULAR: Record<CatalogType, string> = {
  servicio: 'servicio',
  profesional: 'profesional',
  consultorio: 'consultorio',
  política: 'política',
}

export function validateCatalogForm(input: CatalogFormInput): Record<string, string> {
  const errors: Record<string, string> = {}
  const name = input.name.trim()
  const detail1 = input.detail1.trim()
  const detail2 = input.detail2.trim()

  if (name.length < 2) {
    errors.name = 'El nombre es obligatorio y debe tener al menos 2 caracteres.'
  } else if (name.length > 80) {
    errors.name = 'El nombre no debe superar 80 caracteres.'
  }

  if (input.type === 'política') {
    if (!detail1) {
      errors.detail1 = 'La descripción es obligatoria.'
    } else if (detail1.length > 300) {
      errors.detail1 = 'La descripción no debe superar 300 caracteres.'
    }
    return errors
  }

  if (!detail1) {
    errors.detail1 = 'Este campo es obligatorio.'
  } else if (detail1.length > 80) {
    errors.detail1 = 'Este campo no debe superar 80 caracteres.'
  }
  if (!detail2) {
    errors.detail2 = 'Este campo es obligatorio.'
  } else if (detail2.length > 80) {
    errors.detail2 = 'Este campo no debe superar 80 caracteres.'
  }

  return errors
}

export function filterCatalogItems(items: CatalogItem[], type: CatalogType, query: string): CatalogItem[] {
  const q = query.trim().toLowerCase()
  return items.filter((item) => {
    if (item.type !== type) return false
    if (!q) return true
    return [item.name, item.detail1, item.detail2, item.status]
      .some((field) => field.toLowerCase().includes(q))
  })
}

export function toggleCatalogStatus(status: CatalogStatus): CatalogStatus {
  return status === 'activo' ? 'inactivo' : 'activo'
}

// Profesionales activos asignados a un servicio (columna "Profesionales" de P-07)
export function countProfessionalsForService(items: CatalogItem[], serviceName: string): number {
  return items.filter(
    (item) => item.type === 'profesional' && item.status === 'activo' && item.detail1 === serviceName
  ).length
}
