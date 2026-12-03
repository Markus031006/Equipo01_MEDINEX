// RF-10 — Correo de notificación preguardado (P-02): se pide una sola vez,
// queda prellenado y se puede editar. Sin efectos de red ni envío de correos.
import { describe, expect, it, afterEach } from 'vitest'
import {
  NOTIFICATION_EMAIL_STORAGE_KEY,
  loadSavedNotificationEmail,
  resolveBookingNotificationEmail,
  resolveNotificationEmail,
  saveNotificationEmail,
} from './notificationEmail'

const REGISTRADO = 'markus@medinex.buap.mx'

// CP-20: prellenado del correo (guardado válido manda; si no, el registrado)
describe('CP-20: prellenado del correo de notificación', () => {
  it('usa el correo guardado cuando es válido', () => {
    expect(resolveNotificationEmail('ana.torres@correo.com', REGISTRADO)).toBe('ana.torres@correo.com')
  })

  it('recorta espacios del correo guardado', () => {
    expect(resolveNotificationEmail('  ana.torres@correo.com  ', REGISTRADO)).toBe('ana.torres@correo.com')
  })

  it('usa el registrado cuando no hay nada guardado', () => {
    expect(resolveNotificationEmail(null, REGISTRADO)).toBe(REGISTRADO)
    expect(resolveNotificationEmail('', REGISTRADO)).toBe(REGISTRADO)
    expect(resolveNotificationEmail('   ', REGISTRADO)).toBe(REGISTRADO)
  })

  it('usa el registrado cuando lo guardado no es un correo válido', () => {
    expect(resolveNotificationEmail('55 1234 5678', REGISTRADO)).toBe(REGISTRADO)
    expect(resolveNotificationEmail('no-es-correo', REGISTRADO)).toBe(REGISTRADO)
  })
})

// CP-21: validación del correo al confirmar la reserva
describe('CP-21: validación del correo al confirmar', () => {
  it('vacío usa el correo registrado, sin error', () => {
    expect(resolveBookingNotificationEmail('', REGISTRADO)).toEqual({ email: REGISTRADO, error: null })
    expect(resolveBookingNotificationEmail('   ', REGISTRADO)).toEqual({ email: REGISTRADO, error: null })
  })

  it('válido usa ese correo, sin error, recortado', () => {
    expect(resolveBookingNotificationEmail('  ana.torres@correo.com ', REGISTRADO)).toEqual({
      email: 'ana.torres@correo.com',
      error: null,
    })
  })

  it('inválido devuelve error y no usa el correo', () => {
    const res = resolveBookingNotificationEmail('no-es-correo', REGISTRADO)
    expect(res.email).toBe('')
    expect(res.error).not.toBeNull()
    expect(resolveBookingNotificationEmail('55 1234 5678', REGISTRADO).error).not.toBeNull()
  })
})

// CP-22: guardado y lectura en localStorage
describe('CP-22: correo preguardado en localStorage', () => {
  function fakeStorage() {
    const data: Record<string, string> = {}
    return {
      getItem: (key: string) => (key in data ? data[key] : null),
      setItem: (key: string, value: string) => {
        data[key] = value
      },
    }
  }

  afterEach(() => {
    delete (globalThis as any).window
  })

  it('sin window no hay nada guardado y guardar no lanza', () => {
    expect(loadSavedNotificationEmail()).toBeNull()
    expect(() => saveNotificationEmail('ana.torres@correo.com')).not.toThrow()
  })

  it('guarda y lee el correo con la clave del módulo', () => {
    const storage = fakeStorage()
    ;(globalThis as any).window = { localStorage: storage }
    saveNotificationEmail('ana.torres@correo.com')
    expect(storage.getItem(NOTIFICATION_EMAIL_STORAGE_KEY)).toBe('ana.torres@correo.com')
    expect(loadSavedNotificationEmail()).toBe('ana.torres@correo.com')
  })

  it('guarda el correo recortado y sobreescribe el anterior', () => {
    const storage = fakeStorage()
    ;(globalThis as any).window = { localStorage: storage }
    saveNotificationEmail('ana.torres@correo.com')
    saveNotificationEmail('  otro@correo.com ')
    expect(loadSavedNotificationEmail()).toBe('otro@correo.com')
  })
})
