// ============================================================================
// RF-10 — Envío de correos con Nodemailer (Gmail SMTP)
// Las credenciales salen SOLO de variables de entorno; nunca se escriben en
// el código. Si no están configuradas, no se intenta enviar nada.
//   GMAIL_USER            correo remitente (p. ej. medinexavisos@gmail.com)
//   GMAIL_APP_PASSWORD    contraseña de aplicación de esa cuenta de Gmail
// Para pruebas locales se pueden sobreescribir el servidor SMTP:
//   SMTP_HOST (por defecto smtp.gmail.com), SMTP_PORT (por defecto 465),
//   SMTP_SECURE (por defecto true; false para un servidor local sin TLS)
// ============================================================================
import nodemailer from 'nodemailer'
import type { Transporter } from 'nodemailer'
import type { ComposedEmail } from './notifications'

export const DEFAULT_SENDER = 'medinexavisos@gmail.com'

export function getMailConfig(): { user: string; appPassword: string } | null {
  const user = (process.env.GMAIL_USER || '').trim()
  const appPassword = (process.env.GMAIL_APP_PASSWORD || '').trim()
  if (!user || !appPassword) return null
  return { user, appPassword }
}

export function isMailConfigured(): boolean {
  return getMailConfig() !== null
}

let transporter: Transporter | null = null

function buildTransporter(user: string, appPassword: string): Transporter {
  const host = (process.env.SMTP_HOST || 'smtp.gmail.com').trim()
  const port = Number(process.env.SMTP_PORT || 465)
  const secure = (process.env.SMTP_SECURE || 'true').trim().toLowerCase() !== 'false'
  return nodemailer.createTransport({
    host,
    port: Number.isFinite(port) && port > 0 ? port : 465,
    secure,
    auth: { user, pass: appPassword },
    // Evita que un servidor lento deje colgada la respuesta de la API
    connectionTimeout: 10000,
    socketTimeout: 10000,
  })
}

// Manda un correo ya armado. Devuelve true si se envió, false si no (falta
// de configuración o error de envío). Nunca lanza: un fallo de correo no
// debe tumbar la creación ni el cambio de estado de una cita o solicitud.
export async function sendEmail(email: ComposedEmail): Promise<boolean> {
  const config = getMailConfig()
  if (!config) {
    console.warn(
      '[Correo] No configurado (faltan GMAIL_USER o GMAIL_APP_PASSWORD); no se envió el aviso.'
    )
    return false
  }

  try {
    if (!transporter) transporter = buildTransporter(config.user, config.appPassword)
    await transporter.sendMail({
      from: `"MEDINEX" <${config.user}>`,
      to: email.to,
      subject: email.subject,
      text: email.text,
      html: email.html,
    })
    return true
  } catch (err) {
    console.warn(`[Correo] No se pudo enviar el correo a ${email.to}:`, err)
    // El transporte pudo quedar en mal estado; se recrea en el próximo envío
    transporter = null
    return false
  }
}

export async function sendAppointmentEmail(email: ComposedEmail): Promise<boolean> {
  return sendEmail(email)
}
