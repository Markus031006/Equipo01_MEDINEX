// ============================================================================
// RF-10 — Correo de notificación preguardado (P-02): se pide una sola vez,
// queda prellenado y se puede editar. Lógica pura y acceso tolerante a
// localStorage (si no hay window o falla, no se interrumpe la reserva).
// Este módulo NO manda correos: solo resuelve, valida y guarda el correo.
// ============================================================================
import { isValidEmail } from '../../payload-local/src/notifications'

export const NOTIFICATION_EMAIL_STORAGE_KEY = 'medinex_notification_email'

// Prefill del campo: el correo guardado la última vez manda cuando es válido;
// si no hay nada guardado o no es válido, se usa el correo registrado.
export function resolveNotificationEmail(
  savedEmail: string | null | undefined,
  registeredEmail: string
): string {
  const saved = (savedEmail ?? '').trim()
  return isValidEmail(saved) ? saved : registeredEmail
}

// Validación al confirmar la reserva: vacío usa el registrado; con texto
// debe ser un correo válido, si no, devuelve el error para mostrarlo.
export function resolveBookingNotificationEmail(
  input: string,
  registeredEmail: string
): { email: string; error: string | null } {
  const clean = input.trim()
  if (!clean) return { email: registeredEmail, error: null }
  if (!isValidEmail(clean)) {
    return { email: '', error: 'Escribe un correo válido, por ejemplo nombre@correo.com.' }
  }
  return { email: clean, error: null }
}

// Lectura tolerante del correo guardado (null cuando no hay window,
// no hay localStorage o no hay nada guardado).
export function loadSavedNotificationEmail(): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null
    return window.localStorage.getItem(NOTIFICATION_EMAIL_STORAGE_KEY)
  } catch {
    return null
  }
}

// Guardado tolerante del correo usado (para prellenarlo la próxima vez).
// Nunca lanza: si no se puede guardar, la reserva sigue igual.
export function saveNotificationEmail(email: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return
    window.localStorage.setItem(NOTIFICATION_EMAIL_STORAGE_KEY, email.trim())
  } catch {
    // No interrumpir la reserva si no se puede guardar el correo.
  }
}
