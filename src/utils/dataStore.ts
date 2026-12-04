import { useSyncExternalStore } from 'react'
import { payloadFetch, type PayloadListResponse } from './payloadClient'
import { usernameToEmail } from './authStore'
import {
  canChangeDataRequestStatus,
  type DataRequestStatus,
  type DataRequestType,
} from './dataRequests'
import {
  canChangeAccountRequestStatus,
  type AccountRequestRole,
  type AccountRequestStatus,
} from './accountRequests'
import { DEFAULT_APPROVER_EMAIL } from '../../payload-local/src/notifications'

export type { DataRequestStatus, DataRequestType } from './dataRequests'
export type { AccountRequestRole, AccountRequestStatus } from './accountRequests'
import type { CatalogItem, CatalogStatus, CatalogType } from './catalogs'

export type AppointmentStatus =
  | 'programada'
  | 'confirmada'
  | 'atendida'
  | 'no presentada'
  | 'cancelada'

export type BookingChannel = 'Autoservicio' | 'Teléfono' | 'Correo' | 'Mensajería' | 'Ventanilla'
export type BlockReason = 'Capacitación' | 'Ausencia' | 'Indisponibilidad'

export interface Appointment {
  id: string // Folio legible 'CIT-0001'
  docId?: string // ID interno de documento en Payload
  patientName: string
  patientId: string
  contact?: string
  userType?: string
  channel: BookingChannel
  service: string
  professional: string
  date: string // 'YYYY-MM-DD'
  start: string // 'HH:MM'
  end: string // 'HH:MM'
  room: string
  status: AppointmentStatus
}

export interface ScheduleBlock {
  id: string
  docId?: string
  professional: string
  startDate: string
  startTime: string
  endDate: string
  endTime: string
  reason: BlockReason
  detail: string
}

export interface AuditEntry {
  id: string
  timestamp: string
  userName: string
  role: string
  action: string
  reference: string
  result: 'Exitoso' | 'Rechazado'
}

// RF-15: solicitud de corrección o eliminación de datos personales
export interface DataRequest {
  id: string
  docId?: string // ID interno de documento en Payload
  requesterName: string
  requesterUsername: string
  requesterId?: string
  type: DataRequestType
  detail: string
  status: DataRequestStatus
  createdAt: string
}

export interface DataRequestInput {
  type: DataRequestType
  detail: string
}

// Solicitud de cuenta del personal (P-12). La contraseña NUNCA se guarda en
// este tipo ni se muestra en la interfaz: solo viaja al crear la solicitud.
export interface AccountRequest {
  id: string
  docId?: string // ID interno de documento en Payload
  nombre: string
  correo: string
  telefono: string
  usuario: string
  rol: AccountRequestRole
  estado: AccountRequestStatus
  matricula?: string
  createdAt: string
}

export interface AccountRequestInput {
  nombre: string
  correo: string
  telefono: string
  usuario: string
  rol: AccountRequestRole
  contrasena: string
  matricula: string
}

// Configuración de la app: correo del encargado de aprobar cuentas
export interface AppConfig {
  id: string
  docId?: string
  approverEmail: string
}

export interface SlotInfo {
  id: string
  service: string
  professional: string
  dateVal: string
  dateLabel: string
  start: string
  end: string
  timeLabel: string
  room: string
  isAvailable: boolean
  reasonDisabled?: string
}

export interface CatalogItemInput {
  type: CatalogType
  name: string
  detail1: string
  detail2: string
}

interface Store {
  appointments: Appointment[]
  blocks: ScheduleBlock[]
  audit: AuditEntry[]
  dataRequests: DataRequest[]
  catalogItems: CatalogItem[]
  accountRequests: AccountRequest[]
  appConfig: AppConfig | null
  loading: boolean
  error: string | null
}

interface Actor {
  name: string
  role: string
  username?: string // Usuario de la sesión (para identificar al solicitante, RF-15)
  id?: string // Matrícula de la sesión
}

interface AppointmentInput {
  patientName: string
  patientId: string
  contact?: string
  userType?: string
  channel: BookingChannel
  service: string
  professional: string
  date: string
  start: string
  end: string
  room: string
}

interface BlockInput {
  professional: string
  startDate: string
  startTime: string
  endDate: string
  endTime: string
  reason: BlockReason
  detail: string
}

export const professionalNames: Record<string, string> = {
  'Consulta general': 'Dra. Laura Mendoza',
  Nutrición: 'Dr. Carlos Ibarra',
  'Psicología preventiva': 'Lic. Sofía Herrera',
  Orientación: 'Mtro. Diego Ramírez',
}

export const roomsByService: Record<string, string> = {
  'Consulta general': 'Consultorio 2',
  Nutrición: 'Consultorio 3',
  'Psicología preventiva': 'Consultorio 4',
  Orientación: 'Consultorio 1',
}

// Franjas de 30 min de 09:00 a 14:00 (último bloque inicia 13:30 y termina 14:00)
export const WORKING_TIMES = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
  '13:00',
  '13:30',
]

let store: Store = {
  appointments: [],
  blocks: [],
  audit: [],
  dataRequests: [],
  catalogItems: [],
  accountRequests: [],
  appConfig: null,
  loading: false,
  error: null,
}

const listeners = new Set<() => void>()

function emit(partial: Partial<Store>): void {
  store = { ...store, ...partial }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot(): Store {
  return store
}

export function useStore(): Store {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

function formatNow(): string {
  return new Intl.DateTimeFormat('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date())
}

function overlaps(startA: string, endA: string, startB: string, endB: string): boolean {
  return startA < endB && endA > startB
}

function appointmentIsActive(appointment: Appointment): boolean {
  return appointment.status === 'programada' || appointment.status === 'confirmada'
}

// Mapeo entre documentos Payload y tipos de la UI
function mapPayloadAppointment(doc: any): Appointment {
  return {
    id: doc.folio || doc.id,
    docId: doc.id,
    patientName: doc.patient_name || '',
    patientId: doc.patient_id || '',
    contact: doc.contact || '',
    userType: doc.user_type || 'Estudiante',
    channel: (doc.channel as BookingChannel) || 'Autoservicio',
    service: doc.service || 'Consulta general',
    professional: doc.professional || '',
    date: doc.date || '',
    start: doc.start_time || '',
    end: doc.end_time || '',
    room: doc.room || roomsByService[doc.service] || 'Consultorio',
    status: (doc.status as AppointmentStatus) || 'programada',
  }
}

function mapPayloadBlock(doc: any): ScheduleBlock {
  return {
    id: doc.id,
    docId: doc.id,
    professional: doc.professional || '',
    startDate: doc.start_date || '',
    startTime: doc.start_time || '',
    endDate: doc.end_date || '',
    endTime: doc.end_time || '',
    reason: (doc.reason as BlockReason) || 'Indisponibilidad',
    detail: doc.detail || '',
  }
}

function mapPayloadAudit(doc: any): AuditEntry {
  return {
    id: doc.id,
    timestamp: formatDateTimeLabel(doc.createdAt),
    userName: doc.actor || 'Sistema',
    role: doc.actor_role || 'Sistema',
    action: doc.action || '',
    reference: doc.target || '—',
    result: doc.result === 'Rechazado' ? 'Rechazado' : 'Exitoso',
  }
}

function mapPayloadDataRequest(doc: any): DataRequest {
  return {
    id: doc.id,
    docId: doc.id,
    requesterName: doc.requester_name || '',
    requesterUsername: doc.requester_username || '',
    requesterId: doc.requester_id || '',
    type: (doc.type as DataRequestType) || 'corrección',
    detail: doc.detail || '',
    status: (doc.status as DataRequestStatus) || 'pendiente',
    createdAt: formatDateTimeLabel(doc.createdAt),
  }
}

// Formatea la marca de tiempo ISO que Payload guarda en createdAt
function formatDateTimeLabel(iso: string | undefined): string {
  if (!iso) return formatNow()
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return formatNow()
  return new Intl.DateTimeFormat('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
}

// RF-15: carga las solicitudes de datos. Es tolerante a que la colección aún
// no exista en el backend: en ese caso deja la lista vacía sin romper la
// carga de citas, bloqueos y bitácora.
export async function refreshDataRequests(): Promise<void> {
  try {
    const res = await payloadFetch<PayloadListResponse<any>>('/data-requests?limit=200&sort=-createdAt')
    emit({ dataRequests: res.docs.map(mapPayloadDataRequest) })
  } catch {
    emit({ dataRequests: [] })
  }
}

// Solicitudes de cuentas del personal (P-12). La contraseña del documento
// NO se mapea: nunca se muestra en la interfaz.
function mapPayloadAccountRequest(doc: any): AccountRequest {
  return {
    id: doc.id,
    docId: doc.id,
    nombre: doc.nombre || '',
    correo: doc.correo || '',
    telefono: doc.telefono || '',
    usuario: doc.usuario || '',
    rol: (doc.rol as AccountRequestRole) || 'Recepción',
    estado: (doc.estado as AccountRequestStatus) || 'pendiente',
    matricula: doc.matricula || '',
    createdAt: formatDateTimeLabel(doc.createdAt),
  }
}

// Carga las solicitudes de cuentas. Tolerante a que la colección aún no
// exista en el backend: deja la lista vacía sin romper lo demás.
export async function refreshAccountRequests(): Promise<void> {
  try {
    const res = await payloadFetch<PayloadListResponse<any>>('/account-requests?limit=200&sort=-createdAt')
    emit({ accountRequests: res.docs.map(mapPayloadAccountRequest) })
  } catch {
    emit({ accountRequests: [] })
  }
}

// Envía una solicitud de cuenta del personal. Nace en estado 'pendiente'.
// Se manda sin autenticación porque quien solicita aún no tiene cuenta.
export async function createAccountRequest(
  input: AccountRequestInput
): Promise<{ ok: true; request: AccountRequest } | { ok: false; error: string }> {
  try {
    const created = await payloadFetch<{ doc: any }>(
      '/account-requests',
      {
        method: 'POST',
        body: JSON.stringify({
          nombre: input.nombre.trim(),
          correo: input.correo.trim(),
          telefono: input.telefono.trim(),
          usuario: input.usuario.trim().toLowerCase(),
          rol: input.rol,
          estado: 'pendiente',
          contrasena: input.contrasena,
          matricula: input.matricula.trim(),
        }),
      },
      true
    )

    const request = mapPayloadAccountRequest(created.doc || created)
    await refreshAccountRequests()
    return { ok: true, request }
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Error al enviar la solicitud al servidor.' }
  }
}

// Coordinación o el Administrador atienden una solicitud. Solo se permiten
// las transiciones pendiente -> aprobada / rechazada. Al aprobar, el backend
// crea la cuenta del usuario y le avisa por correo.
export async function changeAccountRequestStatus(
  request: AccountRequest,
  status: AccountRequestStatus,
  actor: Actor
): Promise<boolean> {
  if (!canChangeAccountRequestStatus(request.estado, status)) {
    await logAuditRemote(
      actor,
      `Intento de cambio de estado de solicitud de cuenta de "${request.estado}" a "${status}"`,
      request.usuario,
      'Rechazado'
    )
    await refreshAccountRequests()
    return false
  }

  try {
    const targetId = request.docId || request.id
    // OJO: el campo en Payload se llama "estado", no "status".
    await payloadFetch(`/account-requests/${targetId}`, {
      method: 'PATCH',
      body: JSON.stringify({ estado: status }),
    })
    await logAuditRemote(
      actor,
      status === 'aprobada'
        ? `Aprobó la solicitud de cuenta de ${request.usuario} (${request.rol})`
        : `Rechazó la solicitud de cuenta de ${request.usuario} (${request.rol})`,
      request.usuario,
      'Exitoso'
    )
    await refreshAccountRequests()
    return true
  } catch {
    return false
  }
}

// Lee la configuración de la app (correo del encargado). Tolerante: si no
// existe el documento, usa el correo por defecto.
export async function refreshAppConfig(): Promise<void> {
  try {
    const res = await payloadFetch<PayloadListResponse<any>>('/app-config?limit=1')
    const doc = res.docs?.[0]
    if (doc?.approverEmail) {
      emit({ appConfig: { id: doc.id, docId: doc.id, approverEmail: doc.approverEmail } })
    } else {
      emit({ appConfig: { id: '', approverEmail: DEFAULT_APPROVER_EMAIL } })
    }
  } catch {
    emit({ appConfig: { id: '', approverEmail: DEFAULT_APPROVER_EMAIL } })
  }
}

// Correo del encargado que se usa para los avisos (o el de respaldo).
export function getApproverEmail(): string {
  return store.appConfig?.approverEmail || DEFAULT_APPROVER_EMAIL
}

// Coordinación o el Administrador cambian el correo del encargado. Si aún
// no existe el documento de configuración, se crea.
export async function updateApproverEmail(email: string, actor: Actor): Promise<boolean> {
  try {
    const targetId = store.appConfig?.docId
    if (targetId) {
      await payloadFetch(`/app-config/${targetId}`, {
        method: 'PATCH',
        body: JSON.stringify({ approverEmail: email.trim() }),
      })
    } else {
      await payloadFetch(
        '/app-config',
        {
          method: 'POST',
          body: JSON.stringify({ approverEmail: email.trim() }),
        },
        true
      )
    }
    await logAuditRemote(actor, 'Cambió el correo del encargado de aprobar cuentas', email.trim(), 'Exitoso')
    await refreshAppConfig()
    return true
  } catch {
    return false
  }
}

function mapPayloadCatalogItem(doc: any): CatalogItem {
  return {
    id: doc.id,
    docId: doc.id,
    type: (doc.type as CatalogType) || 'servicio',
    name: doc.name || '',
    detail1: doc.detail1 || '',
    detail2: doc.detail2 || '',
    status: (doc.status as CatalogStatus) || 'activo',
  }
}

export async function refreshStoreData(): Promise<void> {
  emit({ loading: true, error: null })
  try {
    // Cada colección se carga de forma independiente: si una falla (por
    // ejemplo, la bitácora), las demás siguen cargando y la app no se queda
    // sin citas ni catálogos
    const emptyList = { docs: [] } as unknown as PayloadListResponse<any>
    const [apptsRes, blocksRes, auditRes, catalogRes] = await Promise.all([
      payloadFetch<PayloadListResponse<any>>('/appointments?limit=500&sort=-createdAt').catch(() => emptyList),
      payloadFetch<PayloadListResponse<any>>('/schedule-blocks?limit=200&sort=-createdAt').catch(() => emptyList),
      payloadFetch<PayloadListResponse<any>>('/audit-log?limit=300&sort=-createdAt').catch(() => emptyList),
      // Tolerante: si la colección de catálogos aún no existe en el backend,
      // no debe romper la carga de citas, bloqueos ni bitácora
      payloadFetch<PayloadListResponse<any>>('/catalog-items?limit=200&sort=type').catch(() => emptyList),
    ])

    emit({
      appointments: apptsRes.docs.map(mapPayloadAppointment),
      blocks: blocksRes.docs.map(mapPayloadBlock),
      audit: auditRes.docs.map(mapPayloadAudit),
      catalogItems: catalogRes.docs.map(mapPayloadCatalogItem),
      loading: false,
      error: null,
    })
  } catch (err: any) {
    emit({
      loading: false,
      error: err?.message || 'Error al sincronizar datos con Payload CMS.',
    })
  }
  // RF-15: las solicitudes se cargan siempre, aunque la carga principal falle
  // (por ejemplo, si la bitácora no responde), para no dejar sin datos a P-10/P-11
  await refreshDataRequests()
  // P-12: las solicitudes de cuentas y la configuración también se cargan
  // siempre, para no dejar sin datos a Coordinación, TI y el Administrador
  await refreshAccountRequests()
  await refreshAppConfig()
}

async function logAuditRemote(
  actor: Actor,
  action: string,
  target: string,
  result: 'Exitoso' | 'Rechazado'
): Promise<void> {
  try {
    await payloadFetch('/audit-log', {
      method: 'POST',
      body: JSON.stringify({
        actor: actor.name,
        actor_role: actor.role,
        action,
        target,
        result,
      }),
    })
  } catch {
    // No interrumpir flujo principal si falla la bitácora secundaria
  }
}

function nextFolio(appointments: Appointment[]): string {
  const maxNum = appointments.reduce((max, item) => {
    const num = Number(String(item.id).replace(/\D/g, ''))
    return Number.isFinite(num) ? Math.max(max, num) : max
  }, 0)
  return `CIT-${String(maxNum + 1).padStart(4, '0')}`
}

export async function createAppointment(
  input: AppointmentInput,
  actor: Actor
): Promise<{ ok: true; appointment: Appointment } | { ok: false; error: string }> {
  try {
    // 1. Consulta fresca al backend para evitar condiciones de carrera / doble reserva real
    const [freshAppts, freshBlocks] = await Promise.all([
      payloadFetch<PayloadListResponse<any>>(
        `/appointments?where[professional][equals]=${encodeURIComponent(input.professional)}&where[date][equals]=${encodeURIComponent(input.date)}&limit=100`
      ),
      payloadFetch<PayloadListResponse<any>>(
        `/schedule-blocks?where[professional][equals]=${encodeURIComponent(input.professional)}&limit=100`
      ),
    ])

    const activeAppts = freshAppts.docs.map(mapPayloadAppointment).filter(appointmentIsActive)
    const blocks = freshBlocks.docs.map(mapPayloadBlock)

    const isTaken = activeAppts.some((a) => overlaps(a.start, a.end, input.start, input.end))
    const isBlocked = blocks.some(
      (b) =>
        input.date >= b.startDate &&
        input.date <= b.endDate &&
        overlaps(
          input.start,
          input.end,
          input.date === b.startDate ? b.startTime : '00:00',
          input.date === b.endDate ? b.endTime : '23:59'
        )
    )

    if (isTaken || isBlocked) {
      await logAuditRemote(actor, 'Intentó registrar una cita en una franja no disponible', '—', 'Rechazado')
      await refreshStoreData()
      return {
        ok: false,
        error: 'Conflicto de disponibilidad: la franja ya fue tomada por otra solicitud. Elige otra franja.',
      }
    }

    const folio = nextFolio(store.appointments)
    const created = await payloadFetch<{ doc: any }>('/appointments', {
      method: 'POST',
      body: JSON.stringify({
        folio,
        patient_name: input.patientName,
        patient_id: input.patientId,
        contact: input.contact || '',
        user_type: input.userType || 'Estudiante',
        professional: input.professional,
        service: input.service,
        date: input.date,
        start_time: input.start,
        end_time: input.end,
        room: input.room,
        status: 'programada',
        channel: input.channel,
        created_by: actor.name,
      }),
    })

    const appointment = mapPayloadAppointment(created.doc || created)
    await logAuditRemote(
      actor,
      actor.role === 'Recepción' ? 'Registró una cita asistida' : 'Reservó una cita',
      appointment.id,
      'Exitoso'
    )
    await refreshStoreData()
    return { ok: true, appointment }
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Error al registrar la cita en el servidor.' }
  }
}

export async function changeStatus(
  appointment: Appointment,
  status: AppointmentStatus,
  actor: Actor
): Promise<boolean> {
  const allowed: Partial<Record<AppointmentStatus, AppointmentStatus[]>> = {
    programada: ['confirmada'],
    confirmada: ['atendida', 'no presentada'],
  }

  if (!allowed[appointment.status]?.includes(status)) {
    await logAuditRemote(
      actor,
      `Intento de cambio de estado de "${appointment.status}" a "${status}"`,
      appointment.id,
      'Rechazado'
    )
    await refreshStoreData()
    return false
  }

  try {
    const targetId = appointment.docId || appointment.id
    await payloadFetch(`/appointments/${targetId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    })
    await logAuditRemote(actor, `Cambió estado a ${status}`, appointment.id, 'Exitoso')
    await refreshStoreData()
    return true
  } catch {
    return false
  }
}

export async function cancelAppointment(
  appointment: Appointment,
  actor: Actor,
  channel: string
): Promise<boolean> {
  if (!appointmentIsActive(appointment)) {
    await logAuditRemote(actor, 'Intento de cancelación no permitida', appointment.id, 'Rechazado')
    await refreshStoreData()
    return false
  }

  try {
    const targetId = appointment.docId || appointment.id
    await payloadFetch(`/appointments/${targetId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'cancelada' }),
    })
    await logAuditRemote(actor, `Canceló una cita · ${channel}`, appointment.id, 'Exitoso')
    await refreshStoreData()
    return true
  } catch {
    return false
  }
}

export async function rescheduleAppointment(
  appointment: Appointment,
  date: string,
  start: string,
  end: string,
  actor: Actor
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!appointmentIsActive(appointment)) {
    return { ok: false, error: 'La cita ya no se puede reprogramar.' }
  }

  const conflict = store.appointments.some(
    (item) =>
      item.id !== appointment.id &&
      appointmentIsActive(item) &&
      item.professional === appointment.professional &&
      item.date === date &&
      overlaps(item.start, item.end, start, end)
  )
  const blocked = store.blocks.some(
    (block) =>
      block.professional === appointment.professional &&
      date >= block.startDate &&
      date <= block.endDate &&
      overlaps(
        start,
        end,
        date === block.startDate ? block.startTime : '00:00',
        date === block.endDate ? block.endTime : '23:59'
      )
  )

  if (conflict || blocked) {
    await logAuditRemote(actor, 'Intentó reprogramar una cita a una franja no disponible', appointment.id, 'Rechazado')
    await refreshStoreData()
    return { ok: false, error: 'La franja seleccionada ya no está disponible.' }
  }

  try {
    const targetId = appointment.docId || appointment.id
    await payloadFetch(`/appointments/${targetId}`, {
      method: 'PATCH',
      body: JSON.stringify({
        date,
        start_time: start,
        end_time: end,
        status: 'programada',
      }),
    })
    await logAuditRemote(actor, 'Reprogramó una cita', appointment.id, 'Exitoso')
    await refreshStoreData()
    return { ok: true }
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Error al reprogramar la cita.' }
  }
}

export async function createBlock(
  input: BlockInput,
  actor: Actor
): Promise<{ success: true } | { success: false; affectedAppointments: Appointment[] }> {
  const affectedAppointments = store.appointments.filter((appointment) => {
    if (appointment.professional !== input.professional || !appointmentIsActive(appointment)) return false
    if (appointment.date < input.startDate || appointment.date > input.endDate) return false
    return overlaps(
      appointment.start,
      appointment.end,
      appointment.date === input.startDate ? input.startTime : '00:00',
      appointment.date === input.endDate ? input.endTime : '23:59'
    )
  })

  if (affectedAppointments.length > 0) {
    await logAuditRemote(actor, 'Intento de bloqueo con citas afectadas', '—', 'Rechazado')
    await refreshStoreData()
    return { success: false, affectedAppointments }
  }

  try {
    const created = await payloadFetch<{ doc: any; id?: string }>('/schedule-blocks', {
      method: 'POST',
      body: JSON.stringify({
        professional: input.professional,
        start_date: input.startDate,
        end_date: input.endDate,
        start_time: input.startTime,
        end_time: input.endTime,
        reason: input.reason,
        detail: input.detail,
      }),
    })

    const blockId = created?.doc?.id || created?.id || 'BLQ'
    await logAuditRemote(actor, 'Registró un bloqueo de horario', blockId, 'Exitoso')
    await refreshStoreData()
    return { success: true }
  } catch {
    return { success: false, affectedAppointments: [] }
  }
}

// RF-15: el Paciente envía una solicitud de corrección o eliminación de sus
// datos personales. La solicitud nace en estado 'pendiente'.
export async function createDataRequest(
  input: DataRequestInput,
  actor: Actor
): Promise<{ ok: true; request: DataRequest } | { ok: false; error: string }> {
  try {
    const created = await payloadFetch<{ doc: any }>('/data-requests', {
      method: 'POST',
      body: JSON.stringify({
        requester_name: actor.name,
        requester_username: actor.username || actor.name,
        requester_id: actor.id || '',
        type: input.type,
        detail: input.detail.trim(),
        status: 'pendiente',
      }),
    })

    const request = mapPayloadDataRequest(created.doc || created)
    await logAuditRemote(actor, `Envió una solicitud de ${input.type} de datos personales`, request.id, 'Exitoso')
    await refreshDataRequests()
    return { ok: true, request }
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Error al enviar la solicitud al servidor.' }
  }
}

// RF-15: Coordinación o TI atienden una solicitud. Solo se permiten las
// transiciones pendiente -> en revisión -> resuelta / rechazada.
export async function changeDataRequestStatus(
  request: DataRequest,
  status: DataRequestStatus,
  actor: Actor
): Promise<boolean> {
  if (!canChangeDataRequestStatus(request.status, status)) {
    await logAuditRemote(
      actor,
      `Intento de cambio de estado de solicitud de "${request.status}" a "${status}"`,
      request.id,
      'Rechazado'
    )
    await refreshDataRequests()
    return false
  }

  try {
    const targetId = request.docId || request.id
    await payloadFetch(`/data-requests/${targetId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    })
    await logAuditRemote(actor, `Cambió estado de solicitud de datos a ${status}`, request.id, 'Exitoso')
    await refreshDataRequests()
    return true
  } catch {
    return false
  }
}

// ============================================================================
// CATÁLOGOS (P-07) — crear, editar y activar/desactivar; sin borrado físico
// ============================================================================
export async function createCatalogItem(input: CatalogItemInput, actor: Actor): Promise<boolean> {
  try {
    const created = await payloadFetch<{ doc: any; id?: string }>('/catalog-items', {
      method: 'POST',
      body: JSON.stringify({
        type: input.type,
        name: input.name.trim(),
        detail1: input.detail1.trim(),
        detail2: input.detail2.trim(),
        status: 'activo',
      }),
    })
    const itemId = created?.doc?.id || created?.id || input.name
    await logAuditRemote(actor, 'Agregó un elemento al catálogo', `${input.type} · ${input.name}`, 'Exitoso')
    await refreshStoreData()
    return true
  } catch {
    await logAuditRemote(actor, 'Intento de agregar un elemento al catálogo', `${input.type} · ${input.name}`, 'Rechazado')
    return false
  }
}

export async function updateCatalogItem(
  docId: string,
  input: CatalogItemInput,
  actor: Actor
): Promise<boolean> {
  try {
    await payloadFetch(`/catalog-items/${docId}`, {
      method: 'PATCH',
      body: JSON.stringify({
        type: input.type,
        name: input.name.trim(),
        detail1: input.detail1.trim(),
        detail2: input.detail2.trim(),
      }),
    })
    await logAuditRemote(actor, 'Editó un elemento del catálogo', `${input.type} · ${input.name}`, 'Exitoso')
    await refreshStoreData()
    return true
  } catch {
    await logAuditRemote(actor, 'Intento de editar un elemento del catálogo', `${input.type} · ${input.name}`, 'Rechazado')
    return false
  }
}

export async function setCatalogItemStatus(
  docId: string,
  item: CatalogItem,
  status: CatalogStatus,
  actor: Actor
): Promise<boolean> {
  try {
    await payloadFetch(`/catalog-items/${docId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    })
    await logAuditRemote(
      actor,
      status === 'activo' ? 'Activó un elemento del catálogo' : 'Desactivó un elemento del catálogo',
      `${item.type} · ${item.name}`,
      'Exitoso'
    )
    await refreshStoreData()
    return true
  } catch {
    return false
  }
}

// Genera fechas hábiles (Lunes a Viernes) dentro de un rango dinámico [startDate, endDate]
export function isWorkingDay(dateStr: string): boolean {
  const [year, month, day] = dateStr.split('-').map(Number)
  if (!year || !month || !day) return false
  const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  return dow >= 1 && dow <= 5
}

export function getWeekdaysInRange(startDateStr: string, endDateStr: string): string[] {
  const result: string[] = []
  const [sy, sm, sd] = startDateStr.split('-').map(Number)
  const [ey, em, ed] = endDateStr.split('-').map(Number)
  if (!sy || !sm || !sd || !ey || !em || !ed) return result

  const current = new Date(Date.UTC(sy, sm - 1, sd))
  const end = new Date(Date.UTC(ey, em - 1, ed))

  // Limitar a máximo 31 días por búsqueda para rendimiento óptimo
  let safetyCounter = 0
  while (current <= end && safetyCounter < 31) {
    const yyyy = current.getUTCFullYear()
    const mm = String(current.getUTCMonth() + 1).padStart(2, '0')
    const dd = String(current.getUTCDate()).padStart(2, '0')
    if (isWorkingDay(`${yyyy}-${mm}-${dd}`)) {
      result.push(`${yyyy}-${mm}-${dd}`)
    }
    current.setUTCDate(current.getUTCDate() + 1)
    safetyCounter++
  }

  return result
}

export function getSlotsForRange(
  service: string,
  dateFrom: string,
  dateTo: string,
  appointmentsList: Appointment[],
  blocksList: ScheduleBlock[]
): SlotInfo[] {
  const professional = professionalNames[service] ?? ''
  const room = roomsByService[service] ?? 'Consultorio'
  const dates = getWeekdaysInRange(dateFrom, dateTo)

  return dates.flatMap((date) =>
    WORKING_TIMES.map((start) => {
      const [hour, minute] = start.split(':').map(Number)
      const totalMinutes = hour * 60 + minute + 30
      const end = `${String(Math.floor(totalMinutes / 60)).padStart(2, '0')}:${String(totalMinutes % 60).padStart(2, '0')}`

      const appointment = appointmentsList.find(
        (item) =>
          appointmentIsActive(item) &&
          item.professional === professional &&
          item.date === date &&
          overlaps(item.start, item.end, start, end)
      )

      const block = blocksList.find(
        (b) =>
          b.professional === professional &&
          date >= b.startDate &&
          date <= b.endDate &&
          overlaps(
            start,
            end,
            date === b.startDate ? b.startTime : '00:00',
            date === b.endDate ? b.endTime : '23:59'
          )
      )

      return {
        id: `${date}-${start}`,
        service,
        professional,
        dateVal: date,
        dateLabel: formatDateLabel(date),
        start,
        end,
        timeLabel: `${start}–${end}`,
        room,
        isAvailable: !appointment && !block,
        reasonDisabled: block ? `Bloqueo · ${block.reason}` : appointment ? 'Horario ocupado' : undefined,
      }
    })
  )
}

export function formatDateLabel(value: string): string {
  const [year, month, day] = value.split('-').map(Number)
  if (!year || !month || !day) return value
  return new Intl.DateTimeFormat('es-MX', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
    .format(new Date(Date.UTC(year, month - 1, day)))
    .replace('.', '')
}

// ============================================================================
// SIEMBRA IDEMPOTENTE DE DATOS DEMO EN PAYLOAD CMS (14 usuarios demo + equipo)
// El conflicto del 27 oct 10:30 es como en el original: verificación en la UI,
// no una cita sembrada (ver handleSelectSlot en P-02/P-03).
// Los usuarios demo "markus", "alexis" y "oscar" ya no se siembran: ahora son
// cuentas del equipo (ver TEAM_USERS).
// ============================================================================
const DEMO_USERS = [
  { username: 'ana.torres', rawPass: 'paciente2026', name: 'Ana Torres Ruiz', role: 'Paciente', id: 'MAT-0001' },
  { username: 'luis.perez', rawPass: 'recep2026a', name: 'Luis Pérez', role: 'Recepción' },
  { username: 'marta.gil', rawPass: 'recep2026b', name: 'Marta Gil Olvera', role: 'Recepción' },
  { username: 'jose.leon', rawPass: 'recep2026c', name: 'José León Barrera', role: 'Recepción' },
  { username: 'laura.mendoza', rawPass: 'prof2026a', name: 'Dra. Laura Mendoza', role: 'Profesional' },
  { username: 'carlos.ibarra', rawPass: 'prof2026b', name: 'Dr. Carlos Ibarra', role: 'Profesional' },
  { username: 'sofia.herrera', rawPass: 'prof2026c', name: 'Lic. Sofía Herrera', role: 'Profesional' },
  { username: 'diego.ramirez', rawPass: 'prof2026d', name: 'Mtro. Diego Ramírez', role: 'Profesional' },
  { username: 'elena.vargas', rawPass: 'coord2026a', name: 'Mtra. Elena Vargas', role: 'Coordinación' },
  { username: 'hector.ruiz', rawPass: 'coord2026b', name: 'Mtro. Héctor Ruiz Meza', role: 'Coordinación' },
  { username: 'patricia.mora', rawPass: 'coord2026c', name: 'Mtra. Patricia Mora Díaz', role: 'Coordinación' },
  { username: 'raul.campos', rawPass: 'ti2026a', name: 'Ing. Raúl Campos', role: 'TI' },
  { username: 'diana.ortega', rawPass: 'ti2026b', name: 'Ing. Diana Ortega', role: 'TI' },
  { username: 'mario.beltran', rawPass: 'ti2026c', name: 'Ing. Mario Beltrán', role: 'TI' },
]

// Cuentas del equipo (contraseña 1234 para todas) y cuenta del Administrador.
// El Administrador ve todas las pantallas y puede modificar la configuración.
const TEAM_USERS = [
  { username: 'markus', rawPass: '1234', name: 'Markus Hernández', role: 'TI', id: '202435501' },
  { username: 'alexis', rawPass: '1234', name: 'Alexis Anaya', role: 'Coordinación', id: '202416673' },
  { username: 'maricruz', rawPass: '1234', name: 'Maricruz Méndez', role: 'Profesional', id: '202448107' },
  { username: 'mariel', rawPass: '1234', name: 'Mariel Guitierrez', role: 'Recepción', id: '202521522' },
  { username: 'oscar', rawPass: '1234', name: 'Oscar Martínez', role: 'Paciente', id: '202437683' },
  { username: 'administrador', rawPass: 'adminMedinex_', name: 'Administrador', role: 'Administrador', id: 'ADMIN-0001' },
]

// Valores actuales de P-07, como siembra inicial de la colección CatalogItems
const SEED_CATALOG_ITEMS: CatalogItemInput[] = [
  { type: 'servicio', name: 'Consulta general', detail1: '30 min', detail2: 'Presencial' },
  { type: 'servicio', name: 'Nutrición', detail1: '30 min', detail2: 'Presencial / remota' },
  { type: 'servicio', name: 'Psicología preventiva', detail1: '30 min', detail2: 'Presencial' },
  { type: 'servicio', name: 'Orientación', detail1: '30 min', detail2: 'Presencial / remota' },
  { type: 'profesional', name: 'Dra. Laura Mendoza', detail1: 'Consulta general', detail2: 'Consultorio 2' },
  { type: 'profesional', name: 'Dr. Carlos Ibarra', detail1: 'Nutrición', detail2: 'Consultorio 3' },
  { type: 'profesional', name: 'Lic. Sofía Herrera', detail1: 'Psicología preventiva', detail2: 'Consultorio 4' },
  { type: 'profesional', name: 'Mtro. Diego Ramírez', detail1: 'Orientación', detail2: 'Consultorio 1' },
  { type: 'consultorio', name: 'Consultorio 1', detail1: 'Orientación', detail2: 'Mtro. Diego Ramírez' },
  { type: 'consultorio', name: 'Consultorio 2', detail1: 'Consulta general', detail2: 'Dra. Laura Mendoza' },
  { type: 'consultorio', name: 'Consultorio 3', detail1: 'Nutrición', detail2: 'Dr. Carlos Ibarra' },
  { type: 'consultorio', name: 'Consultorio 4', detail1: 'Psicología preventiva', detail2: 'Lic. Sofía Herrera' },
  { type: 'política', name: 'Duración de franja', detail1: '30 minutos por cita para todos los servicios.', detail2: '' },
  { type: 'política', name: 'Horario de atención', detail1: 'Lunes a viernes de 09:00 a 14:00 (cualquier fecha hábil futura y semana demo).', detail2: '' },
  { type: 'política', name: 'Cancelaciones y reprogramaciones', detail1: 'Permitidas únicamente desde estados "programada" o "confirmada".', detail2: '' },
  { type: 'política', name: 'Gestión de bloqueos', detail1: 'Los bloqueos retiran la disponibilidad pero no cancelan citas existentes automáticamente.', detail2: '' },
  { type: 'política', name: 'Restricción de franjas', detail1: 'Las franjas ocupadas o bloqueadas no se ofrecen a nuevas solicitudes.', detail2: '' },
]

export async function seedDemoDataInPayload(): Promise<string> {
  let createdUsers = 0

  // 1. Sembrar los 14 usuarios demo de forma idempotente
  for (const u of DEMO_USERS) {
    try {
      await payloadFetch(
        '/users',
        {
          method: 'POST',
          body: JSON.stringify({
            email: usernameToEmail(u.username),
            username: u.username,
            name: u.name,
            role: u.role,
            matricula: u.id || '',
            password: u.rawPass,
          }),
        },
        true
      )
      createdUsers++
    } catch {
      // Ya existe en Payload -> idempotente
    }
  }

  // 1b. Sembrar las cuentas del equipo y del Administrador (idempotente)
  for (const u of TEAM_USERS) {
    try {
      await payloadFetch(
        '/users',
        {
          method: 'POST',
          body: JSON.stringify({
            email: usernameToEmail(u.username),
            username: u.username,
            name: u.name,
            role: u.role,
            matricula: u.id || '',
            password: u.rawPass,
          }),
        },
        true
      )
      createdUsers++
    } catch {
      // Ya existe en Payload -> idempotente
    }
  }

  // 1c. Sembrar la configuración de la app (correo del encargado) si no existe
  await seedAppConfigInPayload()

  // 2. Sembrar los catálogos de P-07 de forma idempotente
  const createdCatalogItems = await seedCatalogItemsInPayload()

  return `Siembra completada (${createdUsers} usuarios nuevos verificados, ${createdCatalogItems} elementos de catálogo nuevos).`
}

// Crea el documento de configuración con el correo del encargado si aún no
// existe. Tolerante: si la colección no existe, no rompe la siembra.
export async function seedAppConfigInPayload(): Promise<void> {
  try {
    const res = await payloadFetch<PayloadListResponse<any>>('/app-config?limit=1', {}, true)
    if ((res.totalDocs ?? res.docs?.length ?? 0) > 0) return
    await payloadFetch(
      '/app-config',
      {
        method: 'POST',
        body: JSON.stringify({ approverEmail: DEFAULT_APPROVER_EMAIL }),
      },
      true
    )
  } catch {
    // La colección aún no existe en el backend: no se puede sembrar
  }
}

export async function seedCatalogItemsInPayload(): Promise<number> {
  let created = 0
  let existing: CatalogItem[] = []
  try {
    const res = await payloadFetch<PayloadListResponse<any>>('/catalog-items?limit=200')
    existing = res.docs.map(mapPayloadCatalogItem)
  } catch {
    // La colección aún no existe en el backend: no se puede sembrar
    return 0
  }

  for (const item of SEED_CATALOG_ITEMS) {
    const alreadyThere = existing.some((e) => e.type === item.type && e.name === item.name)
    if (alreadyThere) continue
    try {
      await payloadFetch('/catalog-items', {
        method: 'POST',
        body: JSON.stringify({
          type: item.type,
          name: item.name,
          detail1: item.detail1,
          detail2: item.detail2,
          status: 'activo',
        }),
      })
      created++
    } catch {
      // Si uno falla, se sigue con los demás
    }
  }
  return created
}
