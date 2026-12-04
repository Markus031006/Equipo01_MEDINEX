import type { CollectionConfig } from 'payload'
import { appointmentAfterChange } from './appointmentNotifications'
import { accountRequestAfterChange } from './accountRequestNotifications'

const isAuthenticated = ({ req: { user } }: any) => Boolean(user)

// Coordinación y TI administran los catálogos (P-07); el resto solo los lee
const isCatalogAdmin = ({ req: { user } }: any) =>
  Boolean(user) && (user.role === 'Coordinación' || user.role === 'TI')

// Coordinación y el Administrador gestionan la configuración de la app
// (por ejemplo, el correo del encargado de aprobar cuentas)
const isConfigAdmin = ({ req: { user } }: any) =>
  Boolean(user) && (user.role === 'Coordinación' || user.role === 'Administrador')

export const CatalogItems: CollectionConfig = {
  slug: 'catalog-items',
  access: {
    read: isAuthenticated,
    create: isCatalogAdmin,
    update: isCatalogAdmin,
    delete: () => false, // No se borra físicamente: se desactiva (estado inactivo)
  },
  fields: [
    {
      name: 'type',
      type: 'select',
      required: true,
      options: ['servicio', 'profesional', 'consultorio', 'política'],
    },
    { name: 'name', type: 'text', required: true },
    { name: 'detail1', type: 'text' },
    { name: 'detail2', type: 'text' },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'activo',
      options: ['activo', 'inactivo'],
    },
  ],
}

export const Users: CollectionConfig = {
  slug: 'users',
  auth: true,
  access: {
    create: () => true, // Permite autorregistro de Pacientes y siembra
    read: isAuthenticated,
    update: isAuthenticated,
    delete: isAuthenticated,
  },
  fields: [
    { name: 'username', type: 'text', required: true, unique: true },
    { name: 'name', type: 'text', required: true },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'Paciente',
      options: ['Paciente', 'Recepción', 'Profesional', 'Coordinación', 'TI', 'Administrador'],
    },
    { name: 'matricula', type: 'text' },
  ],
}

export const Appointments: CollectionConfig = {
  slug: 'appointments',
  access: {
    read: isAuthenticated,
    create: isAuthenticated,
    update: isAuthenticated,
    delete: isAuthenticated,
  },
  // RF-10: avisa por correo al paciente cuando la cita se crea, se confirma,
  // se reprograma o se cancela. El hook solo observa; no cambia reglas.
  hooks: {
    afterChange: [appointmentAfterChange],
  },
  fields: [
    { name: 'folio', type: 'text', required: true, unique: true },
    { name: 'patient_name', type: 'text', required: true },
    { name: 'patient_id', type: 'text', required: true },
    { name: 'contact', type: 'text' },
    { name: 'user_type', type: 'text' },
    { name: 'professional', type: 'text', required: true },
    { name: 'service', type: 'text', required: true },
    { name: 'date', type: 'text', required: true },
    { name: 'start_time', type: 'text', required: true },
    { name: 'end_time', type: 'text', required: true },
    { name: 'room', type: 'text' },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'programada',
      options: ['programada', 'confirmada', 'atendida', 'no presentada', 'cancelada'],
    },
    { name: 'channel', type: 'text' },
    { name: 'created_by', type: 'text' },
  ],
}

export const ScheduleBlocks: CollectionConfig = {
  slug: 'schedule-blocks',
  access: {
    read: isAuthenticated,
    create: isAuthenticated,
    update: isAuthenticated,
    delete: isAuthenticated,
  },
  fields: [
    { name: 'professional', type: 'text', required: true },
    { name: 'start_date', type: 'text', required: true },
    { name: 'end_date', type: 'text', required: true },
    { name: 'start_time', type: 'text', required: true },
    { name: 'end_time', type: 'text', required: true },
    {
      name: 'reason',
      type: 'select',
      required: true,
      options: ['Capacitación', 'Ausencia', 'Indisponibilidad'],
    },
    { name: 'detail', type: 'text' },
  ],
}

export const AuditLog: CollectionConfig = {
  slug: 'audit-log',
  access: {
    read: isAuthenticated,
    create: isAuthenticated,
    update: () => false, // Bitácora inmutable
    delete: () => false,
  },
  fields: [
    { name: 'actor', type: 'text', required: true },
    { name: 'actor_role', type: 'text' },
    { name: 'action', type: 'text', required: true },
    { name: 'target', type: 'text' },
    { name: 'result', type: 'select', options: ['Exitoso', 'Rechazado'] },
  ],
}

// Solicitudes de cuentas del personal: quien quiere crear una cuenta con un
// rol de personal (Recepción, Profesional, Coordinación o TI) no se registra
// directo; su solicitud queda 'pendiente' hasta que Coordinación o el
// Administrador la apruebe o la rechace en P-12. La contraseña se guarda en
// la solicitud solo para crear la cuenta al aprobarla; NUNCA se manda por
// correo ni se muestra en la interfaz.
export const AccountRequests: CollectionConfig = {
  slug: 'account-requests',
  access: {
    // Creación pública: quien solicita aún no tiene cuenta ni sesión
    create: () => true,
    read: isAuthenticated,
    update: isAuthenticated,
    delete: isAuthenticated,
  },
  // Al crear se avisa a Coordinación y al encargado; al aprobar se crea la
  // cuenta del usuario y se le avisa; al rechazar también se le avisa.
  hooks: {
    afterChange: [accountRequestAfterChange],
  },
  fields: [
    { name: 'nombre', type: 'text', required: true },
    { name: 'correo', type: 'text', required: true },
    { name: 'telefono', type: 'text', required: true },
    { name: 'usuario', type: 'text', required: true, unique: true },
    {
      name: 'rol',
      type: 'select',
      required: true,
      options: ['Recepción', 'Profesional', 'Coordinación', 'TI'],
    },
    {
      name: 'estado',
      type: 'select',
      required: true,
      defaultValue: 'pendiente',
      options: ['pendiente', 'aprobada', 'rechazada'],
    },
    { name: 'contrasena', type: 'text', required: true },
    { name: 'matricula', type: 'text' },
  ],
}

// Configuración de la app: un solo documento. Guarda el correo del encargado
// de aprobar las solicitudes de cuentas. Coordinación y el Administrador lo
// pueden cambiar desde P-12; los avisos de solicitudes nuevas llegan a este
// correo además de a todos los usuarios con rol Coordinación.
export const AppConfig: CollectionConfig = {
  slug: 'app-config',
  access: {
    // Creación pública: la siembra inicial la hace sin sesión
    create: () => true,
    read: isAuthenticated,
    update: isConfigAdmin,
    delete: () => false, // La configuración no se borra
  },
  fields: [
    { name: 'approverEmail', type: 'text', required: true, defaultValue: 'goldenfreddy349@gmail.com' },
  ],
}

// RF-15: solicitudes de corrección o eliminación de datos personales.
// La lectura es para usuarios autenticados; el frontend filtra: el Paciente
// solo ve sus solicitudes y Coordinación/TI ven todas.
export const DataRequests: CollectionConfig = {
  slug: 'data-requests',
  access: {
    read: isAuthenticated,
    create: isAuthenticated,
    update: isAuthenticated,
    delete: isAuthenticated,
  },
  fields: [
    { name: 'requester_name', type: 'text', required: true },
    { name: 'requester_username', type: 'text', required: true },
    { name: 'requester_id', type: 'text' },
    {
      name: 'type',
      type: 'select',
      required: true,
      options: ['corrección', 'eliminación'],
    },
    { name: 'detail', type: 'textarea', required: true },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'pendiente',
      options: ['pendiente', 'en revisión', 'resuelta', 'rechazada'],
    },
  ],
}
