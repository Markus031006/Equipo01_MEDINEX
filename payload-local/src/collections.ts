import type { CollectionConfig } from 'payload'
import { appointmentAfterChange } from './appointmentNotifications'

const isAuthenticated = ({ req: { user } }: any) => Boolean(user)

// Coordinación y TI administran los catálogos (P-07); el resto solo los lee
const isCatalogAdmin = ({ req: { user } }: any) =>
  Boolean(user) && (user.role === 'Coordinación' || user.role === 'TI')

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
      options: ['Paciente', 'Recepción', 'Profesional', 'Coordinación', 'TI'],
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
    { name: 'created_at', type: 'text' },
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
