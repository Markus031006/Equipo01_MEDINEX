import { payloadFetch, setAuthToken } from './payloadClient'
import { isValidEmail } from '../../payload-local/src/notifications'
import type { AccountRequestRole } from './accountRequests'
import { REGISTER_ROLES } from './accountRequests'

export type Role = 'Paciente' | 'Recepción' | 'Profesional' | 'Coordinación' | 'TI' | 'Administrador'

// Roles que se pueden elegir al crear cuenta (sin Administrador)
export type RegisterRole = AccountRequestRole | 'Paciente'

export interface Session {
  userId?: string
  username: string
  name: string
  role: Role
  id: string | null // Matrícula
  token?: string
}

export interface RegisterInput {
  name: string
  username: string
  id: string
  password: string
  confirmPassword: string
  email: string
  phone: string
  role: RegisterRole
}

export type RegisterResult =
  | { ok: true; username: string; pending?: boolean }
  | { ok: false; errors: Record<string, string> }

const SESSION_KEY = 'medinex_session'
const REMEMBER_KEY = 'medinex_remember_user'

// Dominio interno para satisfacer autenticación estándar de Payload si usa email + username
export function usernameToEmail(username: string): string {
  const clean = username.trim().toLowerCase()
  return clean.includes('@') ? clean : `${clean}@medinex.buap.mx`
}

export async function registerUser(input: RegisterInput): Promise<RegisterResult> {
  const errors: Record<string, string> = {}
  const name = input.name.trim()
  const username = input.username.trim().toLowerCase()
  const id = input.id.trim()
  const email = input.email.trim()
  const phone = input.phone.trim()
  const role: RegisterRole = (REGISTER_ROLES as string[]).includes(input.role) ? input.role : 'Paciente'

  if (!name) errors.name = 'Este campo es obligatorio'
  if (!username) errors.username = 'Este campo es obligatorio'
  else if (!/^[a-z0-9._]{4,20}$/.test(username)) {
    errors.username = 'Usa de 4 a 20 caracteres: minúsculas, números, punto o guion bajo.'
  }

  if (!id) errors.id = 'Este campo es obligatorio'
  else if (!/^\d{9}$/.test(id)) {
    errors.id = 'La matrícula debe tener 9 dígitos.'
  }

  if (!isValidEmail(email)) errors.email = 'Escribe un correo válido, por ejemplo nombre@correo.com.'
  if (!phone) errors.phone = 'Escribe tu número de teléfono'

  if (!input.password) errors.password = 'Este campo es obligatorio'
  else if (input.password.length < 8 || !/[A-Za-z]/.test(input.password) || !/\d/.test(input.password)) {
    errors.password = 'Mínimo 8 caracteres, con al menos una letra y un número.'
  }

  if (!input.confirmPassword) errors.confirmPassword = 'Este campo es obligatorio'
  else if (input.confirmPassword !== input.password) {
    errors.confirmPassword = 'Las contraseñas no coinciden.'
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  // Cuentas de personal (Recepción, Profesional, Coordinación, TI): no se
  // crean directo; se manda una solicitud que Coordinación o el
  // Administrador aprueba o rechaza en P-12. La contraseña se guarda en la
  // solicitud solo para crear la cuenta al aprobarla; nunca se manda por
  // correo ni se muestra en la interfaz.
  if (role !== 'Paciente') {
    try {
      await payloadFetch(
        '/account-requests',
        {
          method: 'POST',
          body: JSON.stringify({
            nombre: name,
            correo: email,
            telefono: phone,
            usuario: username,
            rol: role,
            estado: 'pendiente',
            contrasena: input.password,
            matricula: id,
          }),
        },
        true
      )
      return { ok: true, username, pending: true }
    } catch (err: any) {
      const msg = String(err?.message || '')
      if (msg.toLowerCase().includes('usuario') || msg.toLowerCase().includes('duplicate')) {
        return { ok: false, errors: { username: 'Ese nombre de usuario ya está registrado o tiene una solicitud pendiente.' } }
      }
      return { ok: false, errors: { form: msg || 'No se pudo enviar la solicitud al servidor.' } }
    }
  }

  try {
    await payloadFetch(
      '/users',
      {
        method: 'POST',
        body: JSON.stringify({
          email: usernameToEmail(username),
          username,
          name,
          role: 'Paciente',
          matricula: id,
          password: input.password,
        }),
      },
      true
    )
    return { ok: true, username }
  } catch (err: any) {
    const msg = String(err?.message || '')
    if (msg.toLowerCase().includes('username') || msg.toLowerCase().includes('email') || msg.toLowerCase().includes('duplicate')) {
      return { ok: false, errors: { username: 'Ese nombre de usuario o matrícula ya está registrado.' } }
    }
    return { ok: false, errors: { form: msg || 'No se pudo registrar la cuenta en Payload CMS.' } }
  }
}

export async function loginUser(username: string, password: string): Promise<Session | null> {
  const cleanUser = username.trim().toLowerCase()
  if (!cleanUser || !password) return null

  try {
    // Payload autentica nativamente por email o username según configuración; enviamos ambos o email derivado
    const res = await payloadFetch<{
      token: string
      user: {
        id: string
        username?: string
        email?: string
        name: string
        role: Role
        matricula?: string | null
      }
    }>(
      '/users/login',
      {
        method: 'POST',
        body: JSON.stringify({
          email: usernameToEmail(cleanUser),
          password,
        }),
      },
      true
    )

    if (!res?.token || !res?.user) return null

    setAuthToken(res.token)
    const session: Session = {
      userId: res.user.id,
      username: res.user.username || cleanUser,
      name: res.user.name,
      role: res.user.role,
      id: res.user.matricula ?? null,
      token: res.token,
    }
    setSession(session)
    return session
  } catch {
    return null
  }
}

export function getSession(): Session | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

export function setSession(session: Session): void {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
    if (session.token) {
      setAuthToken(session.token)
    }
  } catch {
    // sin almacenamiento
  }
}

export function clearSession(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY)
    setAuthToken(null)
  } catch {
    // nada que limpiar
  }
}

export function getRememberedUser(): string {
  try {
    return localStorage.getItem(REMEMBER_KEY) ?? ''
  } catch {
    return ''
  }
}

export function setRememberedUser(username: string | null): void {
  try {
    if (username) localStorage.setItem(REMEMBER_KEY, username)
    else localStorage.removeItem(REMEMBER_KEY)
  } catch {
    // sin almacenamiento
  }
}
