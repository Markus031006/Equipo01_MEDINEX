// ============================================================================
// Solicitudes de cuentas del personal (P-12) — Hook afterChange de
// AccountRequests.
// - Al crear: avisa por correo a todos los usuarios con rol Coordinación y al
//   correo del encargado guardado en AppConfig (sin duplicados). La
//   contraseña NUNCA se incluye en ningún correo.
// - Al aprobar: crea la cuenta del usuario con los datos de la solicitud y
//   avisa al solicitante de que su cuenta está activa.
// - Al rechazar: avisa al solicitante de que su petición fue denegada.
// Un fallo de correo se registra en log y nunca interrumpe la operación. Si
// la creación de la cuenta falla al aprobar, la aprobación no se completa
// (se lanza el error para que el estado no quede como aprobado sin cuenta).
// ============================================================================
import {
  composeAccountRequestApproved,
  composeAccountRequestNotice,
  composeAccountRequestRejected,
  resolveAccountRequestRecipients,
  DEFAULT_APPROVER_EMAIL,
  type AccountRequestEmailData,
} from './notifications'
import { isMailConfigured, sendEmail } from './mailer'

function warn(req: any, message: string): void {
  try {
    req?.payload?.logger?.warn?.(message)
  } catch {
    // Sin logger disponible
  }
  console.warn(message)
}

// Dominio interno para el correo de acceso de Payload (igual que en el
// frontend: usuario@medinex.buap.mx)
function usernameToEmail(username: string): string {
  const clean = (username || '').trim().toLowerCase()
  return clean.includes('@') ? clean : `${clean}@medinex.buap.mx`
}

function toEmailData(doc: any): AccountRequestEmailData {
  return {
    nombre: doc?.nombre || '',
    correo: doc?.correo || '',
    telefono: doc?.telefono || '',
    usuario: doc?.usuario || '',
    rol: doc?.rol || '',
  }
}

async function getApproverEmail(req: any): Promise<string> {
  try {
    // overrideAccess: el hook corre con la sesión de quien solicita (sin
    // autenticar); la lectura de la configuración es interna y confiable.
    const found = await req.payload.find({
      collection: 'app-config',
      limit: 1,
      overrideAccess: true,
    })
    const email = (found?.docs?.[0]?.approverEmail || '').trim()
    return email || DEFAULT_APPROVER_EMAIL
  } catch {
    return DEFAULT_APPROVER_EMAIL
  }
}

async function getCoordinacionEmails(req: any): Promise<string[]> {
  try {
    // overrideAccess: igual que arriba; sin él, una solicitud sin sesión no
    // podría leer los correos de Coordinación para avisarles.
    const found = await req.payload.find({
      collection: 'users',
      where: { role: { equals: 'Coordinación' } },
      limit: 100,
      overrideAccess: true,
    })
    return (found?.docs || []).map((u: any) => u?.email).filter(Boolean)
  } catch {
    return []
  }
}

export async function accountRequestAfterChange(args: {
  doc: any
  previousDoc?: any
  operation: 'create' | 'update'
  req?: any
}): Promise<void> {
  const { doc, previousDoc, operation, req } = args
  if (!doc || !req?.payload) return

  // --- Nueva solicitud: avisar al encargado y a Coordinación ---
  // Un fallo aquí nunca interrumpe la creación de la solicitud.
  if (operation === 'create') {
    try {
      if (!isMailConfigured()) {
        warn(
          req,
          '[Cuentas] Correo no configurado (faltan GMAIL_USER o GMAIL_APP_PASSWORD); no se avisó la solicitud nueva.'
        )
        return
      }
      const [coordEmails, approverEmail] = await Promise.all([
        getCoordinacionEmails(req),
        getApproverEmail(req),
      ])
      const recipients = resolveAccountRequestRecipients(coordEmails, approverEmail)
      if (recipients.length === 0) {
        warn(req, '[Cuentas] Sin destinatarios válidos para avisar la solicitud nueva.')
        return
      }
      const data = toEmailData(doc)
      for (const to of recipients) {
        const composed = composeAccountRequestNotice(data, to)
        if (!composed) continue
        const sent = await sendEmail(composed)
        if (!sent) warn(req, `[Cuentas] No se pudo avisar la solicitud nueva a ${to}.`)
      }
    } catch (err) {
      warn(req, `[Cuentas] Error al avisar la solicitud nueva ${doc?.id}: ${err}`)
    }
    return
  }

  // --- Cambio de estado: solo actuar cuando el estado cambió ---
  if (operation !== 'update' || !previousDoc || previousDoc.estado === doc.estado) return
  const data = toEmailData(doc)

  if (doc.estado === 'aprobada') {
    // Crear la cuenta con los datos de la solicitud. Si falla, la
    // aprobación no se completa para no dejar una solicitud aprobada
    // sin cuenta.
    try {
      await req.payload.create({
        collection: 'users',
        data: {
          email: usernameToEmail(doc.usuario),
          username: String(doc.usuario || '').trim().toLowerCase(),
          name: doc.nombre,
          role: doc.rol,
          matricula: doc.matricula || '',
          password: doc.contrasena,
        },
        overrideAccess: true,
      })
    } catch (err) {
      warn(req, `[Cuentas] No se pudo crear la cuenta de ${doc.usuario} al aprobar: ${err}`)
      throw err
    }

    // La contraseña queda guardada en la solicitud (se necesita solo para
    // crear la cuenta al aprobar). No se borra: el campo es obligatorio en
    // Payload y un valor vacío no pasa la validación. Nunca se muestra en la
    // interfaz ni se manda por correo.

    try {
      if (!isMailConfigured()) {
        warn(req, '[Cuentas] Correo no configurado; no se avisó la aprobación al solicitante.')
        return
      }
      const composed = composeAccountRequestApproved(data, data.correo)
      if (composed) {
        const sent = await sendEmail(composed)
        if (!sent) warn(req, `[Cuentas] No se pudo avisar la aprobación a ${data.correo}.`)
      }
    } catch (err) {
      warn(req, `[Cuentas] Error al avisar la aprobación a ${data.correo}: ${err}`)
    }
    return
  }

  if (doc.estado === 'rechazada') {
    try {
      if (!isMailConfigured()) {
        warn(req, '[Cuentas] Correo no configurado; no se avisó el rechazo al solicitante.')
        return
      }
      const composed = composeAccountRequestRejected(data, data.correo)
      if (composed) {
        const sent = await sendEmail(composed)
        if (!sent) warn(req, `[Cuentas] No se pudo avisar el rechazo a ${data.correo}.`)
      }
    } catch (err) {
      warn(req, `[Cuentas] Error al avisar el rechazo a ${data.correo}: ${err}`)
    }
    return
  }
}
