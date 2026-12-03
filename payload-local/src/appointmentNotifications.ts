// ============================================================================
// RF-10 — Hook afterChange de Appointments: manda el aviso por correo cuando
// una cita se crea, se confirma, se reprograma o se cancela.
// No cambia ninguna regla de negocio: solo observa el cambio y, si toca,
// manda el correo. Cualquier fallo de correo se registra en log y nunca
// interrumpe la operación de la cita.
// ============================================================================
import {
  composeAppointmentEmail,
  detectAppointmentEmailKind,
  resolvePatientEmail,
  type AppointmentEmailData,
} from './notifications'
import { isMailConfigured, sendAppointmentEmail } from './mailer'

function warn(req: any, message: string): void {
  try {
    req?.payload?.logger?.warn?.(message)
  } catch {
    // Sin logger disponible
  }
  console.warn(message)
}

export async function appointmentAfterChange(args: {
  doc: any
  previousDoc?: any
  operation: 'create' | 'update'
  req?: any
}): Promise<void> {
  const { doc, previousDoc, operation, req } = args
  try {
    const kind = detectAppointmentEmailKind({ operation, previousDoc, doc })
    if (!kind) return

    if (!isMailConfigured()) {
      warn(
        req,
        `[RF-10] Correo no configurado (faltan GMAIL_USER o GMAIL_APP_PASSWORD); no se envió el aviso de la cita ${doc?.folio}.`
      )
      return
    }

    // Correo del paciente: primero el campo de contacto de la cita (registro
    // asistido), si no, el correo del usuario registrado con esa matrícula.
    let userEmail: string | null = null
    try {
      const found = await req.payload.find({
        collection: 'users',
        where: { matricula: { equals: doc.patient_id } },
        limit: 1,
      })
      userEmail = found?.docs?.[0]?.email ?? null
    } catch {
      userEmail = null
    }

    const to = resolvePatientEmail({ contact: doc.contact, userEmail })
    if (!to) {
      warn(
        req,
        `[RF-10] Sin correo válido para la cita ${doc?.folio} (paciente ${doc?.patient_name}); no se envió el aviso.`
      )
      return
    }

    const data: AppointmentEmailData = {
      folio: doc.folio,
      patientName: doc.patient_name,
      service: doc.service,
      professional: doc.professional,
      date: doc.date,
      start: doc.start_time,
      end: doc.end_time,
      room: doc.room || undefined,
    }
    const composed = composeAppointmentEmail(kind, data, to)
    if (!composed) return

    // Se espera el envío para garantizar que el aviso salga antes de
    // responder, con timeouts en el transporte para no colgar la API.
    const sent = await sendAppointmentEmail(composed)
    if (!sent) {
      warn(req, `[RF-10] No se pudo enviar el aviso de la cita ${doc.folio} a ${to}.`)
    }
  } catch (err) {
    warn(req, `[RF-10] Error en la notificación de la cita ${doc?.folio}: ${err}`)
  }
}
