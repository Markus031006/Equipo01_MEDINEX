import { describe, expect, it } from 'vitest'
import {
  composeAppointmentEmail,
  detectAppointmentEmailKind,
  formatDateLabelEs,
  isValidEmail,
  resolvePatientEmail,
  type AppointmentEmailData,
} from '../../payload-local/src/notifications'

const baseData: AppointmentEmailData = {
  folio: 'CIT-0001',
  patientName: 'Markus Hernández',
  service: 'Consulta general',
  professional: 'Dra. Laura Mendoza',
  date: '2026-12-03',
  start: '09:00',
  end: '09:30',
  room: 'Consultorio 2',
}

// CP-14: correo de cita creada (confirmación de reserva)
describe('CP-14: correo de cita creada', () => {
  it('arma asunto y cuerpo con folio, servicio, profesional, fecha y hora', () => {
    const email = composeAppointmentEmail('creada', baseData, 'markus@medinex.buap.mx')
    expect(email).not.toBeNull()
    expect(email!.to).toBe('markus@medinex.buap.mx')
    expect(email!.subject).toContain('CIT-0001')
    expect(email!.subject).toContain('MEDINEX')
    expect(email!.text).toContain('Markus Hernández')
    expect(email!.text).toContain('Consulta general')
    expect(email!.text).toContain('Dra. Laura Mendoza')
    expect(email!.text).toContain('3 dic 2026')
    expect(email!.text).toContain('09:00')
    expect(email!.text).toContain('09:30')
    expect(email!.text).toContain('Consultorio 2')
    expect(email!.html).toContain('CIT-0001')
    expect(email!.html).toContain('MEDINEX')
  })

  it('no arma el correo si el destinatario no es un correo válido', () => {
    expect(composeAppointmentEmail('creada', baseData, 'no-es-correo')).toBeNull()
    expect(composeAppointmentEmail('creada', baseData, '')).toBeNull()
  })
})

// CP-15: asuntos y cuerpos de confirmada, reprogramada y cancelada
describe('CP-15: correos de confirmación, reprogramación y cancelación', () => {
  it('confirmada: asunto y cuerpo dicen que la cita está confirmada', () => {
    const email = composeAppointmentEmail('confirmada', baseData, 'markus@medinex.buap.mx')
    expect(email!.subject).toContain('confirmada')
    expect(email!.subject).toContain('CIT-0001')
    expect(email!.text).toContain('confirmada')
    expect(email!.text).toContain('3 dic 2026')
  })

  it('reprogramada: asunto y cuerpo dicen que la cita fue reprogramada e incluyen la nueva fecha y hora', () => {
    const nueva: AppointmentEmailData = { ...baseData, date: '2026-12-04', start: '11:00', end: '11:30' }
    const email = composeAppointmentEmail('reprogramada', nueva, 'markus@medinex.buap.mx')
    expect(email!.subject).toContain('reprogramada')
    expect(email!.text).toContain('reprogramada')
    expect(email!.text).toContain('4 dic 2026')
    expect(email!.text).toContain('11:00')
  })

  it('cancelada: asunto y cuerpo dicen que la cita fue cancelada', () => {
    const email = composeAppointmentEmail('cancelada', baseData, 'markus@medinex.buap.mx')
    expect(email!.subject).toContain('cancelada')
    expect(email!.text).toContain('cancelada')
    expect(email!.text).toContain('CIT-0001')
  })
})

// CP-16: validación de correo del destinatario
describe('CP-16: validación de correo', () => {
  it('acepta correos válidos', () => {
    expect(isValidEmail('markus@medinex.buap.mx')).toBe(true)
    expect(isValidEmail('ana.torres@correo.com')).toBe(true)
    expect(isValidEmail('medinexavisos@gmail.com')).toBe(true)
  })

  it('rechaza teléfonos, textos y vacíos', () => {
    expect(isValidEmail('55 1234 5678')).toBe(false)
    expect(isValidEmail('5512345678')).toBe(false)
    expect(isValidEmail('no-es-correo')).toBe(false)
    expect(isValidEmail('')).toBe(false)
    expect(isValidEmail(undefined)).toBe(false)
    expect(isValidEmail(null)).toBe(false)
    expect(isValidEmail('markus@')).toBe(false)
  })
})

// CP-17: resolución del destinatario (contacto del registro asistido vs. usuario)
describe('CP-17: resolución del destinatario', () => {
  it('prefiere el correo del campo de contacto cuando es un correo válido', () => {
    expect(
      resolvePatientEmail({ contact: 'paciente@correo.com', userEmail: 'markus@medinex.buap.mx' })
    ).toBe('paciente@correo.com')
  })

  it('usa el correo del usuario cuando el contacto es un teléfono', () => {
    expect(
      resolvePatientEmail({ contact: '55 1234 5678', userEmail: 'markus@medinex.buap.mx' })
    ).toBe('markus@medinex.buap.mx')
  })

  it('devuelve null cuando no hay ningún correo válido', () => {
    expect(resolvePatientEmail({ contact: '55 1234 5678', userEmail: null })).toBeNull()
    expect(resolvePatientEmail({})).toBeNull()
    expect(resolvePatientEmail({ contact: '', userEmail: '' })).toBeNull()
  })
})

// CP-18: qué correo toca según el cambio en la cita
describe('CP-18: detección del tipo de correo según el cambio', () => {
  const doc = { status: 'programada', date: '2026-12-03', start_time: '09:00', end_time: '09:30' }

  it('crear una cita → correo de creada', () => {
    expect(detectAppointmentEmailKind({ operation: 'create', doc })).toBe('creada')
  })

  it('cambiar la fecha u hora → correo de reprogramada (aunque el estado vuelva a programada)', () => {
    expect(
      detectAppointmentEmailKind({
        operation: 'update',
        previousDoc: { status: 'confirmada', date: '2026-12-03', start_time: '09:00', end_time: '09:30' },
        doc: { status: 'programada', date: '2026-12-04', start_time: '11:00', end_time: '11:30' },
      })
    ).toBe('reprogramada')
  })

  it('cambiar el estado a confirmada → correo de confirmada', () => {
    expect(
      detectAppointmentEmailKind({
        operation: 'update',
        previousDoc: doc,
        doc: { ...doc, status: 'confirmada' },
      })
    ).toBe('confirmada')
  })

  it('cambiar el estado a cancelada → correo de cancelada', () => {
    expect(
      detectAppointmentEmailKind({
        operation: 'update',
        previousDoc: doc,
        doc: { ...doc, status: 'cancelada' },
      })
    ).toBe('cancelada')
  })

  it('cambios que no son notificación (atendida, solo consultorio) → sin correo', () => {
    expect(
      detectAppointmentEmailKind({
        operation: 'update',
        previousDoc: { ...doc, status: 'confirmada' },
        doc: { ...doc, status: 'atendida' },
      })
    ).toBeNull()
    expect(
      detectAppointmentEmailKind({
        operation: 'update',
        previousDoc: doc,
        doc: { ...doc, room: 'Consultorio 5' },
      })
    ).toBeNull()
  })
})

// Formato de fecha en español (igual que en la app)
describe('formato de fecha en español', () => {
  it('2026-12-03 → 3 dic 2026', () => {
    expect(formatDateLabelEs('2026-12-03')).toBe('3 dic 2026')
  })

  it('devuelve el valor tal cual si no es una fecha válida', () => {
    expect(formatDateLabelEs('no-fecha')).toBe('no-fecha')
  })
})

// CP-19: sin credenciales, el envío falla con gracia (no lanza, no manda nada)
describe('CP-19: envío sin credenciales configuradas', () => {
  it('isMailConfigured es false y sendAppointmentEmail devuelve false sin lanzar', async () => {
    const { isMailConfigured, sendAppointmentEmail } = await import(
      '../../payload-local/src/mailer'
    )
    const savedUser = process.env.GMAIL_USER
    const savedPass = process.env.GMAIL_APP_PASSWORD
    delete process.env.GMAIL_USER
    delete process.env.GMAIL_APP_PASSWORD
    try {
      expect(isMailConfigured()).toBe(false)
      const sent = await sendAppointmentEmail({
        to: 'markus@medinex.buap.mx',
        subject: 'prueba',
        text: 'prueba',
        html: '<p>prueba</p>',
      })
      expect(sent).toBe(false)
    } finally {
      if (savedUser !== undefined) process.env.GMAIL_USER = savedUser
      if (savedPass !== undefined) process.env.GMAIL_APP_PASSWORD = savedPass
    }
  })
})
