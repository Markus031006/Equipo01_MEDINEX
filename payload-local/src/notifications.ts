// ============================================================================
// RF-10 — Notificaciones por correo (lógica pura, sin efectos secundarios)
// Este módulo NO importa nodemailer ni Payload: solo arma el contenido de los
// correos y decide qué correo toca según el cambio en la cita. Por eso se
// puede probar con Vitest sin mandar correos reales.
// ============================================================================

export type AppointmentEmailKind = 'creada' | 'confirmada' | 'reprogramada' | 'cancelada'

export interface AppointmentEmailData {
  folio: string
  patientName: string
  service: string
  professional: string
  date: string // 'YYYY-MM-DD'
  start: string // 'HH:MM'
  end: string // 'HH:MM'
  room?: string
}

export interface ComposedEmail {
  to: string
  subject: string
  text: string
  html: string
}

export const MEDINEX_SENDER_NAME = 'MEDINEX — Dirección de Bienestar Universitario'

// Formato de fecha igual al de la app (p. ej. '2026-12-03' → '3 dic 2026')
export function formatDateLabelEs(value: string): string {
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

export function isValidEmail(value: string | undefined | null): boolean {
  if (!value) return false
  const clean = value.trim()
  // Correo simple y válido: algo@dominio.ext (sin espacios)
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)
}

// El destinatario se resuelve así:
// 1. El campo de contacto de la cita, cuando es un correo válido (registro
//    asistido en P-03: "Teléfono o correo de contacto").
// 2. El correo del usuario registrado (por matrícula), cuando el contacto es
//    un teléfono o no hay contacto.
// 3. Sin correo válido → null (no se manda nada y se registra en log).
export function resolvePatientEmail(input: {
  contact?: string | null
  userEmail?: string | null
}): string | null {
  if (isValidEmail(input.contact)) return input.contact!.trim()
  if (isValidEmail(input.userEmail)) return input.userEmail!.trim()
  return null
}

const SUBJECTS: Record<AppointmentEmailKind, (folio: string) => string> = {
  creada: (folio) => `MEDINEX: tu cita ${folio} quedó registrada`,
  confirmada: (folio) => `MEDINEX: tu cita ${folio} está confirmada`,
  reprogramada: (folio) => `MEDINEX: tu cita ${folio} fue reprogramada`,
  cancelada: (folio) => `MEDINEX: tu cita ${folio} fue cancelada`,
}

const INTRO: Record<AppointmentEmailKind, string> = {
  creada:
    'Tu cita quedó registrada en MEDINEX. Te compartimos los datos de tu reserva:',
  confirmada:
    'Tu cita está confirmada. Te compartimos los datos para que no se te pase:',
  reprogramada:
    'Tu cita fue reprogramada. Estos son los datos actualizados de tu cita:',
  cancelada:
    'Tu cita fue cancelada. Te compartimos los datos de la cita cancelada para tu registro:',
}

// Arma el correo (asunto + texto plano + HTML). Devuelve null si el
// destinatario no es un correo válido.
export function composeAppointmentEmail(
  kind: AppointmentEmailKind,
  data: AppointmentEmailData,
  to: string
): ComposedEmail | null {
  if (!isValidEmail(to)) return null

  const dateLabel = formatDateLabelEs(data.date)
  const subject = SUBJECTS[kind](data.folio)
  const intro = INTRO[kind]
  const details: Array<[string, string]> = [
    ['Folio', data.folio],
    ['Paciente', data.patientName],
    ['Servicio', data.service],
    ['Profesional', data.professional],
    ['Fecha', dateLabel],
    ['Hora', `${data.start}–${data.end}`],
  ]
  if (data.room) details.push(['Consultorio', data.room])

  const textLines = [
    `Hola ${data.patientName},`,
    '',
    intro,
    '',
    ...details.map(([label, value]) => `${label}: ${value}`),
    '',
    'Este es un correo automático, por favor no respondas a este mensaje.',
    MEDINEX_SENDER_NAME,
  ]
  const text = textLines.join('\n')

  const htmlRows = details
    .map(
      ([label, value]) =>
        `<tr><td style="padding:4px 12px 4px 0;color:#555;">${label}</td><td style="padding:4px 0;"><strong>${value}</strong></td></tr>`
    )
    .join('')
  const html = [
    '<div style="font-family:Arial,sans-serif;max-width:480px;color:#222;">',
    '<h2 style="color:#1d4ed8;margin:0 0 8px;">MEDINEX</h2>',
    `<p>Hola ${data.patientName},</p>`,
    `<p>${intro}</p>`,
    `<table style="border-collapse:collapse;">${htmlRows}</table>`,
    '<p style="color:#555;font-size:12px;">Este es un correo automático, por favor no respondas a este mensaje.<br>MEDINEX — Dirección de Bienestar Universitario</p>',
    '</div>',
  ].join('')

  return { to: to.trim(), subject, text, html }
}

export interface AppointmentDocShape {
  status?: string
  date?: string
  start_time?: string
  end_time?: string
  room?: string
}

// Decide qué correo toca según el cambio en la cita (o null si no toca
// ninguno). Se revisa primero el cambio de fecha/hora: al reprogramar, el
// estado vuelve a "programada", así que la fecha manda sobre el estado.
export function detectAppointmentEmailKind(args: {
  operation: 'create' | 'update'
  previousDoc?: AppointmentDocShape | null
  doc: AppointmentDocShape
}): AppointmentEmailKind | null {
  const { operation, previousDoc, doc } = args
  if (operation === 'create') return 'creada'
  if (operation !== 'update' || !previousDoc) return null

  const dateChanged =
    previousDoc.date !== doc.date ||
    previousDoc.start_time !== doc.start_time ||
    previousDoc.end_time !== doc.end_time
  if (dateChanged) return 'reprogramada'

  if (previousDoc.status !== doc.status) {
    if (doc.status === 'confirmada') return 'confirmada'
    if (doc.status === 'cancelada') return 'cancelada'
  }

  return null
}
