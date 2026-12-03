import { describe, it, expect } from 'vitest'
import { usernameToEmail } from './authStore'

describe('usernameToEmail', () => {
  it('CP-04 aceptación: convierte un usuario sin @ a su correo interno', () => {
    expect(usernameToEmail('markus')).toBe('markus@medinex.buap.mx')
  })

  it('CP-04 normalización: quita espacios y pasa a minúsculas antes de agregar el dominio', () => {
    expect(usernameToEmail('  Markus ')).toBe('markus@medinex.buap.mx')
  })

  it('CP-04 negativo: conserva un correo que ya trae @ sin agregarle el dominio', () => {
    expect(usernameToEmail('ana@buap.mx')).toBe('ana@buap.mx')
    expect(usernameToEmail('Ana.Torres@correo.com')).toBe('ana.torres@correo.com')
  })
})
